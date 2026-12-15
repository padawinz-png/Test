package com.madplan.app;

import android.content.Intent;
import android.net.Uri;
import android.webkit.JavascriptInterface;

/** Functions the page can call as window.Android.*. */
public class Bridge {
    private final MainActivity activity;

    Bridge(MainActivity activity) { this.activity = activity; }

    /** Shows the newest downloaded page. */
    @JavascriptInterface
    public void reload() {
        activity.runOnUiThread(new Runnable() {
            public void run() { activity.showBest(); }
        });
    }

    /** Opens the newest APK in the browser, for updates that need a new app. */
    @JavascriptInterface
    public void openApkDownload() {
        activity.startActivity(new Intent(Intent.ACTION_VIEW, Uri.parse(MainActivity.APK_URL)));
    }

    @JavascriptInterface
    public int apkVersion() { return activity.appVersion(); }
}
