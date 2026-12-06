package net.denet.tracker;

import android.app.Activity;
import android.content.Intent;
import android.content.SharedPreferences;
import android.graphics.Color;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.text.InputType;
import android.view.Gravity;
import android.view.View;
import android.view.WindowInsets;
import android.view.WindowManager;
import android.view.inputmethod.InputMethodManager;
import android.webkit.CookieManager;
import android.webkit.WebResourceError;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.Button;
import android.widget.EditText;
import android.widget.LinearLayout;
import android.widget.ProgressBar;
import android.widget.ScrollView;
import android.widget.TextView;

import java.io.ByteArrayInputStream;
import java.net.URI;
import java.net.URISyntaxException;
import java.util.Collections;

public final class MainActivity extends Activity {
    private static final int BACKGROUND = Color.rgb(16, 16, 14);
    private static final int ACCENT = Color.rgb(247, 222, 55);
    private static final int TEXT = Color.rgb(246, 245, 238);
    private static final int MUTED = Color.rgb(185, 185, 172);
    private volatile URI server;
    private SharedPreferences preferences;
    private EditText address;
    private TextView status;
    private ScrollView setup;
    private ProgressBar progress;
    private WebView web;
    private Button backToDashboard;

    @Override public void onCreate(Bundle state) {
        super.onCreate(state);
        preferences = getSharedPreferences("tracker", MODE_PRIVATE);
        getWindow().setSoftInputMode(WindowManager.LayoutParams.SOFT_INPUT_ADJUST_RESIZE);
        LinearLayout root = new LinearLayout(this);
        root.setOrientation(LinearLayout.VERTICAL);
        root.setBackgroundColor(BACKGROUND);
        if (Build.VERSION.SDK_INT >= 30) {
            getWindow().setDecorFitsSystemWindows(false);
            root.setOnApplyWindowInsetsListener((view, insets) -> {
                android.graphics.Insets edges = insets.getInsets(
                    WindowInsets.Type.systemBars() | WindowInsets.Type.displayCutout() | WindowInsets.Type.ime());
                view.setPadding(edges.left, edges.top, edges.right, edges.bottom);
                return insets;
            });
        }
        setContentView(root);

        LinearLayout toolbar = new LinearLayout(this);
        toolbar.setGravity(Gravity.CENTER_VERTICAL);
        toolbar.setPadding(dp(16), 0, dp(8), 0);
        TextView title = text("DeNet Tracker", 19, ACCENT);
        toolbar.addView(title, new LinearLayout.LayoutParams(0, -2, 1));
        Button serverButton = new Button(this);
        serverButton.setText("Server");
        serverButton.setOnClickListener(v -> showSetup(""));
        toolbar.addView(serverButton);
        root.addView(toolbar, new LinearLayout.LayoutParams(-1, dp(52)));

        progress = new ProgressBar(this, null, android.R.attr.progressBarStyleHorizontal);
        progress.setIndeterminate(true);
        progress.setVisibility(View.GONE);
        root.addView(progress, new LinearLayout.LayoutParams(-1, dp(3)));

        setup = new ScrollView(this);
        LinearLayout form = new LinearLayout(this);
        form.setOrientation(LinearLayout.VERTICAL);
        form.setPadding(dp(20), dp(28), dp(20), dp(16));
        form.addView(text("Connect to your tracker", 26, TEXT));
        TextView help = text("Start DeNet Tracker on your computer. On the same Wi-Fi network, enter its local IP address and port. A hosted tracker can use an HTTPS address.", 16, MUTED);
        help.setPadding(0, dp(12), 0, dp(18));
        form.addView(help);
        TextView addressLabel = text("Server address", 14, TEXT);
        address = new EditText(this);
        address.setId(View.generateViewId());
        addressLabel.setLabelFor(address.getId());
        form.addView(addressLabel);
        address.setInputType(InputType.TYPE_CLASS_TEXT | InputType.TYPE_TEXT_VARIATION_URI);
        address.setSingleLine(true);
        address.setTextColor(TEXT);
        address.setHintTextColor(MUTED);
        address.setHint("http://192.168.1.50:3000");
        form.addView(address, new LinearLayout.LayoutParams(-1, -2));
        status = text("", 15, MUTED);
        status.setAccessibilityLiveRegion(View.ACCESSIBILITY_LIVE_REGION_POLITE);
        form.addView(status);
        Button connect = new Button(this);
        connect.setText("Connect");
        connect.setOnClickListener(v -> connect());
        form.addView(connect);
        backToDashboard = new Button(this);
        backToDashboard.setText("Back to dashboard");
        backToDashboard.setOnClickListener(v -> {
            setup.setVisibility(View.GONE);
            web.setVisibility(View.VISIBLE);
        });
        form.addView(backToDashboard);
        setup.addView(form);
        root.addView(setup, new LinearLayout.LayoutParams(-1, 0, 1));

        web = new WebView(this);
        web.setBackgroundColor(BACKGROUND);
        web.setVisibility(View.GONE);
        WebSettings settings = web.getSettings();
        settings.setJavaScriptEnabled(true);
        settings.setDomStorageEnabled(true);
        settings.setAllowFileAccess(false);
        settings.setAllowContentAccess(false);
        settings.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
        settings.setSupportMultipleWindows(false);
        CookieManager.getInstance().setAcceptThirdPartyCookies(web, false);
        web.setWebViewClient(new TrackerClient());
        root.addView(web, new LinearLayout.LayoutParams(-1, 0, 1));

        address.setText(preferences.getString("server", ""));
        showSetup("");
        if (address.length() > 0) connect();
    }

