package in.roadmgmt.app;

import android.Manifest;
import android.animation.ValueAnimator;
import android.graphics.Color;
import android.util.Size;
import android.view.MotionEvent;
import android.view.OrientationEventListener;
import android.view.Surface;
import android.view.View;
import android.view.ViewGroup;
import android.view.animation.DecelerateInterpolator;
import android.webkit.WebView;

import androidx.annotation.NonNull;
import androidx.camera.core.AspectRatio;
import androidx.camera.core.Camera;
import androidx.camera.core.CameraSelector;
import androidx.camera.core.FocusMeteringAction;
import androidx.camera.core.ImageCapture;
import androidx.camera.core.ImageCaptureException;
import androidx.camera.core.Preview;
import androidx.camera.core.ZoomState;
import androidx.camera.core.resolutionselector.AspectRatioStrategy;
import androidx.camera.core.resolutionselector.ResolutionSelector;
import androidx.camera.core.resolutionselector.ResolutionStrategy;
import androidx.camera.lifecycle.ProcessCameraProvider;
import androidx.camera.view.PreviewView;
import androidx.core.content.ContextCompat;

import com.getcapacitor.JSObject;
import com.getcapacitor.PermissionState;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.getcapacitor.annotation.Permission;
import com.getcapacitor.annotation.PermissionCallback;

import java.io.File;
import java.util.concurrent.TimeUnit;

/**
 * ऐप का कैमरा (CameraX): झलक WebView के पीछे, बटन HTML में।
 *  - फोटो: कैमरे की असली still-capture, पूरे 4:3 रिज़ॉल्यूशन पर (वीडियो का फ्रेम नहीं)
 *  - ज़ूम: उँगलियाँ सीधे यहीं पढ़ी जाती हैं (JS के रास्ते नहीं), इसलिए अटकता नहीं; लेंस अपने-आप बदलते हैं
 */
@CapacitorPlugin(name = "RoadCam", permissions = @Permission(strings = { Manifest.permission.CAMERA }, alias = "camera"))
public class RoadCam extends Plugin {

    private PreviewView view;
    private ProcessCameraProvider provider;
    private Camera camera;
    private ImageCapture capture;
    private float zoom0 = 1f, dist0 = 1f;
    private OrientationEventListener tilt;
    private ValueAnimator anim;
    private boolean pinching = false, gestures = true;
    private float target = 1f;
    private long lastEmit = 0;
    private int session = 0;

    private File dir() {
        File d = new File(getContext().getCacheDir(), "roadcam");
        if (!d.exists()) d.mkdirs();
        return d;
    }

    @PluginMethod
    public void start(PluginCall call) {
        if (getPermissionState("camera") != PermissionState.GRANTED) requestPermissionForAlias("camera", call, "afterPermission");
        else getActivity().runOnUiThread(() -> open(call));
    }

    @PermissionCallback
    private void afterPermission(PluginCall call) {
        if (getPermissionState("camera") == PermissionState.GRANTED) getActivity().runOnUiThread(() -> open(call));
        else call.reject("कैमरे की अनुमति नहीं मिली", "DENIED");
    }

    private void open(PluginCall call) {
        close();
        final int mine = ++session;
        File[] old = dir().listFiles();               // पिछली बार की बची अस्थायी फ़ाइलें (ऐप बीच में बंद हुआ हो)
        if (old != null) for (File f : old) if (System.currentTimeMillis() - f.lastModified() > 3600000L) f.delete();

        final WebView web = getBridge().getWebView();
        view = new PreviewView(getContext());
        view.setBackgroundColor(Color.BLACK);
        view.setScaleType(PreviewView.ScaleType.FIT_CENTER);
        ((ViewGroup) web.getParent()).addView(view, 0, new ViewGroup.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT));
        web.setBackgroundColor(Color.TRANSPARENT);
        hookTouch(web);

