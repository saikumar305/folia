package in.saikumar.folia;

import android.app.Activity;
import android.content.ActivityNotFoundException;
import android.content.ClipData;
import android.content.Intent;
import android.net.Uri;
import android.os.Build;
import android.provider.MediaStore;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebView;
import java.util.LinkedHashSet;
import java.util.Set;

final class PhotoPicker extends WebChromeClient {
    static final int REQUEST = 42;
    private final Activity activity;
    private ValueCallback<Uri[]> callback;
    private boolean multiple;
    private boolean audio;
    private boolean project;

    PhotoPicker(Activity activity) {
        this.activity = activity;
    }

    @Override
    public boolean onShowFileChooser(WebView view, ValueCallback<Uri[]> result,
                                     FileChooserParams params) {
        finish(null);
        callback = result;
        multiple = params.getMode() == FileChooserParams.MODE_OPEN_MULTIPLE;
        audio = false;
        project = false;
        for (String type : params.getAcceptTypes()) {
            if (type.contains("zip")) project = true;
            if (type.startsWith("audio/")) audio = true;
        }
        if (!audio && !project && Build.VERSION.SDK_INT >= 33) {
            Intent picker = new Intent(MediaStore.ACTION_PICK_IMAGES);
            if (multiple) {
                picker.putExtra(MediaStore.EXTRA_PICK_IMAGES_MAX,
                        Math.min(20, MediaStore.getPickImagesMaxLimit()));
            }
            if (launch(picker)) return true;
        }
        Intent files = new Intent(Intent.ACTION_OPEN_DOCUMENT)
                .addCategory(Intent.CATEGORY_OPENABLE).setType(audio ? "audio/*" : "*/*")
                .putExtra(Intent.EXTRA_ALLOW_MULTIPLE, multiple);
        if (!audio && !project) files.putExtra(Intent.EXTRA_MIME_TYPES, new String[] {"image/*", "video/*"});
        if (!launch(files)) finish(null);
        return true;
    }

    private boolean launch(Intent intent) {
        try {
            activity.startActivityForResult(intent, REQUEST);
            return true;
        } catch (ActivityNotFoundException unavailable) {
            return false;
        }
    }

    void finish(Intent data) {
        if (callback == null) return;
        Set<Uri> selected = new LinkedHashSet<>();
        if (data != null) {
            ClipData clip = data.getClipData();
            if (clip == null) {
                addMedia(selected, data.getData());
            } else {
                for (int i = 0; i < clip.getItemCount() && selected.size() < (multiple ? 20 : 1); i++) {
                    addMedia(selected, clip.getItemAt(i).getUri());
                }
            }
        }
        ValueCallback<Uri[]> pending = callback;
        callback = null;
        pending.onReceiveValue(selected.isEmpty() ? null : selected.toArray(new Uri[0]));
    }

    private void addMedia(Set<Uri> selected, Uri uri) {
        if (uri == null || !"content".equals(uri.getScheme())) return;
        try {
            String type = activity.getContentResolver().getType(uri);
            if (project) {
                selected.add(uri);
                return;
            }
            if (type == null) return;
            boolean allowed = audio ? type.startsWith("audio/")
                    : type.startsWith("image/") || type.startsWith("video/");
            if (allowed) selected.add(uri);
        } catch (SecurityException ignored) {
            // A provider may revoke the grant before the activity resumes.
        }
    }
}
