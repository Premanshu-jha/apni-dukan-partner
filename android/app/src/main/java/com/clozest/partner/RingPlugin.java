package com.clozest.partner;

import android.content.Context;
import android.os.Build;
import android.os.VibrationEffect;
import android.os.Vibrator;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

/**
 * The buzz of "a customer can't find your salon" (src/lib/ring.ts), for the phone that stands untouched on the counter: a web page's
 * own vibration may be ignored until somebody has touched the screen. Always the same buzz, nothing comes in from the screen. When
 * the phone can't do it, it says so, and the screen tries the web page's way. Needs VIBRATE (AndroidManifest.xml).
 */
@CapacitorPlugin(name = "Ring")
public class RingPlugin extends Plugin {

    /** Wait, buzz, pause, buzz, pause, buzz, in milliseconds. As in src/lib/ring.ts. */
    private static final long[] BUZZ = { 0, 300, 150, 300, 150, 300 };

    private static final int ONCE = -1;

    @PluginMethod
    public void ring(PluginCall call) {
        try {
            Vibrator vibrator = vibrator();
            if (vibrator == null || !vibrator.hasVibrator()) {
                call.reject("No vibrator");
                return;
            }
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                vibrator.vibrate(VibrationEffect.createWaveform(BUZZ, ONCE));
            } else {
                vibrator.vibrate(BUZZ, ONCE);
            }
            call.resolve();
        } catch (RuntimeException e) {
            call.reject("Can't vibrate", e);
        }
    }

    @PluginMethod
    public void stop(PluginCall call) {
        try {
            Vibrator vibrator = vibrator();
            if (vibrator != null) {
                vibrator.cancel();
            }
        } catch (RuntimeException e) {
            // Nothing buzzes then
        }
        call.resolve();
    }

    private Vibrator vibrator() {
        return (Vibrator) getContext().getSystemService(Context.VIBRATOR_SERVICE);
    }
}
