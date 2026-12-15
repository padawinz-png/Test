package com.madplan.app;

import android.app.Activity;
import android.content.Intent;
import android.net.Uri;
import android.os.Bundle;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;

import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/**
 * Shows the meal plan page. The page ships inside the APK, and the app also
 * downloads newer versions of it from GitHub, so content updates need no new APK.
 * A page version is the number in <meta name="content-version" content="N">;
 * the highest version available (bundled or downloaded) is shown.
 */
public class MainActivity extends Activity {
    static final String CONTENT_URL =
        "https://raw.githubusercontent.com/padawinz-png/Test/main/madplan-app/assets/index.html";
    static final String APK_URL =
        "https://github.com/padawinz-png/Test/raw/main/Madplan.apk";
    static final String BASE_URL = "file:///android_asset/";
    static final Pattern VERSION = Pattern.compile("name=\"content-version\"\\s+content=\"(\\d+)\"");
    static final Pattern MIN_APP = Pattern.compile("name=\"min-app-version\"\\s+content=\"(\\d+)\"");

    private WebView web;
    private File cacheFile;
    private volatile int shownVersion;

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        getWindow().setStatusBarColor(0xFF131316);
        getWindow().setNavigationBarColor(0xFF131316);
        cacheFile = new File(getFilesDir(), "index.html");

        web = new WebView(this);
        web.setBackgroundColor(0xFF131316);
        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        web.addJavascriptInterface(new Bridge(this), "Android");
        web.setWebViewClient(new WebViewClient() {
            @Override
            public void onPageFinished(WebView view, String url) {
                checkForUpdate();
            }
        });
        setContentView(web);
        showBest();
    }

    /** Loads whichever page is newest: the one in the APK or the downloaded one. */
    void showBest() {
        String html = readAsset();
        String cached = readFile(cacheFile);
        if (cached != null && version(cached) > version(html) && appVersion() >= minApp(cached)) html = cached;
        shownVersion = version(html);
        web.loadDataWithBaseURL(BASE_URL, html, "text/html", "utf-8", null);
    }

    private void checkForUpdate() {
        new Thread(() -> {
            try {
                String remote = download(CONTENT_URL + "?t=" + System.currentTimeMillis());
                int v = version(remote);
                if (v <= shownVersion || !remote.contains("</html>")) return;
                if (minApp(remote) > appVersion()) {
                    runOnUiThread(() -> web.evaluateJavascript(
                        "window.onApkUpdate&&onApkUpdate()", null));
                    return;
                }
                if (readFile(cacheFile) == null || version(readFile(cacheFile)) < v) {
                    try (FileOutputStream out = new FileOutputStream(cacheFile)) {
                        out.write(remote.getBytes(StandardCharsets.UTF_8));
                    }
                }
                runOnUiThread(() -> web.evaluateJavascript(
                    "window.onUpdateReady&&onUpdateReady()", null));
            } catch (Exception ignored) {
                // Offline or GitHub unreachable: keep showing what we have.
            }
        }).start();
    }

    int appVersion() {
        try {
            return getPackageManager().getPackageInfo(getPackageName(), 0).versionCode;
        } catch (Exception e) { return 0; }
    }

    static int version(String html) { return num(VERSION, html); }
    static int minApp(String html) { return num(MIN_APP, html); }
    static int num(Pattern p, String html) {
        if (html == null) return 0;
        Matcher m = p.matcher(html);
        return m.find() ? Integer.parseInt(m.group(1)) : 0;
    }

    private String readAsset() {
        try (InputStream in = getAssets().open("index.html")) { return readAll(in); }
        catch (Exception e) { return "<html><body>Error</body></html>"; }
    }

    private static String readFile(File f) {
        if (!f.exists()) return null;
        try (InputStream in = new java.io.FileInputStream(f)) { return readAll(in); }
        catch (Exception e) { return null; }
    }

    private static String download(String url) throws Exception {
        HttpURLConnection c = (HttpURLConnection) new URL(url).openConnection();
        c.setConnectTimeout(8000);
        c.setReadTimeout(15000);
        c.setUseCaches(false);
        try {
            if (c.getResponseCode() != 200) throw new Exception("HTTP " + c.getResponseCode());
            try (InputStream in = c.getInputStream()) { return readAll(in); }
        } finally { c.disconnect(); }
    }

    private static String readAll(InputStream in) throws Exception {
        ByteArrayOutputStream out = new ByteArrayOutputStream();
        byte[] buf = new byte[8192];
        int n;
        while ((n = in.read(buf)) > 0) out.write(buf, 0, n);
        return new String(out.toByteArray(), StandardCharsets.UTF_8);
    }

    @Override
    public void onBackPressed() {
        if (web.canGoBack()) web.goBack(); else super.onBackPressed();
    }
}
