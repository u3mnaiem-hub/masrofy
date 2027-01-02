package com.masrofy.app

import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.net.Uri
import android.os.Build
import androidx.core.app.NotificationCompat
import org.json.JSONArray

/**
 * Posts a single quiet, non-intrusive reminder notification shortly after a pending Uber trip
 * is saved. Tapping it opens Masrofy directly to the "رحلات أوبر المستنية" amount input screen.
 */
class UberReminderReceiver : BroadcastReceiver() {
    override fun onReceive(context: Context, intent: Intent?) {
        try {
            val prefs = context.getSharedPreferences(
                UberNotificationListenerService.PREFS_NAME,
                Context.MODE_PRIVATE
            )
            val pending = try {
                JSONArray(prefs.getString(UberNotificationListenerService.KEY_PENDING_TRIPS, "[]") ?: "[]")
            } catch (_: Exception) {
                JSONArray()
            }
            if (pending.length() == 0) return

            val nm = context.getSystemService(Context.NOTIFICATION_SERVICE) as? NotificationManager ?: return
            val channelId = UberNotificationListenerService.QUIET_CHANNEL_ID

            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                val channel = NotificationChannel(
                    channelId,
                    "تذكير رحلات أوبر المستنية",
                    NotificationManager.IMPORTANCE_LOW
                ).apply {
                    description = "إشعار هادي بدون صوت لتذكيرك بإدخال مبلغ رحلة أوبر المستنية"
                    setSound(null, null)
                    enableVibration(false)
                    enableLights(false)
                }
                nm.createNotificationChannel(channel)
            }

            val launchIntent = Intent(Intent.ACTION_VIEW, Uri.parse("masrofy://uber-pending")).apply {
                setPackage(context.packageName)
                flags = Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_SINGLE_TOP or Intent.FLAG_ACTIVITY_CLEAR_TOP
            }
            val piFlags = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
                PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
            } else {
                PendingIntent.FLAG_UPDATE_CURRENT
            }
            val contentIntent = PendingIntent.getActivity(
                context,
                UberNotificationListenerService.QUIET_NOTIFICATION_ID,
                launchIntent,
                piFlags
            )

            val notification = NotificationCompat.Builder(context, channelId)
                .setSmallIcon(R.drawable.notification_icon)
                .setContentTitle("مصروفي • رحلة أوبر")
                .setContentText("عندك رحلة أوبر مستنية، حط المبلغ")
                .setPriority(NotificationCompat.PRIORITY_LOW)
                .setSilent(true)
                .setAutoCancel(true)
                .setContentIntent(contentIntent)
                .build()

            nm.notify(UberNotificationListenerService.QUIET_NOTIFICATION_ID, notification)
        } catch (_: Exception) {
        }
    }
}
