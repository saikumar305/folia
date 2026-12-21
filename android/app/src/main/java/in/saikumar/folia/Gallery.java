package in.saikumar.folia;

import android.app.Activity;
import android.content.ClipData;
import android.content.Intent;
import android.net.Uri;
import android.webkit.JavascriptInterface;
import android.widget.Toast;
import java.util.ArrayList;

/** Only files created by this export are available to the share sheet. */
public final class Gallery {
    private final Activity activity;
    private final ArrayList<Uri> saved = new ArrayList<>();
    private long batch;
    private PendingMedia pending;
    private boolean hasImages;
    private boolean hasVideos;

    Gallery(Activity activity) {
        this.activity = activity;
    }

    @JavascriptInterface
    public synchronized void begin() {
        finishVideo(false);
        saved.clear();
        batch = System.currentTimeMillis();
        hasImages = false;
        hasVideos = false;
    }

    private boolean validSlide(int slide) {
        return batch != 0 && saved.size() < 20 && slide >= 1 && slide <= 20 && pending == null;
    }

    @JavascriptInterface
    public synchronized boolean saveJpeg(String encoded, int slide) {
        if (!validSlide(slide)) return false;
        PendingMedia image = new PendingMedia(activity.getContentResolver(), batch, slide, false);
        Uri location = image.finish(image.append(encoded));
        if (location == null) return false;
        hasImages = true;
        saved.add(location);
        return true;
    }

    @JavascriptInterface
    public synchronized boolean startVideo(int slide) {
        if (!validSlide(slide)) return false;
        pending = new PendingMedia(activity.getContentResolver(), batch, slide, true);
        return true;
    }

    @JavascriptInterface
    public synchronized boolean appendVideo(String encoded) {
        return pending != null && pending.append(encoded);
    }

    @JavascriptInterface
    public synchronized boolean finishVideo(boolean publish) {
        if (pending == null) return false;
        Uri location = pending.finish(publish);
        pending = null;
        if (location == null) return false;
        hasVideos = true;
        saved.add(location);
        return true;
    }

    @JavascriptInterface
    public synchronized void share() {
        if (saved.isEmpty() || pending != null) return;
        ArrayList<Uri> files = new ArrayList<>(saved);
        String mime = hasVideos ? (hasImages ? "*/*" : "video/mp4") : "image/jpeg";
        activity.runOnUiThread(() -> {
            Intent send = new Intent().setType(mime).addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
            if (files.size() == 1) {
                send.setAction(Intent.ACTION_SEND).putExtra(Intent.EXTRA_STREAM, files.get(0));
            } else {
                send.setAction(Intent.ACTION_SEND_MULTIPLE)
                        .putParcelableArrayListExtra(Intent.EXTRA_STREAM, files);
            }
            ClipData clip = ClipData.newRawUri("Folia", files.get(0));
            for (int i = 1; i < files.size(); i++) clip.addItem(new ClipData.Item(files.get(i)));
            send.setClipData(clip);
            try {
                activity.startActivity(Intent.createChooser(send, "Share carousel"));
            } catch (RuntimeException error) {
                Toast.makeText(activity, "Open your Folia album to share.", Toast.LENGTH_LONG).show();
            }
        });
    }
}
