# DeNet Tracker on Android

Install the signed APK on Android 8 or later with an up-to-date Android
System WebView. Open DeNet Tracker and enter your public peaq wallet
address. The dashboard, scan engine and rankings run on the phone.
Live data uses Wi-Fi or mobile data. Auto refresh runs every five minutes
while the dashboard is active. The last successful reward scan is saved
locally with its timestamp.

Version 2 installs over the companion APK with the same signing key.
Add your wallets once in the standalone dashboard. The companion stored
its settings under the address of the computer it connected to.

Settings includes an optional Subscan API key for indexed license reads
and pool transaction samples. Without it, the tracker discovers licenses
on-chain. IP/port reachability shows as unknown on Android.

## Build on Linux or macOS

Run `npm ci` in the repository with Node.js 24. Install JDK 17 or newer, Android SDK Platform 35 and Android Build Tools
35.0.0. Set `ANDROID_HOME`, `ANDROID_KEYSTORE` and
`ANDROID_KEYSTORE_PASSWORD`. The PKCS12 keystore should contain the key
alias `denet-tracker`, or set `ANDROID_KEY_ALIAS`. Run
`bash android/build.sh`. The signed APK is written to
`dist/DeNet-Tracker-Android.apk`. Reuse the same signing key for updates.
