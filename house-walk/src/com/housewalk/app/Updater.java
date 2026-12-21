package com.housewalk.app;

import android.app.Activity;
import android.app.PendingIntent;
import android.content.Intent;
import android.content.pm.PackageInfo;
import android.content.pm.PackageInstaller;
import android.content.pm.PackageManager;
import android.net.Uri;
import android.os.Build;
import android.provider.Settings;

import org.json.JSONException;
import org.json.JSONObject;

import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;

/**
 * Finds new versions in the Test repo and hands them to Android's installer.
 * Android only accepts an update signed with the same key as the installed game.
 */
class Updater {
    interface Listener {
        /** Called on the main thread with the state as JSON. */
        void onUpdate(String json);
    }

    static final String BASE = "https://raw.githubusercontent.com/padawinz-png/Test/main/house-walk/";
    private static final String ACTION_RESULT = "com.housewalk.app.INSTALL_RESULT";
    private static final int MAX_BYTES = 100 * 1024 * 1024;

    private final Activity activity;
    private final Listener listener;
    private final String base;
    private volatile JSONObject latest;
    private boolean busy;
    private boolean asking;

    Updater(Activity activity, Listener listener) { this(activity, listener, BASE); }

    Updater(Activity activity, Listener listener, String base) {
        this.activity = activity;
        this.listener = listener;
        this.base = base;
    }

    String versionName() { return info().versionName; }

    void check() {
        run("checking", new Task() {
            @Override
            public void run() throws Exception {
                JSONObject found;
                try {
                    found = new JSONObject(new String(download("version.json", false), "UTF-8"));
                    if (found.getInt("code") <= versionCode()) {
                        send("current");
                        return;
                    }
                    found.getString("sha256");
                } catch (IOException | JSONException e) {
                    send("failed-check");
                    return;
                }
                latest = found;
                send("available", "name", found.getString("name"), "notes", found.optString("notes"));
            }
        });
    }

    void install() {
        final JSONObject target = latest;
        if (target == null) {
            check();
            return;
        }
        if (!allowed()) {
            // Ask first: Android drops an install that has to stop for this permission.
            send("permission");
            activity.runOnUiThread(new Runnable() {
                @Override
                public void run() {
                    asking = true;
                    activity.startActivity(new Intent(Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES,
                        Uri.parse("package:" + activity.getPackageName())));
                }
            });
            return;
        }
        run("downloading", new Task() {
            @Override
            public void run() throws Exception {
                byte[] apk;
                try {
                    apk = download("HouseWalk.apk", true);
                } catch (IOException e) {
                    fail("Check your internet connection.");
                    return;
                }
                if (!sha256(apk).equals(target.getString("sha256"))) {
                    // GitHub can serve the two files a few minutes apart.
                    fail("The download was not complete. Try again in a few minutes.");
                    return;
                }
                send("installing");
                try {
                    commit(apk);
                } catch (IOException | RuntimeException e) {
                    fail("Android could not start the installer.");
                }
            }
        });
    }

    private boolean allowed() {
        return Build.VERSION.SDK_INT < 26 || activity.getPackageManager().canRequestPackageInstalls();
    }

    /** Continues after the user comes back from the permission screen. */
    void onResume() {
        if (!asking) return;
        asking = false;
        if (allowed()) install();
        else fail("Turn on \"Allow from this source\" for House Walk first.");
    }

    /** Reads the installer's answer. Android closes the game itself when an update succeeds. */
    @SuppressWarnings("deprecation") // The typed getter needs Android 13.
    void onInstallerResult(Intent intent) {
        if (!ACTION_RESULT.equals(intent.getAction())) return;
        int status = intent.getIntExtra(PackageInstaller.EXTRA_STATUS, PackageInstaller.STATUS_FAILURE);
        if (status == PackageInstaller.STATUS_PENDING_USER_ACTION) {
            Intent confirm = intent.getParcelableExtra(Intent.EXTRA_INTENT);
            if (confirm != null) activity.startActivity(confirm);
        } else if (status == PackageInstaller.STATUS_FAILURE_ABORTED) {
            fail("It was cancelled.");
        } else if (status == PackageInstaller.STATUS_FAILURE_STORAGE) {
            fail("Free up some storage first.");
        } else if (status != PackageInstaller.STATUS_SUCCESS) {
            fail("Android refused it (code " + status + ").");
        }
    }

