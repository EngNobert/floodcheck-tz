package tz.floodcheck.app;

import android.Manifest;
import android.annotation.SuppressLint;
import android.app.Activity;
import android.content.ContentValues;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.graphics.Color;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.Environment;
import android.os.PowerManager;
import android.print.PrintAttributes;
import android.print.PrintManager;
import android.provider.MediaStore;
import android.provider.Settings;
import android.util.Base64;
import android.view.Gravity;
import android.view.View;
import android.webkit.GeolocationPermissions;
import android.webkit.JavascriptInterface;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceError;
import android.webkit.WebResourceRequest;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.Button;
import android.widget.FrameLayout;
import android.widget.LinearLayout;
import android.widget.TextView;
import android.widget.Toast;
import java.io.File;
import java.io.FileOutputStream;
import java.io.OutputStream;
import org.json.JSONObject;

/** The whole of FloodCheck in one screen: the website opens on the owner's page. Login is a code sent to the owner's email.
 *  After login the page connects this phone by itself, so payment SMS can approve payments. */
public class MainActivity extends Activity {
    private static final String HOST = "engnobert.github.io", HOME = "https://" + HOST + "/floodcheck-tz/#admin";
    private static final int ASK_SMS = 1, ASK_PLACE = 2, PICK_FILE = 3;
    // window.print() and file downloads do nothing in a WebView, so they are handed to Android
    private static final String BRIDGE = "(function(){if(window.fcBridge)return;window.fcBridge=1;window.print=function(){FCApp.print()};"
        + "var c=HTMLAnchorElement.prototype.click;HTMLAnchorElement.prototype.click=function(){var a=this;if(a.download&&/^blob:/.test(a.href)){fetch(a.href).then(function(r){return r.blob()}).then(function(b){var f=new FileReader();f.onload=function(){FCApp.save(a.download,b.type||'application/octet-stream',f.result.split(',')[1]||'')};f.readAsDataURL(b)})}else c.call(a)}})()";
    private WebView web;
    private View offline;
    private boolean failed;
    private ValueCallback<Uri[]> picked;
    private String placeOrigin;
    private GeolocationPermissions.Callback placeBack;

