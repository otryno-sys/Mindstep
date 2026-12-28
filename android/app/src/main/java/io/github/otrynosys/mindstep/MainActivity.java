package io.github.otrynosys.mindstep;

import android.annotation.SuppressLint;
import android.app.Activity;
import android.app.AlertDialog;
import android.content.ActivityNotFoundException;
import android.content.Intent;
import android.content.res.Configuration;
import android.graphics.Color;
import android.graphics.Insets;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.view.View;
import android.view.Window;
import android.view.WindowInsets;
import android.view.WindowInsetsController;
import android.webkit.CookieManager;
import android.webkit.JavascriptInterface;
import android.webkit.JsPromptResult;
import android.webkit.JsResult;
import android.webkit.RenderProcessGoneDetail;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.EditText;
import android.widget.Toast;

import java.io.ByteArrayInputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.nio.charset.StandardCharsets;
import java.util.Collections;

public class MainActivity extends Activity {

    private static final String LOCAL_HOST = "mindstep.local";
    private static final String APP_URL = "https://" + LOCAL_HOST + "/index.html";
    private static final int REQ_OPEN_JSON = 1001;
    private static final int REQ_CREATE_JSON = 1002;
    private static final int BG_LIGHT = Color.parseColor("#eef2f1");
    private static final int BG_DARK = Color.parseColor("#101b1e");

    private static final String EXPORT_BRIDGE_JS =
            "(function(){"
            + "if(!window.MS||!window.MS.ExportManager||!window.MindstepAndroid)return;"
            + "if(window.MS.ExportManager.__androidWrapped)return;"
            + "window.MS.ExportManager.__androidWrapped=true;"
            + "window.MS.ExportManager.download=function(jsonText,filename){"
            + "var name=(filename&&filename!=='mindstep-0.4-backup.json')?String(filename):'mindstep-0.5.0-backup.json';"
            + "window.MindstepAndroid.saveJson(String(jsonText||''),name);"
            + "};"
            + "})();";

    private WebView webView;
    private ValueCallback<Uri[]> filePathCallback;
    private byte[] pendingExportBytes;

