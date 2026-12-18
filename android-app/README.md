# FloodCheck Pay — phone app that approves payments

The phone that receives the mobile-money payments (0695738861) runs this app.
When a "money received" SMS arrives, the app sends it to the FloodCheck server.
The server matches the payer's name, number and amount with a request made on the website and unlocks the report.

## Install (once)
1. Copy `FloodCheck-Pay.apk` to the phone (WhatsApp to yourself, USB or Google Drive).
2. Open it. Android asks to allow installing from this source: allow it.
3. Open **FloodCheck Pay** and allow **SMS** and **notifications**.
4. On the website, open `#admin`, sign in, press **Pair a phone** and copy the key (FC-XXXX-…).
5. Paste the key in the app and press **Save and test connection**. It must say ✔.

## Keep it working
- Settings → Apps → FloodCheck Pay → Battery → **Unrestricted**, so Android does not stop it.
- No internet? Messages wait and are sent later ("Send waiting messages again").
- Only payment SMS from named senders (M-Pesa, Airtel Money, Mixx, HaloPesa…) are sent. SMS from ordinary phone numbers are ignored, which blocks fake "receipts".
- Lost the phone? Admin page → **Revoke** that device, then pair the new phone.

## Updating the app
Keep `floodcheck-pay.jks` and `SIGNING-KEEP-PRIVATE.txt` safe and never put them on GitHub.
Without them, a new version cannot be installed over the old one.