        ProcessCameraProvider.getInstance(getContext()).addListener(() -> {
            if (mine != session) { call.reject("बंद किया गया", "CLOSED"); return; }
            try {
                provider = ProcessCameraProvider.getInstance(getContext()).get();
                bind();
                JSObject r = new JSObject();
                ZoomState z = camera.getCameraInfo().getZoomState().getValue();
                r.put("min", z == null ? 1 : z.getMinZoomRatio());
                r.put("max", z == null ? 1 : z.getMaxZoomRatio());
                r.put("flash", camera.getCameraInfo().hasFlashUnit());
                if (capture.getResolutionInfo() != null) r.put("size", capture.getResolutionInfo().getResolution().toString());
                call.resolve(r);
            } catch (Exception e) {
                close();
                call.reject("कैमरा नहीं खुला: " + e.getMessage(), e);
            }
        }, ContextCompat.getMainExecutor(getContext()));
    }

    private void bind() {
        ResolutionSelector full = new ResolutionSelector.Builder()
            .setAspectRatioStrategy(new AspectRatioStrategy(AspectRatio.RATIO_4_3, AspectRatioStrategy.FALLBACK_RULE_AUTO))
            // Galaxy Z Fold7 के अपने कैमरे जैसा: 12 MP, 4000×3000 JPG (न मिले तो उसके सबसे पास का)
            .setResolutionStrategy(new ResolutionStrategy(new Size(4000, 3000), ResolutionStrategy.FALLBACK_RULE_CLOSEST_HIGHER_THEN_LOWER)).build();
        ResolutionSelector look = new ResolutionSelector.Builder()
            .setAspectRatioStrategy(new AspectRatioStrategy(AspectRatio.RATIO_4_3, AspectRatioStrategy.FALLBACK_RULE_AUTO)).build();
        int rot = view.getDisplay() != null ? view.getDisplay().getRotation() : Surface.ROTATION_0;

        Preview preview = new Preview.Builder().setResolutionSelector(look).build();
        capture = new ImageCapture.Builder().setCaptureMode(ImageCapture.CAPTURE_MODE_MAXIMIZE_QUALITY).setJpegQuality(90)
            .setResolutionSelector(full).setTargetRotation(rot).setFlashMode(ImageCapture.FLASH_MODE_OFF).build();

        provider.unbindAll();
        camera = provider.bindToLifecycle(getActivity(), CameraSelector.DEFAULT_BACK_CAMERA, preview, capture);
        preview.setSurfaceProvider(view.getSurfaceProvider());
        target = 1f;
        camera.getCameraInfo().getZoomState().observe(getActivity(), z -> {
            if (z == null || pinching) return;
            emitZoom(z.getZoomRatio(), false);
        });

        // फ़ोन आड़ा पकड़ा हो (स्क्रीन-घुमाव बंद हो तब भी) तो फोटो सीधी बने
        tilt = new OrientationEventListener(getContext()) {
            @Override
            public void onOrientationChanged(int o) {
                if (o == ORIENTATION_UNKNOWN || capture == null) return;
                capture.setTargetRotation(o >= 315 || o < 45 ? Surface.ROTATION_0 : o < 135 ? Surface.ROTATION_270 : o < 225 ? Surface.ROTATION_180 : Surface.ROTATION_90);
            }
        };
        if (tilt.canDetectOrientation()) tilt.enable();
    }

    private static float spread(MotionEvent e) {
        return (float) Math.hypot(e.getX(0) - e.getX(1), e.getY(0) - e.getY(1));
    }

    /** दो उँगलियाँ: ज़ूम = शुरू का ज़ूम × (अभी की दूरी / शुरू की दूरी) — उँगली हिलते ही, बिना न्यूनतम-दूरी की रुकावट के */
    private void hookTouch(WebView web) {
        web.setOnTouchListener((v, e) -> {
            if (camera == null || !gestures) return false;
            int a = e.getActionMasked();
            if (a == MotionEvent.ACTION_DOWN) pinching = false;
            if (a == MotionEvent.ACTION_POINTER_DOWN && e.getPointerCount() == 2) {
                if (anim != null) anim.cancel();
                ZoomState z = camera.getCameraInfo().getZoomState().getValue();
                zoom0 = z == null ? 1f : z.getZoomRatio();
                dist0 = Math.max(spread(e), 20f);
                if (!pinching) {                      // WebView को बता दो कि उसका टैप रद्द हुआ
                    pinching = true;
                    MotionEvent c = MotionEvent.obtain(e);
                    c.setAction(MotionEvent.ACTION_CANCEL);
                    v.onTouchEvent(c);
                    c.recycle();
                }
            } else if (a == MotionEvent.ACTION_MOVE && pinching && e.getPointerCount() == 2) {
                apply(zoom0 * Math.max(spread(e), 20f) / dist0);
            }
            boolean take = pinching;
            if (a == MotionEvent.ACTION_UP || a == MotionEvent.ACTION_CANCEL) {
                if (pinching) emitZoom(target, true);
                pinching = false;
            }
            return take;
        });
    }

    /** ज़ूम तुरंत लगाओ (सीमा के अंदर) */
    private void apply(float ratio) {
        if (camera == null) return;
        ZoomState z = camera.getCameraInfo().getZoomState().getValue();
        if (z == null) return;
        target = Math.max(z.getMinZoomRatio(), Math.min(z.getMaxZoomRatio(), ratio));
        camera.getCameraControl().setZoomRatio(target);
        emitZoom(target, false);
    }

    private void emitZoom(float ratio, boolean force) {
        long now = System.currentTimeMillis();
        if (!force && now - lastEmit < 50) return;
        lastEmit = now;
        JSObject o = new JSObject();
        o.put("ratio", ratio);
        notifyListeners("zoom", o);
    }

    @PluginMethod
    public void zoomTo(PluginCall call) {
        final float to = call.getFloat("ratio", 1f);
        getActivity().runOnUiThread(() -> {
            if (camera == null) { call.reject("कैमरा बंद है"); return; }
            if (anim != null) anim.cancel();
            ZoomState z = camera.getCameraInfo().getZoomState().getValue();
            final double from = Math.log(z == null ? 1 : z.getZoomRatio()), end = Math.log(Math.max(0.1, to));
            anim = ValueAnimator.ofFloat(0f, 1f);
            anim.setDuration(260);
            anim.setInterpolator(new DecelerateInterpolator());
            anim.addUpdateListener(x -> {
                apply((float) Math.exp(from + (end - from) * (float) x.getAnimatedValue()));
                if (x.getAnimatedFraction() >= 1f) emitZoom(target, true);
            });
            anim.start();
            call.resolve();
        });
    }

    /** x, y: स्क्रीन के 0..1 हिस्से में */
    @PluginMethod
    public void focus(PluginCall call) {
        final float x = call.getFloat("x", 0.5f), y = call.getFloat("y", 0.5f);
        getActivity().runOnUiThread(() -> {
            if (camera != null && view != null) {
                camera.getCameraControl().startFocusAndMetering(
                    new FocusMeteringAction.Builder(view.getMeteringPointFactory().createPoint(x * view.getWidth(), y * view.getHeight())).setAutoCancelDuration(4, TimeUnit.SECONDS).build());
            }
            call.resolve();
        });
    }

    /** mode: off | auto | on */
    @PluginMethod
    public void flash(PluginCall call) {
        final String m = call.getString("mode", "off");
        getActivity().runOnUiThread(() -> {
            if (capture != null) capture.setFlashMode("on".equals(m) ? ImageCapture.FLASH_MODE_ON : "auto".equals(m) ? ImageCapture.FLASH_MODE_AUTO : ImageCapture.FLASH_MODE_OFF);
            call.resolve();
        });
    }

    @PluginMethod
    public void gestures(PluginCall call) {
        final boolean on = Boolean.TRUE.equals(call.getBoolean("on", true));
        getActivity().runOnUiThread(() -> { gestures = on; call.resolve(); });
    }

    @PluginMethod
    public void shoot(PluginCall call) {
        getActivity().runOnUiThread(() -> {
            if (capture == null) { call.reject("कैमरा बंद है"); return; }
            final File f = new File(dir(), "p" + System.nanoTime() + ".jpg");
            capture.takePicture(new ImageCapture.OutputFileOptions.Builder(f).build(), ContextCompat.getMainExecutor(getContext()), new ImageCapture.OnImageSavedCallback() {
                @Override
                public void onImageSaved(@NonNull ImageCapture.OutputFileResults r) {
                    JSObject o = new JSObject();
                    o.put("path", f.getAbsolutePath());
                    o.put("size", f.length());
                    call.resolve(o);
                }

                @Override
                public void onError(@NonNull ImageCaptureException e) {
                    f.delete();
                    call.reject("फोटो नहीं खिंची: " + e.getMessage(), e);
                }
            });
        });
    }

    /** JS ने फोटो पढ़ ली — अस्थायी फ़ाइल हटाओ */
    @PluginMethod
    public void done(PluginCall call) {
        String p = call.getString("path", "");
        File f = new File(p);
        if (dir().equals(f.getParentFile())) f.delete();
        call.resolve();
    }

    @PluginMethod
    public void stop(PluginCall call) {
        getActivity().runOnUiThread(() -> { session++; close(); call.resolve(); });
    }

    private void close() {
        if (anim != null) { anim.cancel(); anim = null; }
        if (tilt != null) { tilt.disable(); tilt = null; }
        if (camera != null) camera.getCameraInfo().getZoomState().removeObservers(getActivity());
        if (provider != null) provider.unbindAll();
        camera = null;
        capture = null;
        gestures = true;
        pinching = false;
        WebView web = getBridge().getWebView();
        if (web != null) { web.setOnTouchListener(null); web.setBackgroundColor(Color.WHITE); }
        if (view != null) {
            View v = view;
            view = null;
            if (v.getParent() != null) ((ViewGroup) v.getParent()).removeView(v);
        }
    }

    @Override
    protected void handleOnDestroy() {
        session++;
        close();
    }
}