    @SuppressLint("SetJavaScriptEnabled")
    @Override protected void onCreate(Bundle b) {
        super.onCreate(b);
        getWindow().setStatusBarColor(Color.rgb(0x0B, 0x3C, 0x7A));
        FrameLayout root = new FrameLayout(this);
        web = new WebView(this);
        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true); s.setDomStorageEnabled(true); s.setGeolocationEnabled(true);
        s.setAllowFileAccess(false); s.setAllowContentAccess(false);
        web.addJavascriptInterface(new Bridge(), "FCApp"); // only the FloodCheck site ever opens in here, see outside()
        web.setWebViewClient(new WebViewClient() {
            @Override public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest r) { return outside(r.getUrl()); }
            @Override public void onPageStarted(WebView v, String u, android.graphics.Bitmap i) { failed = false; }
            @Override public void onPageFinished(WebView v, String u) { v.evaluateJavascript(BRIDGE, null); offline.setVisibility(failed ? View.VISIBLE : View.GONE); }
            @Override public void onReceivedError(WebView v, WebResourceRequest r, WebResourceError e) { if (r.isForMainFrame()) { failed = true; offline.setVisibility(View.VISIBLE); } }
        });
        web.setWebChromeClient(new WebChromeClient() {
            @Override public void onGeolocationPermissionsShowPrompt(String o, GeolocationPermissions.Callback cb) {
                if (has(Manifest.permission.ACCESS_FINE_LOCATION)) { cb.invoke(o, true, false); return; }
                placeOrigin = o; placeBack = cb; requestPermissions(new String[]{Manifest.permission.ACCESS_FINE_LOCATION, Manifest.permission.ACCESS_COARSE_LOCATION}, ASK_PLACE);
            }
            @Override public boolean onShowFileChooser(WebView v, ValueCallback<Uri[]> cb, FileChooserParams p) {
                if (picked != null) picked.onReceiveValue(null);
                picked = cb;
                Intent i = new Intent(Intent.ACTION_GET_CONTENT).addCategory(Intent.CATEGORY_OPENABLE).setType("*/*");
                try { startActivityForResult(i, PICK_FILE); return true; } catch (Exception e) { picked = null; return false; }
            }
        });
        root.addView(web, new FrameLayout.LayoutParams(-1, -1));
        offline = offlineView(); root.addView(offline, new FrameLayout.LayoutParams(-1, -1));
        setContentView(root);
        web.loadUrl(HOME);
    }

    private View offlineView() {
        LinearLayout c = new LinearLayout(this); c.setOrientation(LinearLayout.VERTICAL); c.setGravity(Gravity.CENTER); c.setBackgroundColor(Color.WHITE); c.setClickable(true); c.setVisibility(View.GONE);
        TextView t = new TextView(this); t.setText("No internet"); t.setTextSize(20); t.setTextColor(Color.rgb(0x16, 0x16, 0x16)); t.setGravity(Gravity.CENTER); c.addView(t);
        Button r = new Button(this); r.setText("Try again"); r.setAllCaps(false); r.setOnClickListener(v -> web.loadUrl(HOME)); c.addView(r, new LinearLayout.LayoutParams(-2, -2));
        return c;
    }

    private boolean has(String p) { return checkSelfPermission(p) == PackageManager.PERMISSION_GRANTED; }

    private boolean outside(Uri u) {
        if ("https".equals(u.getScheme()) && HOST.equals(u.getHost())) return false;
        try { startActivity(new Intent(Intent.ACTION_VIEW, u)); } catch (Exception ignored) {}
        return true;
    }

    private boolean alwaysOn() { return ((PowerManager) getSystemService(POWER_SERVICE)).isIgnoringBatteryOptimizations(getPackageName()); }

    private void tellPage() { web.evaluateJavascript("window.fcPhone&&window.fcPhone()", null); }

    @Override protected void onResume() {
        super.onResume(); web.onResume(); tellPage();
        new Thread(() -> { if (Fwd.queued(this) > 0 && Fwd.flush(this) > 0) runOnUiThread(this::tellPage); }).start();
    }

    @Override protected void onPause() { web.onPause(); super.onPause(); }

    @Override public void onRequestPermissionsResult(int code, String[] p, int[] r) {
        if (code == ASK_PLACE && placeBack != null) { placeBack.invoke(placeOrigin, has(Manifest.permission.ACCESS_FINE_LOCATION) || has(Manifest.permission.ACCESS_COARSE_LOCATION), false); placeBack = null; }
        if (code == ASK_SMS) {
            tellPage();
            if (!has(Manifest.permission.RECEIVE_SMS) && !shouldShowRequestPermissionRationale(Manifest.permission.RECEIVE_SMS)) openSettings(); // Android will not ask again
        }
    }

    @Override protected void onActivityResult(int code, int result, Intent d) {
        if (code != PICK_FILE || picked == null) return;
        picked.onReceiveValue(result == RESULT_OK && d != null && d.getData() != null ? new Uri[]{d.getData()} : null); picked = null;
    }

    @Override public void onBackPressed() { if (web.canGoBack()) web.goBack(); else super.onBackPressed(); }

    @Override protected void onDestroy() { web.destroy(); super.onDestroy(); }

    private void openSettings() { try { startActivity(new Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, Uri.parse("package:" + getPackageName()))); } catch (Exception ignored) {} }

    /** What the FloodCheck page may ask this phone to do. */
    private final class Bridge {
        @JavascriptInterface public String state() {
            JSONObject o = new JSONObject();
            try { o.put("paired", !Fwd.prefs(MainActivity.this).getString("key", "").isEmpty()); o.put("sms", has(Manifest.permission.RECEIVE_SMS)); o.put("battery", alwaysOn()); o.put("waiting", Fwd.queued(MainActivity.this)); o.put("model", Build.MANUFACTURER + " " + Build.MODEL); } catch (Exception ignored) {}
            return o.toString();
        }

        @JavascriptInterface public void pair(String key) {
            if (key == null || !key.matches("FC(-[A-Z0-9]{4}){4}")) return;
            Fwd.prefs(MainActivity.this).edit().putString("key", key).apply();
            new Thread(() -> { Fwd.flush(MainActivity.this); runOnUiThread(MainActivity.this::tellPage); }).start();
        }

        @SuppressLint("BatteryLife")
        @JavascriptInterface public void ask(String what) {
            runOnUiThread(() -> {
                if ("sms".equals(what)) requestPermissions(Build.VERSION.SDK_INT >= 33 ? new String[]{Manifest.permission.RECEIVE_SMS, Manifest.permission.POST_NOTIFICATIONS} : new String[]{Manifest.permission.RECEIVE_SMS}, ASK_SMS);
                else if ("settings".equals(what)) openSettings();
                else if ("battery".equals(what)) try { startActivity(new Intent(Settings.ACTION_REQUEST_IGNORE_BATTERY_OPTIMIZATIONS, Uri.parse("package:" + getPackageName()))); } catch (Exception e) { openSettings(); }
            });
        }

        @JavascriptInterface public void print() {
            runOnUiThread(() -> ((PrintManager) getSystemService(PRINT_SERVICE)).print("FloodCheck", web.createPrintDocumentAdapter("FloodCheck"), new PrintAttributes.Builder().build()));
        }

        @JavascriptInterface public void save(String name, String type, String data) {
            String n = String.valueOf(name).replaceAll("[^A-Za-z0-9._-]", "_"), msg;
            try {
                byte[] b = Base64.decode(data, Base64.DEFAULT);
                if (Build.VERSION.SDK_INT >= 29) {
                    ContentValues v = new ContentValues(); v.put(MediaStore.Downloads.DISPLAY_NAME, n); v.put(MediaStore.Downloads.MIME_TYPE, type.split(";")[0]);
                    Uri u = getContentResolver().insert(MediaStore.Downloads.EXTERNAL_CONTENT_URI, v);
                    try (OutputStream o = getContentResolver().openOutputStream(u)) { o.write(b); }
                    msg = "Saved in Downloads: " + n;
                } else {
                    File f = new File(getExternalFilesDir(Environment.DIRECTORY_DOWNLOADS), n);
                    try (OutputStream o = new FileOutputStream(f)) { o.write(b); }
                    msg = "Saved: " + f.getPath();
                }
            } catch (Exception e) { msg = "Could not save the file"; }
            final String m = msg; runOnUiThread(() -> Toast.makeText(MainActivity.this, m, Toast.LENGTH_LONG).show());
        }
    }
}
