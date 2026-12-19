package tz.floodcheck.pay;

import android.app.Activity;
import android.content.Intent;
import android.graphics.Color;
import android.graphics.Typeface;
import android.net.Uri;
import android.os.Bundle;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.LinearLayout;
import android.widget.TextView;

/** The FloodCheck admin page inside the app: approve held payments, mark SMS as real, pair or revoke phones.
 *  Sign-in is the same email + password as the website; the session ends when this screen closes. */
public class AdminActivity extends Activity {
    static final String URL = "https://engnobert.github.io/floodcheck-tz/#admin";
    private static final String HOST = "engnobert.github.io";
    private WebView web;

    @Override protected void onCreate(Bundle b) {
        super.onCreate(b);
        LinearLayout root = new LinearLayout(this); root.setOrientation(LinearLayout.VERTICAL);
        TextView bar = new TextView(this); bar.setText("FloodCheck Admin"); bar.setTextColor(Color.WHITE); bar.setTextSize(20);
        bar.setTypeface(Typeface.DEFAULT_BOLD); bar.setBackgroundColor(MainActivity.NAVY);
        int pad = Math.round(16 * getResources().getDisplayMetrics().density); bar.setPadding(pad, pad, pad, pad);
        root.addView(bar);

        web = new WebView(this);
        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);          // the admin sign-in is kept in session storage
        s.setAllowFileAccess(false);
        s.setAllowContentAccess(false);
        s.setSaveFormData(false);
        web.setWebChromeClient(new WebChromeClient());   // lets the page's "Are you sure?" dialogs show
        web.setWebViewClient(new WebViewClient() {
            // only the FloodCheck site opens inside the app; any other link opens in the phone's browser
            @Override public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest r) { return outside(r.getUrl()); }
            @SuppressWarnings("deprecation")
            @Override public boolean shouldOverrideUrlLoading(WebView v, String u) { return outside(Uri.parse(u)); }
        });
        root.addView(web, new LinearLayout.LayoutParams(-1, -1));
        setContentView(root);
        web.loadUrl(URL);
    }

    private boolean outside(Uri u) {
        if ("https".equals(u.getScheme()) && HOST.equals(u.getHost())) return false;
        try { startActivity(new Intent(Intent.ACTION_VIEW, u)); } catch (Exception ignored) {}
        return true;
    }

    @Override public void onBackPressed() { if (web.canGoBack()) web.goBack(); else super.onBackPressed(); }

    @Override protected void onDestroy() {
        if (web != null) { web.clearCache(false); android.webkit.WebStorage.getInstance().deleteAllData(); web.destroy(); }
        super.onDestroy();
    }
}
