package in.saikumar.folia;

import android.app.Activity;
import android.content.ClipData;
import android.content.ContentResolver;
import android.content.ContentValues;
import android.content.Intent;
import android.net.Uri;
import android.os.Environment;
import android.provider.MediaStore;
import android.util.Base64;
import android.webkit.JavascriptInterface;
import android.widget.Toast;
import java.io.IOException;
import java.io.OutputStream;
import java.util.ArrayList;
import java.util.Locale;

/** Writes one JPEG at a time on WebView's bridge thread. Only this batch can be shared. */
public final class Gallery {
    private final Activity activity;
    private final ArrayList<Uri> saved = new ArrayList<>();
    private long batch;

    Gallery(Activity activity) {
        this.activity = activity;
    }

    @JavascriptInterface
    public void begin() {
        saved.clear();
        batch = System.currentTimeMillis();
    }

    @JavascriptInterface
    public boolean saveJpeg(String encoded, int slide) {
        if (encoded == null || encoded.length() > 12000000 || slide < 1 || slide > 20
                || saved.size() >= 20 || batch == 0) return false;
        ContentResolver resolver = activity.getContentResolver();
        Uri location = null;
        boolean published = false;
        try {
            byte[] data = Base64.decode(encoded, Base64.DEFAULT);
            if (data.length < 4 || data[0] != (byte) 0xff || data[1] != (byte) 0xd8) return false;
            ContentValues values = new ContentValues();
            values.put(MediaStore.Images.Media.DISPLAY_NAME,
                    String.format(Locale.ROOT, "Folia-%d-%02d.jpg", batch, slide));
            values.put(MediaStore.Images.Media.MIME_TYPE, "image/jpeg");
            values.put(MediaStore.Images.Media.RELATIVE_PATH, Environment.DIRECTORY_PICTURES + "/Folia");
            values.put(MediaStore.Images.Media.IS_PENDING, 1);
            location = resolver.insert(MediaStore.Images.Media.EXTERNAL_CONTENT_URI, values);
            if (location == null) return false;
            try (OutputStream stream = resolver.openOutputStream(location)) {
                if (stream == null) return false;
                stream.write(data);
            }
            values.clear();
            values.put(MediaStore.Images.Media.IS_PENDING, 0);
            published = resolver.update(location, values, null, null) == 1;
            if (published) saved.add(location);
            return published;
        } catch (IOException | RuntimeException error) {
            return false;
        } finally {
            if (location != null && !published) {
                try {
                    resolver.delete(location, null, null);
                } catch (RuntimeException ignored) {
                    // Android expires pending entries if storage goes away.
                }
            }
        }
    }

    @JavascriptInterface
    public void share() {
        if (saved.isEmpty()) return;
        ArrayList<Uri> batchUris = new ArrayList<>(saved);
        activity.runOnUiThread(() -> {
            Intent send = new Intent().setType("image/jpeg")
                    .addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
            if (batchUris.size() == 1) {
                send.setAction(Intent.ACTION_SEND).putExtra(Intent.EXTRA_STREAM, batchUris.get(0));
            } else {
                send.setAction(Intent.ACTION_SEND_MULTIPLE)
                        .putParcelableArrayListExtra(Intent.EXTRA_STREAM, batchUris);
            }
            ClipData clip = ClipData.newRawUri("Folia", batchUris.get(0));
            for (int i = 1; i < batchUris.size(); i++) clip.addItem(new ClipData.Item(batchUris.get(i)));
            send.setClipData(clip);
            try {
                activity.startActivity(Intent.createChooser(send, "Share photos"));
            } catch (RuntimeException error) {
                Toast.makeText(activity, "Open Pictures/Folia to share.", Toast.LENGTH_LONG).show();
            }
        });
    }
}
