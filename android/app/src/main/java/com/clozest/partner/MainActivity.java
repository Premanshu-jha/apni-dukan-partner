package com.clozest.partner;

import android.os.Bundle;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {

    @Override
    public void onCreate(Bundle savedInstanceState) {
        // The app's own plugins (before the bridge starts): paying in the app, UPI apps from Razorpay's checkout, the
        // notification settings and saving the poster, and filling the SMS code from the SMS
        registerPlugin(PlayBillingPlugin.class);
        registerPlugin(UpiIntentsPlugin.class);
        registerPlugin(AppSettingsPlugin.class);
        registerPlugin(SmsCodePlugin.class);
        // One light tick under the finger
        registerPlugin(TickPlugin.class);
        // The buzz when a customer can't find the salon
        registerPlugin(RingPlugin.class);
        super.onCreate(savedInstanceState);
    }
}
