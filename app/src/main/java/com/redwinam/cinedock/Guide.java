package com.redwinam.cinedock;

import android.app.AlertDialog;
import android.content.Intent;
import android.widget.Toast;

final class Guide {
    static void show(MainActivity activity) {
        String message = "首次使用、换电视或重置后：先关闭着色\n"
            + "① Projectivy 设置 → 外观 → 卡片 → 自定义图标着色（Custom icon tint）：在色板选择“×”取消着色，再确定。\n"
            + "② 同页 → 聚焦卡片（Focused card）→ 颜色覆盖模式：选择“无／不覆盖（None）”。\n"
            + "本套图标已含完整背景。额外着色会把标志、文字和背景涂成同一种颜色，看起来像空白；关闭后可恢复原色，已在索尼电视确认。\n\n"
            + "单独换图标\n在 Projectivy Premium 中长按应用或 HDMI 卡片 → 更改图标 → 图标包 → 映匣。PS5、Switch、Xbox、Steam 分别在对应 HDMI 卡片上选择。\n\n"
            + "样式与背景\n内置列表直接列出 152 张图片；a / b / c / d 分别是横向带字、上下带字、横版纯图标、方版纯图标，前三种适合横向卡片，方版适合方形卡片。带字的两种另有装饰背景：e / f 加一层淡淡的光晕，g / h 再加放大的品牌印记。\n\n"
            + "批量应用与更新\n外观 → 卡片 → 图标包中选择映匣，默认使用横向带字。更新后重启 Projectivy；若仍显示旧图，重新选择对应图标。";
        new AlertDialog.Builder(activity).setTitle("让电视用上这套图标").setMessage(message)
            .setPositiveButton("关闭", null).setNeutralButton("打开 Projectivy", (d, which) -> {
                Intent launch = activity.getPackageManager().getLaunchIntentForPackage("com.spocky.projengmenu");
                if (launch == null) Toast.makeText(activity, "请先安装 Projectivy Launcher", Toast.LENGTH_LONG).show();
                else {
                    try { activity.startActivity(launch); }
                    catch (android.content.ActivityNotFoundException error) {
                        Toast.makeText(activity, "请先安装 Projectivy Launcher", Toast.LENGTH_LONG).show();
                    }
                }
            }).show();
    }
}
