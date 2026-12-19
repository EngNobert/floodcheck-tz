package tz.floodcheck.pay;

import android.Manifest;
import android.app.Activity;
import android.content.pm.PackageManager;
import android.graphics.Color;
import android.graphics.Typeface;
import android.os.Build;
import android.os.Bundle;
import android.text.InputType;
import android.view.Gravity;
import android.view.ViewGroup;
import android.widget.Button;
import android.widget.EditText;
import android.widget.LinearLayout;
import android.widget.ScrollView;
import android.widget.TextView;
import org.json.JSONObject;

/** Main screen: pair the phone, test the connection, see what was approved, open Admin. */
public class MainActivity extends Activity {
    // FloodCheck logo colours only
    static final int NAVY = Color.rgb(0x0B, 0x3C, 0x7A), BLUE = Color.rgb(0x1A, 0x5F, 0xB4), SKY = Color.rgb(0x7D, 0xB8, 0xE2);
    private TextView status, log;
    private EditText key;

    @Override protected void onCreate(Bundle b) {
        super.onCreate(b);
        LinearLayout col = new LinearLayout(this); col.setOrientation(LinearLayout.VERTICAL);
        int pad = dp(16); col.setPadding(pad, pad, pad, pad);

        TextView bar = new TextView(this); bar.setText("FloodCheck Pay"); bar.setTextColor(Color.WHITE); bar.setTextSize(20);
        bar.setTypeface(Typeface.DEFAULT_BOLD); bar.setBackgroundColor(NAVY); bar.setPadding(pad, pad, pad, pad);
        LinearLayout root = new LinearLayout(this); root.setOrientation(LinearLayout.VERTICAL); root.addView(bar);
        TextView rule = new TextView(this); rule.setBackgroundColor(SKY); root.addView(rule, new LinearLayout.LayoutParams(-1, dp(3)));

        col.addView(text("This phone reads mobile-money \"money received\" messages and approves FloodCheck reports automatically when the name, number and amount match a request on the website, and the new balance adds up. Anything that does not add up waits for you under Admin.\n\nOnly payment messages from M-Pesa, Airtel Money, Mixx, HaloPesa and similar are sent. Personal SMS never leave the phone.", 15, Color.DKGRAY));
        col.addView(text("Pairing key (from the website admin page → Pair a phone)", 13, Color.GRAY));
        key = new EditText(this); key.setHint("FC-XXXX-XXXX-XXXX-XXXX"); key.setSingleLine(true);
        key.setInputType(InputType.TYPE_CLASS_TEXT | InputType.TYPE_TEXT_FLAG_CAP_CHARACTERS | InputType.TYPE_TEXT_VARIATION_VISIBLE_PASSWORD);
        key.setText(Fwd.prefs(this).getString("key", ""));
        col.addView(key);
        col.addView(button("Save and test connection", BLUE, Color.WHITE, v -> saveAndTest()));
        col.addView(button("Admin: approve payments, phones, reports", NAVY, Color.WHITE, v -> startActivity(new android.content.Intent(this, AdminActivity.class))));
        col.addView(button("Send waiting messages again", Color.rgb(0x39, 0x39, 0x39), Color.WHITE, v -> retry()));
        status = text("", 15, BLUE); status.setTypeface(Typeface.DEFAULT_BOLD); col.addView(status);
        col.addView(text("Activity", 13, Color.GRAY));
        log = text("", 13, Color.BLACK); log.setTypeface(Typeface.MONOSPACE); col.addView(log);

        ScrollView sv = new ScrollView(this); sv.addView(col); root.addView(sv);
        setContentView(root);
        askPermissions();
    }

    @Override protected void onResume() { super.onResume(); refresh(); new Thread(() -> { Fwd.flush(this); runOnUiThread(this::refresh); }).start(); }

    private void askPermissions() {
        if (Build.VERSION.SDK_INT >= 33) requestPermissions(new String[]{Manifest.permission.RECEIVE_SMS, Manifest.permission.POST_NOTIFICATIONS}, 1);
        else if (Build.VERSION.SDK_INT >= 23) requestPermissions(new String[]{Manifest.permission.RECEIVE_SMS}, 1);
    }

    private void saveAndTest() {
        String k = key.getText().toString().trim().toUpperCase();
        Fwd.prefs(this).edit().putString("key", k).apply();
        status.setText("Testing…");
        new Thread(() -> {
            String msg;
            try { JSONObject p = new JSONObject(); p.put("ping", true); msg = "✔ " + Fwd.post(this, p); }
            catch (Exception e) { msg = "✘ " + e.getMessage(); }
            final String m = msg; runOnUiThread(() -> { status.setText(m); Fwd.log(this, m); refresh(); });
        }).start();
    }

    private void retry() {
        status.setText("Sending…");
        new Thread(() -> { int n = Fwd.flush(this); runOnUiThread(() -> { status.setText(n + " sent, " + Fwd.queued(this) + " still waiting"); refresh(); }); }).start();
    }

    private void refresh() {
        boolean sms = Build.VERSION.SDK_INT < 23 || checkSelfPermission(Manifest.permission.RECEIVE_SMS) == PackageManager.PERMISSION_GRANTED;
        boolean paired = !Fwd.prefs(this).getString("key", "").isEmpty();
        if (status.getText().length() == 0)
            status.setText(!sms ? "✘ Allow SMS permission (Settings → Apps → FloodCheck Pay → Permissions)" : !paired ? "Enter the pairing key" : "✔ Ready — waiting for payments");
        int q = Fwd.queued(this);
        log.setText((q > 0 ? q + " message(s) waiting for internet\n\n" : "") + Fwd.prefs(this).getString("log", "Nothing yet."));
    }

    private TextView text(String s, int sp, int color) {
        TextView t = new TextView(this); t.setText(s); t.setTextSize(sp); t.setTextColor(color); t.setPadding(0, dp(12), 0, dp(4)); return t;
    }

    private Button button(String s, int bg, int fg, android.view.View.OnClickListener l) {
        Button btn = new Button(this); btn.setText(s); btn.setAllCaps(false); btn.setBackgroundColor(bg); btn.setTextColor(fg); btn.setOnClickListener(l);
        btn.setGravity(Gravity.CENTER_VERTICAL | Gravity.START); btn.setPadding(dp(16), 0, dp(16), 0);
        LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, dp(48)); lp.topMargin = dp(12); btn.setLayoutParams(lp);
        return btn;
    }

    private int dp(int v) { return Math.round(v * getResources().getDisplayMetrics().density); }
}
