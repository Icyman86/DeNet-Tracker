# DeNet Tracker on Android

The APK opens the tracker dashboard from your server. It uses the same
wallet, pool, history and rankings features as the browser version. Wallet
selections and display settings are stored by the Android app for each
server address.

## Connect over Wi-Fi

1. Run the current DeNet Tracker source with Node.js 24 on your computer. In
   PowerShell, set the bind address to your computer's private IPv4 address
   before starting the server. Replace the example address with yours.

   ```powershell
   $env:HOST = '192.168.1.50'
   node --use-env-proxy server.cjs
   ```

2. Connect your phone to the same trusted Wi-Fi network. Allow the chosen
   TCP port on the computer's private network if your firewall blocks it.
3. In the Android app, enter the computer's URL, for example
   `http://192.168.1.50:3000`. Keep the tracker server running while using
   the app. A tracker already hosted at an HTTPS address can also be used.

The app requires Android 8 or later and an up-to-date Android System
WebView. The connection setup is in English. Dashboard languages remain
available under Settings. Local HTTP is limited to private IPv4 addresses.
The APK is signed for direct installation with a project key.

## Build on Linux or macOS

Install JDK 17 or newer, Android SDK Platform 35 and Android Build Tools
35.0.0. Set `ANDROID_HOME`, `ANDROID_KEYSTORE` and
`ANDROID_KEYSTORE_PASSWORD`. The PKCS12 keystore should contain the key
alias `denet-tracker`, or set `ANDROID_KEY_ALIAS`. Run
`bash android/build.sh`. The signed APK is written to
`dist/DeNet-Tracker-Android.apk`. Reuse the same signing key for updates.