    private void connect() {
        URI selected;
        try {
            selected = ServerAddress.parse(address.getText().toString());
        } catch (URISyntaxException invalid) {
            status.setText("Enter an HTTPS server address or an HTTP address with a private IPv4 address and optional port.");
            return;
        }
        web.stopLoading();
        server = selected;
        InputMethodManager keyboard = getSystemService(InputMethodManager.class);
        if (keyboard != null) keyboard.hideSoftInputFromWindow(address.getWindowToken(), 0);
        setup.setVisibility(View.GONE);
        web.setVisibility(View.VISIBLE);
        progress.setVisibility(View.VISIBLE);
        web.loadUrl(selected.toString());
    }

    private void showSetup(String message) {
        progress.setVisibility(View.GONE);
        web.setVisibility(View.GONE);
        setup.setVisibility(View.VISIBLE);
        status.setText(message);
        backToDashboard.setVisibility(server != null &&
            ServerAddress.sameOrigin(server, web.getUrl() == null ? "" : web.getUrl()) &&
            message.isEmpty() ? View.VISIBLE : View.GONE);
    }

    private final class TrackerClient extends WebViewClient {
        @Override public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
            Uri url = request.getUrl();
            if (ServerAddress.sameOrigin(server, url.toString())) return false;
            if (request.isForMainFrame() && request.hasGesture() && "https".equals(url.getScheme())) {
                try { startActivity(new Intent(Intent.ACTION_VIEW, url)); }
                catch (android.content.ActivityNotFoundException ignored) {}
            }
            return true;
        }

        @Override public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest request) {
            if (ServerAddress.sameOrigin(server, request.getUrl().toString())) return null;
            return new WebResourceResponse("text/plain", "utf-8", 403, "Forbidden",
                Collections.emptyMap(), new ByteArrayInputStream(new byte[0]));
        }

        @Override public void onPageFinished(WebView view, String url) {
            if (web.getVisibility() == View.VISIBLE && ServerAddress.sameOrigin(server, url)) {
                progress.setVisibility(View.GONE);
                preferences.edit().putString("server", server.toString()).apply();
            }
        }

        @Override public void onReceivedError(WebView view, WebResourceRequest request, WebResourceError error) {
            if (request.isForMainFrame() && ServerAddress.sameOrigin(server, request.getUrl().toString())) {
                showSetup("The tracker could not be reached. Check the address, Wi-Fi connection and server.");
            }
        }

        @Override public void onReceivedHttpError(WebView view, WebResourceRequest request, WebResourceResponse error) {
            if (request.isForMainFrame()) {
                showSetup("The server returned HTTP " + error.getStatusCode() + ". Check the tracker address.");
            }
        }
    }

    @SuppressWarnings("deprecation")
    @Override public void onBackPressed() {
        if (setup.getVisibility() == View.VISIBLE && backToDashboard.getVisibility() == View.VISIBLE) {
            backToDashboard.performClick();
        } else if (web.getVisibility() == View.VISIBLE && web.canGoBack()) {
            web.goBack();
        } else {
            super.onBackPressed();
        }
    }

    @Override protected void onDestroy() {
        web.stopLoading();
        web.destroy();
        super.onDestroy();
    }

    private int dp(int value) {
        return Math.round(value * getResources().getDisplayMetrics().density);
    }

    private TextView text(String value, int size, int color) {
        TextView view = new TextView(this);
        view.setText(value);
        view.setTextSize(size);
        view.setTextColor(color);
        return view;
    }
}