    private void commit(byte[] apk) throws IOException {
        PackageInstaller installer = activity.getPackageManager().getPackageInstaller();
        PackageInstaller.SessionParams params =
            new PackageInstaller.SessionParams(PackageInstaller.SessionParams.MODE_FULL_INSTALL);
        params.setAppPackageName(activity.getPackageName());
        params.setSize(apk.length);
        int id = installer.createSession(params);
        try (PackageInstaller.Session session = installer.openSession(id)) {
            try (OutputStream out = session.openWrite("game", 0, apk.length)) {
                out.write(apk);
                session.fsync(out);
            }
            Intent result = new Intent(ACTION_RESULT).setClass(activity, activity.getClass());
            // Mutable, because the installer adds its answer to the intent.
            int flags = PendingIntent.FLAG_UPDATE_CURRENT | (Build.VERSION.SDK_INT >= 31 ? PendingIntent.FLAG_MUTABLE : 0);
            session.commit(PendingIntent.getActivity(activity, id, result, flags).getIntentSender());
        }
    }

    private byte[] download(String name, boolean report) throws IOException {
        // The changing query keeps caches from answering with an old file.
        HttpURLConnection c = (HttpURLConnection) new URL(base + name + "?t=" + System.currentTimeMillis()).openConnection();
        c.setConnectTimeout(15000);
        c.setReadTimeout(20000);
        c.setUseCaches(false);
        try {
            if (c.getResponseCode() != 200) throw new IOException("HTTP " + c.getResponseCode());
            int total = c.getContentLength();
            int shown = -1;
            ByteArrayOutputStream out = new ByteArrayOutputStream();
            byte[] buffer = new byte[16384];
            try (InputStream in = c.getInputStream()) {
                for (int n; (n = in.read(buffer)) > 0;) {
                    out.write(buffer, 0, n);
                    if (out.size() > MAX_BYTES) throw new IOException("Too large");
                    int percent = total > 0 ? (int) (100L * out.size() / total) : 0;
                    if (report && percent / 5 != shown) {
                        shown = percent / 5;
                        send("downloading", "percent", percent);
                    }
                }
            }
            return out.toByteArray();
        } finally {
            c.disconnect();
        }
    }

    private static String sha256(byte[] data) throws NoSuchAlgorithmException {
        StringBuilder hex = new StringBuilder();
        for (byte b : MessageDigest.getInstance("SHA-256").digest(data)) hex.append(String.format("%02x", b));
        return hex.toString();
    }

    private interface Task {
        void run() throws Exception;
    }

    /** Runs one job at a time away from the main thread. */
    private void run(final String state, final Task task) {
        synchronized (this) {
            if (busy) return;
            busy = true;
        }
        send(state);
        new Thread(new Runnable() {
            @Override
            public void run() {
                try {
                    task.run();
                    // Handed over to Android's installer: allow another try if it is dismissed.
                    if (state.equals("downloading")) synchronized (Updater.this) { busy = false; }
                } catch (Exception e) {
                    fail("Something went wrong.");
                }
            }
        }, "updater").start();
    }

    private void fail(String reason) { send("failed-install", "reason", reason); }

    private void send(String state, Object... extras) {
        // The job is over before its result shows, so a quick tap on Update always counts.
        if (!state.equals("checking") && !state.equals("downloading") && !state.equals("installing")) {
            synchronized (this) { busy = false; }
        }
        final JSONObject o = new JSONObject();
        try {
            o.put("state", state);
            for (int i = 0; i < extras.length; i += 2) o.put((String) extras[i], extras[i + 1]);
        } catch (JSONException e) {
            throw new IllegalArgumentException(e);
        }
        activity.runOnUiThread(new Runnable() {
            @Override
            public void run() { listener.onUpdate(o.toString()); }
        });
    }

    private PackageInfo info() {
        try {
            return activity.getPackageManager().getPackageInfo(activity.getPackageName(), 0);
        } catch (PackageManager.NameNotFoundException e) {
            throw new IllegalStateException(e);
        }
    }

    @SuppressWarnings("deprecation") // The long version needs Android 9.
    private int versionCode() { return info().versionCode; }
}
