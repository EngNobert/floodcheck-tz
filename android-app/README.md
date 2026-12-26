# FloodCheck phone app (for the owner)

The FloodCheck site in one app. On the phone that receives the money it also approves payments: when a "money received" SMS arrives, it goes to the server, which matches name, number and amount with a request made on the website.

## Set up (once)
1. Install `FloodCheck.apk`. If the old "FloodCheck Pay" is on the phone, remove it.
2. Open it, press **Send me the code**, type the 8 numbers from the email. The phone connects by itself.
3. Press **Allow** for payment SMS and for always on.

Android 13 and newer may block SMS for apps that are not from the Play Store ("Restricted setting"): app settings, ⋮, **Allow restricted settings**, then press Allow again.

## Good to know
- The code goes only to the email of the FloodCheck admin. A login lasts 30 days; approving payments goes on after that.
- No internet? Messages wait and are sent when it is back.
- Only payment SMS from named senders (M-Pesa, Airtel Money, Mixx, HaloPesa…) are sent. SMS from ordinary numbers are ignored, which blocks fake receipts.
- The first message from each money service must be approved by hand once; after that the balance is checked.
- Lost the phone? Admin page, "Your phones and logins", **Revoke**. Login and SMS stop together.

## Build
`./build.sh` (Git Bash, Android SDK 36). The screens are the website, so most changes need no new app.
Keep `floodcheck-app.jks` and `floodcheck-app.pass` safe and off GitHub. Without them a new version cannot be installed over the old one.
Server side: `supabase/functions/floodcheck-app` (codes, 30-day login, connecting) and `floodcheck-sms` (payments).
