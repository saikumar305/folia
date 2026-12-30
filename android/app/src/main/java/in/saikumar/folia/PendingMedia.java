package in.saikumar.folia;

import android.content.ContentResolver;
import android.content.ContentValues;
import android.net.Uri;
import android.os.Environment;
import android.provider.MediaStore;
import android.provider.MediaStore.MediaColumns;
import android.util.Base64;
import java.io.IOException;
import java.io.OutputStream;
import java.util.Locale;

/** A partial file stays invisible to Gallery until its final chunk has been written. */
final class PendingMedia {
    private static final long MAX_VIDEO_BYTES = 512L * 1024L * 1024L;
    private final ContentResolver resolver;
    private final boolean video;
    private Uri location;
    private OutputStream stream;
    private long bytes;
    private boolean failed;

    PendingMedia(ContentResolver resolver, long batch, int slide, boolean video) {
        this.resolver = resolver;
        this.video = video;
        ContentValues values = new ContentValues();
        String file = String.format(Locale.ROOT, "Folia-%d-%02d.", batch, slide);
        String directory = video ? Environment.DIRECTORY_MOVIES : Environment.DIRECTORY_PICTURES;
        values.put(MediaColumns.DISPLAY_NAME, file + (video ? "mp4" : "jpg"));
        values.put(MediaColumns.MIME_TYPE, video ? "video/mp4" : "image/jpeg");
        values.put(MediaColumns.RELATIVE_PATH, directory + "/Folia");
        values.put(MediaColumns.IS_PENDING, 1);
        Uri collection = video ? MediaStore.Video.Media.EXTERNAL_CONTENT_URI
                               : MediaStore.Images.Media.EXTERNAL_CONTENT_URI;
        try {
            location = resolver.insert(collection, values);
            if (location != null) stream = resolver.openOutputStream(location);
        } catch (IOException | RuntimeException error) {
            failed = true;
        }
    }

    boolean append(String encoded) {
        if (failed || stream == null || encoded == null
                || encoded.length() > (video ? 524288 : 12000000)) return false;
        try {
            byte[] data = Base64.decode(encoded, Base64.DEFAULT);
            if (bytes == 0 && !validHeader(data)) {
                failed = true;
                return false;
            }
            if (video && bytes + data.length > MAX_VIDEO_BYTES) {
                failed = true;
                return false;
            }
            stream.write(data);
            bytes += data.length;
            return true;
        } catch (IOException | RuntimeException error) {
            failed = true;
            return false;
        }
    }

    private boolean validHeader(byte[] data) {
        if (!video) return data.length >= 4 && data[0] == (byte) 0xff && data[1] == (byte) 0xd8;
        return data.length >= 12 && data[4] == 'f' && data[5] == 't' && data[6] == 'y' && data[7] == 'p';
    }

    Uri finish(boolean publish) {
        if (location == null) return null;
        try {
            if (stream != null) stream.close();
            if (publish && !failed && bytes > 0) {
                ContentValues values = new ContentValues();
                values.put(MediaColumns.IS_PENDING, 0);
                if (resolver.update(location, values, null, null) == 1) return location;
            }
        } catch (IOException | RuntimeException error) {
            failed = true;
        }
        try {
            resolver.delete(location, null, null);
        } catch (RuntimeException ignored) {
            // The system also expires orphaned pending entries.
        }
        return null;
    }
}