    @SuppressLint("SetJavaScriptEnabled")
    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);

        final boolean isDark = isNightMode();
        applyWindowAppearance(isDark);

        webView = new WebView(this);
        webView.setBackgroundColor(isDark ? BG_DARK : BG_LIGHT);
        webView.setVerticalScrollBarEnabled(true);
        webView.setHorizontalScrollBarEnabled(false);

        setupWindowInsets(webView);
        configureWebSettings(webView.getSettings());

        webView.addJavascriptInterface(new MindstepBridge(), "MindstepAndroid");
        webView.setWebViewClient(new LocalAssetWebViewClient());
        webView.setWebChromeClient(new MindstepWebChromeClient());

        setContentView(webView);

        if (savedInstanceState != null) {
            webView.restoreState(savedInstanceState);
        }
        if (webView.getUrl() == null) {
            webView.loadUrl(APP_URL);
        }
    }

    @SuppressLint("SetJavaScriptEnabled")
    private void configureWebSettings(WebSettings settings) {
        settings.setJavaScriptEnabled(true);
        settings.setDomStorageEnabled(true);
        settings.setDatabaseEnabled(true);
        settings.setAllowFileAccess(false);
        settings.setAllowContentAccess(false);
        settings.setAllowFileAccessFromFileURLs(false);
        settings.setAllowUniversalAccessFromFileURLs(false);
        settings.setSupportZoom(false);
        settings.setBuiltInZoomControls(false);
        settings.setDisplayZoomControls(false);
        settings.setLoadWithOverviewMode(true);
        settings.setUseWideViewPort(true);
        settings.setMediaPlaybackRequiresUserGesture(true);
        settings.setCacheMode(WebSettings.LOAD_NO_CACHE);
        settings.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            settings.setSafeBrowsingEnabled(false);
        }
    }

    private boolean isNightMode() {
        int mask = getResources().getConfiguration().uiMode & Configuration.UI_MODE_NIGHT_MASK;
        return mask == Configuration.UI_MODE_NIGHT_YES;
    }

    @SuppressWarnings("deprecation")
    private void applyWindowAppearance(boolean isDark) {
        Window window = getWindow();
        if (window == null) return;
        int bg = isDark ? BG_DARK : BG_LIGHT;
        window.setStatusBarColor(bg);
        window.setNavigationBarColor(bg);
        View decor = window.getDecorView();
        decor.setBackgroundColor(bg);

        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
            WindowInsetsController controller = window.getInsetsController();
            if (controller != null) {
                int mask = WindowInsetsController.APPEARANCE_LIGHT_STATUS_BARS
                        | WindowInsetsController.APPEARANCE_LIGHT_NAVIGATION_BARS;
                controller.setSystemBarsAppearance(isDark ? 0 : mask, mask);
            }
        } else if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
            int flags = decor.getSystemUiVisibility();
            if (isDark) {
                flags &= ~View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR;
            } else {
                flags |= View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR;
            }
            decor.setSystemUiVisibility(flags);
        }
    }

    @SuppressWarnings("deprecation")
    private void setupWindowInsets(View target) {
        target.setOnApplyWindowInsetsListener((view, insets) -> {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
                Insets bars = insets.getInsets(
                        WindowInsets.Type.systemBars()
                                | WindowInsets.Type.displayCutout()
                                | WindowInsets.Type.ime()
                );
                view.setPadding(bars.left, bars.top, bars.right, bars.bottom);
            } else {
                view.setPadding(
                        insets.getSystemWindowInsetLeft(),
                        insets.getSystemWindowInsetTop(),
                        insets.getSystemWindowInsetRight(),
                        insets.getSystemWindowInsetBottom()
                );
            }
            return insets;
        });
    }

    @Override
    public void onConfigurationChanged(Configuration newConfig) {
        super.onConfigurationChanged(newConfig);
        boolean isDark = (newConfig.uiMode & Configuration.UI_MODE_NIGHT_MASK) == Configuration.UI_MODE_NIGHT_YES;
        applyWindowAppearance(isDark);
        if (webView != null) {
            webView.setBackgroundColor(isDark ? BG_DARK : BG_LIGHT);
        }
    }

    @Override
    protected void onSaveInstanceState(Bundle outState) {
        super.onSaveInstanceState(outState);
        if (webView != null) {
            webView.saveState(outState);
        }
    }

    @Override
    protected void onPause() {
        super.onPause();
        CookieManager.getInstance().flush();
        if (webView != null) {
            webView.onPause();
        }
    }

    @Override
    protected void onResume() {
        super.onResume();
        if (webView != null) {
            webView.onResume();
        }
    }

    @Override
    protected void onDestroy() {
        if (filePathCallback != null) {
            filePathCallback.onReceiveValue(null);
            filePathCallback = null;
        }
        if (webView != null) {
            webView.removeJavascriptInterface("MindstepAndroid");
            webView.destroy();
            webView = null;
        }
        super.onDestroy();
    }

    @Override
    @SuppressWarnings("deprecation")
    public void onBackPressed() {
        if (webView != null && webView.canGoBack()) {
            webView.goBack();
        } else {
            super.onBackPressed();
        }
    }

    @Override
    protected void onActivityResult(int requestCode, int resultCode, Intent data) {
        super.onActivityResult(requestCode, resultCode, data);

        if (requestCode == REQ_OPEN_JSON) {
            ValueCallback<Uri[]> cb = filePathCallback;
            filePathCallback = null;
            if (cb == null) return;
            Uri[] result = null;
            if (resultCode == RESULT_OK && data != null && data.getData() != null) {
                result = new Uri[]{data.getData()};
            }
            cb.onReceiveValue(result);
            return;
        }

        if (requestCode == REQ_CREATE_JSON) {
            byte[] payload = pendingExportBytes;
            pendingExportBytes = null;
            if (resultCode != RESULT_OK || data == null || data.getData() == null || payload == null) {
                Toast.makeText(this, "Esportazione annullata.", Toast.LENGTH_SHORT).show();
                return;
            }
            Uri targetUri = data.getData();
            try (OutputStream out = getContentResolver().openOutputStream(targetUri, "wt")) {
                if (out == null) throw new IOException("Impossibile aprire il file selezionato.");
                out.write(payload);
                out.flush();
                Toast.makeText(this, "Backup JSON salvato correttamente.", Toast.LENGTH_LONG).show();
            } catch (IOException ex) {
                Toast.makeText(this, "Errore nel salvataggio del backup.", Toast.LENGTH_LONG).show();
            }
        }
    }

    private final class MindstepBridge {
        @JavascriptInterface
        public void saveJson(final String jsonText, final String filename) {
            final byte[] bytes = (jsonText == null ? "" : jsonText).getBytes(StandardCharsets.UTF_8);
            final String safeName = sanitizeFilename(filename);
            runOnUiThread(() -> {
                pendingExportBytes = bytes;
                Intent intent = new Intent(Intent.ACTION_CREATE_DOCUMENT);
                intent.addCategory(Intent.CATEGORY_OPENABLE);
                intent.setType("application/json");
                intent.putExtra(Intent.EXTRA_TITLE, safeName);
                try {
                    startActivityForResult(intent, REQ_CREATE_JSON);
                } catch (ActivityNotFoundException e) {
                    pendingExportBytes = null;
                    Toast.makeText(MainActivity.this, "Nessun gestore file disponibile.", Toast.LENGTH_LONG).show();
                }
            });
        }

        private String sanitizeFilename(String raw) {
            if (raw == null || raw.trim().isEmpty()) return "mindstep-0.5.0-backup.json";
            String clean = raw.replaceAll("[^a-zA-Z0-9._-]", "_");
            if (!clean.toLowerCase().endsWith(".json")) clean = clean + ".json";
            return clean;
        }
    }

    private final class LocalAssetWebViewClient extends WebViewClient {
        @Override
        public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest request) {
            Uri uri = request.getUrl();
            if (uri == null) return blockedResponse();

            String scheme = uri.getScheme();
            if ("data".equalsIgnoreCase(scheme)) {
                return null;
            }

            if (!"https".equalsIgnoreCase(scheme) || !LOCAL_HOST.equalsIgnoreCase(uri.getHost())) {
                return blockedResponse();
            }

            String path = uri.getPath();
            if (path == null || path.isEmpty() || "/".equals(path) || "/index.html".equals(path)) {
                try {
                    InputStream stream = getAssets().open("index.html");
                    WebResourceResponse resp = new WebResourceResponse("text/html", "UTF-8", stream);
                    resp.setResponseHeaders(Collections.singletonMap(
                            "Content-Security-Policy",
                            "default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src data:; connect-src 'none'; font-src 'none'; frame-src 'none'; object-src 'none'; base-uri 'none'"
                    ));
                    return resp;
                } catch (IOException e) {
                    return blockedResponse();
                }
            }

            if ("/favicon.ico".equals(path)) {
                return new WebResourceResponse("image/x-icon", null, new ByteArrayInputStream(new byte[0]));
            }

            return blockedResponse();
        }

        @Override
        public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
            Uri uri = request.getUrl();
            if (uri != null && "https".equalsIgnoreCase(uri.getScheme()) && LOCAL_HOST.equalsIgnoreCase(uri.getHost())) {
                return false;
            }
            // Block all external navigations: fully offline app.
            return true;
        }

        @Override
        public void onPageFinished(WebView view, String url) {
            super.onPageFinished(view, url);
            view.evaluateJavascript(EXPORT_BRIDGE_JS, null);
        }

        @Override
        public boolean onRenderProcessGone(WebView view, RenderProcessGoneDetail detail) {
            recreate();
            return true;
        }

        private WebResourceResponse blockedResponse() {
            return new WebResourceResponse(
                    "text/plain",
                    "UTF-8",
                    403,
                    "Offline Only",
                    Collections.emptyMap(),
                    new ByteArrayInputStream(new byte[0])
            );
        }
    }

    private final class MindstepWebChromeClient extends WebChromeClient {
        @Override
        public boolean onShowFileChooser(WebView view, ValueCallback<Uri[]> callback, FileChooserParams params) {
            if (filePathCallback != null) {
                filePathCallback.onReceiveValue(null);
            }
            filePathCallback = callback;

            Intent intent = new Intent(Intent.ACTION_OPEN_DOCUMENT);
            intent.addCategory(Intent.CATEGORY_OPENABLE);
            intent.setType("*/*");
            intent.putExtra(Intent.EXTRA_MIME_TYPES, new String[]{
                    "application/json",
                    "text/plain",
                    "application/octet-stream"
            });

            try {
                startActivityForResult(Intent.createChooser(intent, "Seleziona file JSON MINDSTEP"), REQ_OPEN_JSON);
                return true;
            } catch (ActivityNotFoundException e) {
                filePathCallback = null;
                Toast.makeText(MainActivity.this, "Nessun gestore file disponibile.", Toast.LENGTH_LONG).show();
                return false;
            }
        }

        @Override
        public boolean onJsAlert(WebView view, String url, String message, JsResult result) {
            new AlertDialog.Builder(MainActivity.this)
                    .setTitle("MINDSTEP")
                    .setMessage(message)
                    .setPositiveButton("OK", (d, w) -> result.confirm())
                    .setOnCancelListener(d -> result.cancel())
                    .show();
            return true;
        }

        @Override
        public boolean onJsConfirm(WebView view, String url, String message, JsResult result) {
            new AlertDialog.Builder(MainActivity.this)
                    .setTitle("MINDSTEP")
                    .setMessage(message)
                    .setPositiveButton("Conferma", (d, w) -> result.confirm())
                    .setNegativeButton("Annulla", (d, w) -> result.cancel())
                    .setOnCancelListener(d -> result.cancel())
                    .show();
            return true;
        }

        @Override
        public boolean onJsPrompt(WebView view, String url, String message, String defaultValue, JsPromptResult result) {
            final EditText input = new EditText(MainActivity.this);
            input.setText(defaultValue == null ? "" : defaultValue);
            new AlertDialog.Builder(MainActivity.this)
                    .setTitle("MINDSTEP")
                    .setMessage(message)
                    .setView(input)
                    .setPositiveButton("OK", (d, w) -> result.confirm(input.getText().toString()))
                    .setNegativeButton("Annulla", (d, w) -> result.cancel())
                    .setOnCancelListener(d -> result.cancel())
                    .show();
            return true;
        }
    }
}
