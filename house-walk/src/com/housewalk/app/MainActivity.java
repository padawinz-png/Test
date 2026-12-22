package com.housewalk.app;

import android.annotation.SuppressLint;
import android.app.Activity;
import android.content.Intent;
import android.os.Build;
import android.os.Bundle;
import android.view.View;
import android.view.WindowManager;
import android.webkit.JavascriptInterface;
import android.webkit.RenderProcessGoneDetail;
import android.webkit.ValueCallback;
import android.webkit.WebResourceRequest;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.Toast;

/** Shows the bundled game full screen. Only the updater uses the network. */
public class MainActivity extends Activity {
    private static int restarts;
    private WebView web;
    private Updater updater;

    @SuppressLint({"SetJavaScriptEnabled", "AddJavascriptInterface"}) // Only the bundled page is ever loaded.
    @Override
    protected void onCreate(Bundle state) {
        super.onCreate(state);
        if (state == null) restarts = 0;
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        if (Build.VERSION.SDK_INT >= 28) {
            // Draw behind the camera cut-out. The page keeps its buttons clear of it.
            WindowManager.LayoutParams p = getWindow().getAttributes();
            p.layoutInDisplayCutoutMode = WindowManager.LayoutParams.LAYOUT_IN_DISPLAY_CUTOUT_MODE_SHORT_EDGES;
            getWindow().setAttributes(p);
        }
        web = new WebView(this);
        web.setBackgroundColor(0xFF22312F);
        web.setOverScrollMode(View.OVER_SCROLL_NEVER);
        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setMediaPlaybackRequiresUserGesture(false);
        s.setTextZoom(100);
        updater = new Updater(this, new Updater.Listener() {
            @Override
            public void onUpdate(String json) {
                if (web != null) web.evaluateJavascript("window.gameUpdate && gameUpdate(" + json + ")", null);
            }
        });
        web.addJavascriptInterface(new Bridge(), "Android");
        web.setWebViewClient(new WebViewClient() {
            @Override
            public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
                return true; // The game never leaves its own page.
            }

            @Override
            public boolean onRenderProcessGone(WebView view, RenderProcessGoneDetail detail) {
                // Android may stop the page to free memory. Start again instead of crashing.
                if (++restarts <= 2) {
                    recreate();
                } else {
                    Toast.makeText(MainActivity.this, R.string.failed, Toast.LENGTH_LONG).show();
                    finish();
                }
                return true;
            }
        });
        setContentView(web);
        hideBars();
        web.loadUrl("file:///android_asset/index.html");
    }

    /** Functions the page can call as window.Android.*. */
    private class Bridge {
        @JavascriptInterface
        public String versionName() { return updater.versionName(); }

        @JavascriptInterface
        public void checkForUpdate() { updater.check(); }

        @JavascriptInterface
        public void installUpdate() { updater.install(); }
    }

    /** Android's installer reports back here. */
    @Override
    protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        updater.onInstallerResult(intent);
    }

    @SuppressWarnings("deprecation") // The replacement needs Android 13.
    @Override
    public void onBackPressed() {
        web.evaluateJavascript("!!(window.gameBack && gameBack())", new ValueCallback<String>() {
            @Override
            public void onReceiveValue(String closedMenu) {
                if (!"true".equals(closedMenu)) finish();
            }
        });
    }

    @SuppressWarnings("deprecation") // Works on every version this app supports.
    private void hideBars() {
        getWindow().getDecorView().setSystemUiVisibility(View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY
            | View.SYSTEM_UI_FLAG_FULLSCREEN | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION
            | View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN | View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION
            | View.SYSTEM_UI_FLAG_LAYOUT_STABLE);
    }

    @Override
    public void onWindowFocusChanged(boolean focused) {
        super.onWindowFocusChanged(focused);
        if (focused) hideBars();
    }

    @Override
    protected void onPause() {
        web.evaluateJavascript("window.gamePause && gamePause(true)", null);
        web.onPause();
        super.onPause();
    }

    @Override
    protected void onResume() {
        super.onResume();
        web.onResume();
        updater.onResume();
        web.evaluateJavascript("window.gamePause && gamePause(false)", null);
    }

    @Override
    protected void onDestroy() {
        web.destroy();
        web = null;
        super.onDestroy();
    }
}
