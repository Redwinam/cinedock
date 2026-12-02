package com.redwinam.cinedock;

import android.app.AlertDialog;
import android.content.ClipData;
import android.content.Intent;
import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import android.net.Uri;
import android.widget.ImageView;
import android.widget.Toast;

final class IconSelection {
    static void choose(MainActivity activity, Catalog.Entry entry, int style, boolean picking) {
        int id = entry.resourceId(activity, style);
        if (id == 0) { Toast.makeText(activity, "这张图标暂不可用", Toast.LENGTH_SHORT).show(); return; }
        if (picking) {
            Uri uri = Uri.parse("content://com.redwinam.cinedock.icons/icon/" + entry.resourceName(style));
            Intent result = new Intent().setDataAndType(uri, "image/png")
                .addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
            result.setClipData(ClipData.newRawUri(entry.title, uri));
            // Projectivy/Candybar compatibility: this identifies the full-size packaged drawable.
            result.putExtra(Intent.EXTRA_SHORTCUT_ICON_RESOURCE, Intent.ShortcutIconResource.fromContext(activity, id));
            // A bounded legacy bitmap keeps older icon pickers below Binder transaction limits.
            BitmapFactory.Options options = new BitmapFactory.Options(); options.inSampleSize = 2;
            Bitmap fallback = BitmapFactory.decodeResource(activity.getResources(), id, options);
            result.putExtra("icon", fallback);
            activity.setResult(android.app.Activity.RESULT_OK, result); activity.finish();
        } else {
            ImageView preview = new ImageView(activity); preview.setImageResource(id); preview.setScaleType(ImageView.ScaleType.FIT_CENTER);
            preview.setPadding(activity.dp(20), activity.dp(12), activity.dp(20), activity.dp(12)); preview.setAdjustViewBounds(true);
            AlertDialog dialog = new AlertDialog.Builder(activity).setTitle(entry.title + " · " + Catalog.STYLES[style])
                .setView(preview).setMessage("在 Projectivy 长按对应卡片，选择“更改图标 → 从图标包 → 映匣 · CineDock”。")
                .setPositiveButton("知道了", null).create();
            dialog.show(); dialog.getWindow().setLayout(activity.dp(620), activity.dp(420));
        }
    }
}
