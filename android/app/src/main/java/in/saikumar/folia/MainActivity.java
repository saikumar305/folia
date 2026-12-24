package in.saikumar.folia;

import android.app.Activity;
import android.content.Intent;
import android.graphics.Insets;
import android.os.Build;
import android.os.Bundle;
import android.view.WindowInsets;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.widget.FrameLayout;

public final class MainActivity extends Activity {
    private WebView editor;
    private PhotoPicker picker;
    private Gallery gallery;
    private DraftWriter draftWriter;

    @Override
    protected void onCreate(Bundle state) {
        super.onCreate(state);
        FrameLayout root = new FrameLayout(this);
        editor = new WebView(this);
        root.addView(editor);
        if (Build.VERSION.SDK_INT >= 35) {
            root.setOnApplyWindowInsetsListener((view, window) -> {
                Insets padding = window.getInsets(WindowInsets.Type.systemBars()
                        | WindowInsets.Type.displayCutout() | WindowInsets.Type.ime());
                view.setPadding(padding.left, padding.top, padding.right, padding.bottom);
                return WindowInsets.CONSUMED;
            });
        }
        setContentView(root);
        WebSettings settings = editor.getSettings();
        settings.setJavaScriptEnabled(true);
        settings.setDomStorageEnabled(true);
        settings.setAllowFileAccess(false);
        settings.setAllowContentAccess(true);
        settings.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
        picker = new PhotoPicker(this);
        editor.setWebViewClient(new LocalEditor(getAssets()));
        editor.setWebChromeClient(picker);
        gallery = new Gallery(this);
        editor.addJavascriptInterface(gallery, "FoliaGallery");
        draftWriter = new DraftWriter(this);
        editor.addJavascriptInterface(draftWriter, "FoliaDraft");
        editor.loadUrl(LocalEditor.ORIGIN + "/index.html");

        if (Build.VERSION.SDK_INT >= 33) {
            getOnBackInvokedDispatcher().registerOnBackInvokedCallback(
                    android.window.OnBackInvokedDispatcher.PRIORITY_DEFAULT, this::navigateBack);
        }
    }

    @Override
    protected void onActivityResult(int request, int result, Intent data) {
        super.onActivityResult(request, result, data);
        if (request == PhotoPicker.REQUEST) picker.finish(result == RESULT_OK ? data : null);
        if (request == DraftWriter.REQUEST) draftWriter.selected(result == RESULT_OK ? data : null);
    }

    @Override
    public void onBackPressed() {
        navigateBack();
    }

    private void navigateBack() {
        editor.evaluateJavascript("window.foliaBack && window.foliaBack()", handled -> {
            if (!"true".equals(handled)) moveTaskToBack(true);
        });
    }

    @Override
    protected void onDestroy() {
        picker.finish(null);
        gallery.finishVideo(false);
        draftWriter.abort();
        editor.removeJavascriptInterface("FoliaDraft");
        editor.removeJavascriptInterface("FoliaGallery");
        ((FrameLayout) editor.getParent()).removeView(editor);
        editor.destroy();
        super.onDestroy();
    }
}
