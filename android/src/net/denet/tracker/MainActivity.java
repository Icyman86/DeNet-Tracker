package net.denet.tracker;

import android.app.Activity;
import android.content.ActivityNotFoundException;
import android.content.Intent;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.view.WindowInsets;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebView;
import android.webkit.WebViewClient;

import java.io.ByteArrayInputStream;
import java.io.FilterInputStream;
import java.io.IOException;
import java.io.InputStream;
import java.util.HashMap;
import java.util.Map;
import java.util.TreeMap;
import javax.net.ssl.HttpsURLConnection;

public final class MainActivity extends Activity {
    private static final String HOST = "appassets.androidplatform.net";
    private WebView web;

    @Override public void onCreate(Bundle state) {
        super.onCreate(state);
        web = new WebView(this);
        if (Build.VERSION.SDK_INT >= 30) {
            getWindow().setDecorFitsSystemWindows(false);
            web.setOnApplyWindowInsetsListener((view, insets) -> {
                android.graphics.Insets edges = insets.getInsets(WindowInsets.Type.systemBars()
                    | WindowInsets.Type.displayCutout() | WindowInsets.Type.ime());
                view.setPadding(edges.left, edges.top, edges.right, edges.bottom);
                return insets;
            });
        }
        setContentView(web);
        web.getSettings().setJavaScriptEnabled(true);
        web.getSettings().setDomStorageEnabled(true);
        web.getSettings().setAllowFileAccess(false);
        web.getSettings().setAllowContentAccess(false);
        web.setWebViewClient(new WebViewClient() {
            @Override public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
                Uri uri = request.getUrl();
                if (isLocal(uri)) return false;
                if (request.isForMainFrame() && "https".equals(uri.getScheme())) {
                    try { startActivity(new Intent(Intent.ACTION_VIEW, uri)); }
                    catch (ActivityNotFoundException ignored) {}
                }
                return true;
            }

            @Override public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest request) {
                Uri uri = request.getUrl();
                if (!isLocal(uri) || !"GET".equals(request.getMethod())) return error(403);
                String path = uri.getPath();
                if ("/provider".equals(path)) return provider(request);
                String file;
                String type;
                if ("/".equals(path)) { file = "index.html"; type = "text/html"; }
                else if ("/app.js".equals(path)) { file = "app.js"; type = "text/javascript"; }
                else if ("/style.css".equals(path)) { file = "style.css"; type = "text/css"; }
                else return error(404);
                try {
                    Map<String, String> headers = new HashMap<>();
                    headers.put("Content-Security-Policy", "default-src 'none'; script-src 'self'; style-src 'self' 'unsafe-inline'; connect-src 'self'; form-action 'none'; frame-src 'none'");
                    return new WebResourceResponse(type, "utf-8", 200, "OK", headers, getAssets().open(file));
                } catch (IOException failure) { return error(500); }
            }
        });
        web.loadUrl("https://" + HOST + "/");
    }

    private static boolean isLocal(Uri uri) {
        return "https".equals(uri.getScheme()) && HOST.equals(uri.getAuthority());
    }

    private static WebResourceResponse error(int status) {
        return new WebResourceResponse("text/plain", "utf-8", status, "Unavailable", null,
            new ByteArrayInputStream(new byte[0]));
    }

    private static WebResourceResponse provider(WebResourceRequest request) {
        Map<String, String> input = new TreeMap<>(String.CASE_INSENSITIVE_ORDER);
        input.putAll(request.getRequestHeaders());
        HttpsURLConnection connection = null;
        try {
            connection = Provider.post(input.get("X-Provider"), input.get("X-JSON"), input.get("X-API-Key"));
            int status = connection.getResponseCode();
            if (status < 200 || (status >= 300 && status < 400)) throw new IOException("Unexpected status");
            Map<String, String> headers = new HashMap<>();
            headers.put("Cache-Control", "no-store");
            String retry = connection.getHeaderField("Retry-After");
            if (retry != null) headers.put("Retry-After", retry);
            InputStream stream = status < 400 ? connection.getInputStream() : connection.getErrorStream();
            final HttpsURLConnection active = connection;
            return new WebResourceResponse("application/json", "utf-8", status, "Provider response", headers,
                new FilterInputStream(stream == null ? new ByteArrayInputStream(new byte[0]) : stream) {
                    @Override public void close() throws IOException {
                        try { super.close(); } finally { active.disconnect(); }
                    }
                });
        } catch (IOException | RuntimeException failure) {
            if (connection != null) connection.disconnect();
            return error(502);
        }
    }

    @Override public void onDestroy() {
        web.destroy();
        super.onDestroy();
    }
}
