package tz.floodcheck.pay;

import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.provider.Telephony;
import android.telephony.SmsMessage;
import java.util.LinkedHashMap;
import java.util.Map;

/** Wakes up on every incoming SMS; forwards only mobile-money "received" messages. */
public class SmsReceiver extends BroadcastReceiver {
    @Override public void onReceive(Context ctx, Intent intent) {
        if (!Telephony.Sms.Intents.SMS_RECEIVED_ACTION.equals(intent.getAction())) return;
        SmsMessage[] parts = Telephony.Sms.Intents.getMessagesFromIntent(intent);
        if (parts == null) return;
        final Map<String, StringBuilder> bySender = new LinkedHashMap<>();
        long ts = System.currentTimeMillis();
        for (SmsMessage m : parts) {
            String from = m.getDisplayOriginatingAddress();
            if (!bySender.containsKey(from)) bySender.put(from, new StringBuilder());
            bySender.get(from).append(m.getMessageBody());
            ts = m.getTimestampMillis();
        }
        final Context app = ctx.getApplicationContext();
        final PendingResult pr = goAsync();
        final long when = ts;
        new Thread(() -> {
            try {
                for (Map.Entry<String, StringBuilder> e : bySender.entrySet()) {
                    String body = e.getValue().toString();
                    if (Fwd.isPayment(e.getKey(), body)) Fwd.forward(app, e.getKey(), body, when);
                }
            } finally { pr.finish(); }
        }).start();
    }
}
