package in.saikumar.folia;

import android.app.Activity;
import android.content.Intent;
import android.net.Uri;
import android.provider.DocumentsContract;
import android.util.Base64;
import android.webkit.JavascriptInterface;
import java.io.IOException;
import java.io.OutputStream;

/** Writes an editable project to a user-selected document, never shared-storage paths. */
public final class DraftWriter {
    static final int REQUEST = 43;
    private static final long MAX_BYTES = 512L * 1024 * 1024;
    private final Activity activity;
    private Uri uri;
    private OutputStream stream;
    private long bytes;
    private String state = "idle";

    DraftWriter(Activity activity) {
        this.activity = activity;
    }

    @JavascriptInterface
    public synchronized boolean request(String filename) {
        if ("pending".equals(state) || "ready".equals(state)
                || filename == null || !filename.endsWith(".folia.zip") || filename.length() > 200) {
            return false;
        }
        state = "pending";
        bytes = 0;
        activity.runOnUiThread(() -> {
            try {
                Intent intent = new Intent(Intent.ACTION_CREATE_DOCUMENT)
                        .addCategory(Intent.CATEGORY_OPENABLE)
                        .setType("application/zip")
                        .putExtra(Intent.EXTRA_TITLE, filename);
                activity.startActivityForResult(intent, REQUEST);
            } catch (RuntimeException error) {
                synchronized (this) { state = "failed"; }
            }
        });
        return true;
    }

    synchronized void selected(Intent data) {
        if (!"pending".equals(state)) return;
        uri = data == null ? null : data.getData();
        if (uri == null) {
            state = "cancelled";
            return;
        }
        try {
            stream = activity.getContentResolver().openOutputStream(uri, "w");
            if (stream == null) throw new IOException("No output stream");
            state = "ready";
        } catch (IOException | RuntimeException error) {
            abort();
            state = "failed";
        }
    }

    @JavascriptInterface
    public synchronized String status() {
        return state;
    }

    @JavascriptInterface
    public synchronized boolean append(String encoded) {
        if (!"ready".equals(state) || stream == null || encoded == null
                || encoded.length() > 524288) return false;
        try {
            byte[] data = Base64.decode(encoded, Base64.DEFAULT);
            if (bytes + data.length > MAX_BYTES || data.length == 0) return false;
            if (bytes == 0 && (data.length < 4 || data[0] != 'P' || data[1] != 'K'
                    || data[2] != 3 || data[3] != 4)) return false;
            stream.write(data);
            bytes += data.length;
            return true;
        } catch (IOException | RuntimeException error) {
            return false;
        }
    }

    @JavascriptInterface
    public synchronized boolean finish() {
        if (!"ready".equals(state) || bytes == 0 || stream == null) return false;
        try {
            stream.close();
            stream = null;
            uri = null;
            state = "idle";
            return true;
        } catch (IOException | RuntimeException error) {
            abort();
            return false;
        }
    }

    @JavascriptInterface
    public synchronized void abort() {
        try {
            if (stream != null) stream.close();
        } catch (IOException | RuntimeException ignored) {
            // Try to remove an incomplete document even if closing it fails.
        }
        stream = null;
        if (uri != null) {
            try {
                DocumentsContract.deleteDocument(activity.getContentResolver(), uri);
            } catch (Exception ignored) {
                // Provider may not support deletion; incomplete output is reported as failure.
            }
        }
        uri = null;
        state = "idle";
    }
}
