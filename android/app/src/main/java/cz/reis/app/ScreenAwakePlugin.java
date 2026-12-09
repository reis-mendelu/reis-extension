package cz.reis.app;

import android.app.Activity;
import android.view.WindowManager;
import android.webkit.WebView;

import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.WebViewListener;
import com.getcapacitor.annotation.CapacitorPlugin;

/**
 * Keeps the screen on while reIS needs to stay in front. JS side:
 * src/mobile/screenAwake.ts, which counts holds and calls keepAwake on the
 * first and allowSleep after the last. The iOS half is
 * native/capacitor-screen-awake.
 *
 * Why: subject registration sends the student's picks at the faculty's opening
 * second, and that only happens while the app is open and awake.
 *
 * FLAG_KEEP_SCREEN_ON is a window flag, so it needs no permission and holds no
 * wake lock of its own. The plugin owns the lifecycle: when the activity stops
 * (the student left the app) the flag is cleared, and when it starts again it
 * is put back while JS still holds it. onStop rather than onPause, so a
 * system dialog or split screen in front of a visible reIS does not let the
 * screen sleep.
 *
 * Every window change runs on the UI thread, as Android requires; plugin calls
 * arrive on Capacitor's plugin thread, the lifecycle hooks on the UI thread.
 */
@CapacitorPlugin(name = "ScreenAwake")
public class ScreenAwakePlugin extends Plugin {

    /**
     * What JS asked for. Written on the UI thread, except when a call lands
     * with no activity; volatile so the UI thread sees that write.
     */
    private volatile boolean held = false;
    /** Whether the activity is started (visible). UI thread only. */
    private boolean started = true;

    /**
     * A page load starts JS over with no holds, but this instance survives it
     * (a reload, or the WebView renderer restarting), so the flag goes too.
     * Otherwise nobody would be left to release it. The app routes in-page
     * (pushState), so only a real load reaches onPageStarted. UI thread.
     */
    @Override
    public void load() {
        getBridge().addWebViewListener(new WebViewListener() {
            @Override
            public void onPageStarted(WebView webView) {
                held = false;
                apply(false);
            }
        });
    }

    @PluginMethod
    public void keepAwake(PluginCall call) {
        set(true, call);
    }

    @PluginMethod
    public void allowSleep(PluginCall call) {
        set(false, call);
    }

    private void set(boolean on, PluginCall call) {
        Activity activity = getActivity();
        if (activity == null) {
            // Best effort, never an error: keep the wish so handleOnStart
            // applies it once there is a window again.
            held = on;
            call.resolve();
            return;
        }
        activity.runOnUiThread(() -> {
            held = on;
            apply(held && started);
            call.resolve();
        });
    }

    @Override
    protected void handleOnStart() {
        started = true;
        apply(held);
    }

    @Override
    protected void handleOnStop() {
        started = false;
        apply(false);
    }

    private void apply(boolean on) {
        Activity activity = getActivity();
        if (activity == null) return;
        if (on) activity.getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        else activity.getWindow().clearFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
    }
}
