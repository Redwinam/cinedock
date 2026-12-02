package com.redwinam.cinedock;

import android.graphics.BitmapFactory;
import android.text.TextUtils;
import android.view.Gravity;
import android.view.View;
import android.view.ViewGroup;
import android.widget.BaseAdapter;
import android.widget.ImageView;
import android.widget.LinearLayout;
import android.widget.TextView;

final class IconsAdapter extends BaseAdapter {
        private final MainActivity activity;
        IconsAdapter(MainActivity activity) { this.activity = activity; }
        @Override public int getCount() { return activity.entries.size(); }
        @Override public Object getItem(int position) { return activity.entries.get(position); }
        @Override public long getItemId(int position) { return position; }
        @Override public View getView(int position, View convert, ViewGroup parent) {
            LinearLayout tile;
            if (convert instanceof LinearLayout) tile = (LinearLayout) convert;
            else {
                tile = new LinearLayout(activity); tile.setOrientation(LinearLayout.VERTICAL);
                tile.setGravity(Gravity.CENTER); tile.setPadding(activity.dp(9), activity.dp(9), activity.dp(9), activity.dp(10));
                tile.setBackground(activity.shape(0xFF182433, 0xFF263547, 1));
                ImageView image = new ImageView(activity); image.setScaleType(ImageView.ScaleType.FIT_CENTER);
                tile.addView(image, new LinearLayout.LayoutParams(-1, activity.dp(122)));
                TextView label = activity.text("", 16, 0xFFF1F5FA); label.setGravity(Gravity.CENTER); label.setSingleLine(true);
                label.setEllipsize(TextUtils.TruncateAt.END); label.setPadding(0, activity.dp(8), 0, 0);
                tile.addView(label, new LinearLayout.LayoutParams(-1, -2));
            }
            Catalog.Entry entry = activity.entries.get(position);
            int cellWidth = (activity.getResources().getDisplayMetrics().widthPixels - activity.dp(64 + 42 + 6)) / 4;
            int imageWidth = Math.max(activity.dp(64), cellWidth - activity.dp(18));
            ViewGroup.LayoutParams imageLayout = tile.getChildAt(0).getLayoutParams();
            imageLayout.height = activity.style == 3 ? imageWidth : Math.round(imageWidth * 9f / 16f);
            tile.getChildAt(0).setLayoutParams(imageLayout);
            // Cards ship near their on-screen size; decode them whole so the preview stays smooth.
            ((ImageView) tile.getChildAt(0)).setImageBitmap(BitmapFactory.decodeResource(activity.getResources(), entry.resourceId(activity, activity.style)));
            ((TextView) tile.getChildAt(1)).setText(entry.title);
            tile.setContentDescription(entry.title + "，" + Catalog.STYLES[activity.style]);
            return tile;
        }
    }
