package in.saikumar.folia;

import android.app.Activity;
import android.content.res.AssetManager;
import android.net.Uri;
import android.webkit.RenderProcessGoneDetail;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.Toast;
import java.io.ByteArrayInputStream;
import java.io.IOException;
import java.util.Collections;

/** Only the packaged editor can access the native media bridge. */
final class LocalEditor extends WebViewClient {
    static final String ORIGIN = "https://appassets.androidplatform.net";
    private final Activity activity;
    private final AssetManager assets;

    LocalEditor(Activity activity) {
        this.activity = activity;
        this.assets = activity.getAssets();
    }

    @Override
    public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
        return true;
    }

    @Override
    public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest request) {
        Uri uri = request.getUrl();
        String path = uri.getPath();
        if (uri.toString().startsWith(ORIGIN + "/") && path != null && !path.contains("..")
                && path.matches("/(assets/)?[a-zA-Z0-9_.-]+[.](html|js|css|svg|webp|woff2)")) {
            try {
                WebResourceResponse response = new WebResourceResponse(
                        mime(path), null, assets.open(path.substring(1)));
                response.setResponseHeaders(Collections.singletonMap("Content-Security-Policy",
                        "default-src 'none'; script-src 'self' 'wasm-unsafe-eval'; style-src 'self' 'unsafe-inline'; "
                        + "font-src 'self'; media-src blob:; worker-src blob:; img-src 'self' data: blob:; "
                        + "frame-src 'none'; base-uri 'none'; form-action 'none'"));
                return response;
            } catch (IOException ignored) {
                // Missing assets must never fall through to a network request.
            }
        }
        return new WebResourceResponse("text/plain", "UTF-8", 404, "Not Found",
                Collections.emptyMap(), new ByteArrayInputStream(new byte[0]));
    }

    @Override
    public boolean onRenderProcessGone(WebView view, RenderProcessGoneDetail detail) {
        activity.runOnUiThread(() -> {
            Toast.makeText(activity, "Editor ran out of memory. Reopening…", Toast.LENGTH_LONG).show();
            if (!activity.isFinishing() && !activity.isDestroyed()) activity.recreate();
        });
        return true;
    }

    private static String mime(String path) {
        if (path.endsWith(".html")) return "text/html";
        if (path.endsWith(".js")) return "application/javascript";
        if (path.endsWith(".css")) return "text/css";
        if (path.endsWith(".svg")) return "image/svg+xml";
        if (path.endsWith(".woff2")) return "font/woff2";
        return "image/webp";
    }
}
