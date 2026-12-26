package tz.floodcheck.app;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.Intent;
import android.content.Context;
import android.content.SharedPreferences;
import android.os.Build;
import org.json.JSONArray;
import org.json.JSONObject;
import java.io.ByteArrayOutputStream;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.text.SimpleDateFormat;
import java.util.Date;
import java.util.Locale;
import java.util.regex.Pattern;

/** Sends mobile-money SMS to the FloodCheck server, keeps a log and a retry queue. */
final class Fwd {
    static final String ENDPOINT = "https://jiswpvhvxtngcwfzccwp.supabase.co/functions/v1/floodcheck-sms";
    static final String APIKEY = "sb_publishable_yXy-mVbmsBH6f7C-TT4Ajw_C8J8li-i"; // publishable key, safe to ship
    private static final Pattern MONEY = Pattern.compile("(?i)(umepokea|received|imepokelewa|umetumiwa|amekutumia)");
    private static final Pattern AMOUNT = Pattern.compile("(?i)(tsh|tzs)");

    static SharedPreferences prefs(Context c) { return c.getSharedPreferences("fc", Context.MODE_PRIVATE); }

    /** Only "money received" texts from a named sender (not a phone number) leave the phone. */
    static boolean isPayment(String from, String body) {
        if (from == null || body == null) return false;
        if (from.replaceAll("[+\\s]", "").matches("\\d+")) return false;
        return MONEY.matcher(body).find() && AMOUNT.matcher(body).find();
    }

    static String post(Context c, JSONObject payload) throws Exception {
        String key = prefs(c).getString("key", "");
        if (key.isEmpty()) throw new Exception("Not connected yet");
        HttpURLConnection h = (HttpURLConnection) new URL(ENDPOINT).openConnection();
        h.setConnectTimeout(15000); h.setReadTimeout(20000);
        h.setRequestMethod("POST"); h.setDoOutput(true);
        h.setRequestProperty("Content-Type", "application/json");
        h.setRequestProperty("apikey", APIKEY);
        h.setRequestProperty("x-device-key", key);
        try (OutputStream o = h.getOutputStream()) { o.write(payload.toString().getBytes("UTF-8")); }
        int code = h.getResponseCode();
        InputStream in = code < 400 ? h.getInputStream() : h.getErrorStream();
        ByteArrayOutputStream b = new ByteArrayOutputStream(); byte[] buf = new byte[4096]; int n;
        while (in != null && (n = in.read(buf)) > 0) b.write(buf, 0, n);
        JSONObject j = new JSONObject(b.size() > 0 ? b.toString("UTF-8") : "{}");
        if (code == 401 || code == 403) prefs(c).edit().remove("key").apply(); // revoked on the admin page: log in again to connect
        if (code >= 400) throw new Exception(j.optString("error", "HTTP " + code));
        return j.optString("result", "ok");
    }

    /** Forward one SMS; on network failure keep it for later. */
    static String forward(Context c, String from, String body, long ts) {
        JSONObject p = new JSONObject();
        try { p.put("from", from); p.put("body", body); p.put("ts", ts); } catch (Exception ignored) {}
        try {
            String r = post(c, p);
            log(c, "✔ " + from + ": " + r);
            alert(c, r);
            flush(c);
            return r;
        } catch (Exception e) {
            queue(c, p); Retry.plan(c);
            log(c, "⏳ " + from + ": saved, will retry (" + e.getMessage() + ")");
            return "Saved for retry: " + e.getMessage();
        }
    }

    static synchronized void queue(Context c, JSONObject p) {
        try { JSONArray a = new JSONArray(prefs(c).getString("queue", "[]")); a.put(p); prefs(c).edit().putString("queue", a.toString()).apply(); } catch (Exception ignored) {}
    }

    /** Retry everything that failed before. */
    static synchronized int flush(Context c) {
        int sent = 0;
        try {
            JSONArray a = new JSONArray(prefs(c).getString("queue", "[]")), left = new JSONArray();
            for (int i = 0; i < a.length(); i++) {
                JSONObject p = a.getJSONObject(i);
                try { String r = post(c, p); sent++; log(c, "✔ (retry) " + p.optString("from") + ": " + r); alert(c, r); }
                catch (Exception e) { left.put(p); }
            }
            prefs(c).edit().putString("queue", left.toString()).apply();
        } catch (Exception ignored) {}
        return sent;
    }

    static int queued(Context c) { try { return new JSONArray(prefs(c).getString("queue", "[]")).length(); } catch (Exception e) { return 0; } }

    static synchronized void log(Context c, String line) {
        String t = new SimpleDateFormat("dd MMM HH:mm", Locale.US).format(new Date());
        String old = prefs(c).getString("log", "");
        String all = t + "  " + line + "\n" + old;
        if (all.length() > 6000) all = all.substring(0, 6000);
        prefs(c).edit().putString("log", all).apply();
    }

    /** Tell the owner what the server decided: approved, or held for a check by hand. */
    static void alert(Context c, String r) {
        if (r.startsWith("Approved")) notify(c, "Payment approved", r, false);
        else if (r.startsWith("Held")) notify(c, "Payment needs your check", r, true);
    }

    static void notify(Context c, String title, String text) { notify(c, title, text, false); }

    static void notify(Context c, String title, String text, boolean openAdmin) {
        NotificationManager nm = (NotificationManager) c.getSystemService(Context.NOTIFICATION_SERVICE);
        Notification.Builder b;
        if (Build.VERSION.SDK_INT >= 26) {
            nm.createNotificationChannel(new NotificationChannel("pay", "Payments", NotificationManager.IMPORTANCE_DEFAULT));
            b = new Notification.Builder(c, "pay");
        } else b = new Notification.Builder(c);
        b.setSmallIcon(android.R.drawable.stat_notify_chat).setContentTitle(title).setContentText(text).setAutoCancel(true)
         .setStyle(new Notification.BigTextStyle().bigText(text));
        if (openAdmin) {
            int fl = PendingIntent.FLAG_UPDATE_CURRENT | (Build.VERSION.SDK_INT >= 23 ? PendingIntent.FLAG_IMMUTABLE : 0);
            b.setContentIntent(PendingIntent.getActivity(c, 7, new Intent(c, MainActivity.class), fl));
        }
        try { nm.notify((int) (System.currentTimeMillis() % 100000), b.build()); } catch (SecurityException ignored) {}
    }
}
