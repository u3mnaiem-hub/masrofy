package com.masrofy.app

import android.app.AlarmManager
import android.app.Notification
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.Context
import android.content.Intent
import android.os.Build
import android.service.notification.NotificationListenerService
import android.service.notification.StatusBarNotification
import org.json.JSONArray
import org.json.JSONObject
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale
import java.util.regex.Pattern

/**
 * 100% offline NotificationListenerService that ONLY reads notifications
 * from Uber (com.ubercab). All other apps are ignored immediately on line 1
 * and are never saved, inspected, logged, or sent anywhere.
 */
class UberNotificationListenerService : NotificationListenerService() {

    override fun onNotificationPosted(sbn: StatusBarNotification?) {
        // STRICT FILTER: Immediately discard anything not from com.ubercab.
        if (sbn == null || sbn.packageName != UBER_PACKAGE) {
            return
        }

        try {
            val extras = sbn.notification?.extras ?: return
            val title = extras.getCharSequence(Notification.EXTRA_TITLE)?.toString().orEmpty()
            val text = extras.getCharSequence(Notification.EXTRA_TEXT)?.toString().orEmpty()
            val bigText = extras.getCharSequence(Notification.EXTRA_BIG_TEXT)?.toString().orEmpty()
            val subText = extras.getCharSequence(Notification.EXTRA_SUB_TEXT)?.toString().orEmpty()
            val combined = listOf(title, bigText, text, subText)
                .filter { it.isNotBlank() }
                .joinToString(" ")
                .trim()

            if (combined.isBlank()) return

            val postTime = if (sbn.postTime > 0L) sbn.postTime else System.currentTimeMillis()
            val amount = extractUberAmount(combined)

            if (amount != null && amount > 0.0) {
                recordAutoExpense(applicationContext, amount, postTime, combined)
            } else if (isPaymentOrTripEndPrompt(combined)) {
                recordPendingTrip(applicationContext, postTime)
            }
        } catch (_: Exception) {
            // Never crash the notification listener service
        }
    }

    companion object {
        const val UBER_PACKAGE = "com.ubercab"
        const val PREFS_NAME = "masrofy_uber_prefs"
        const val KEY_AUTO_EXPENSES = "auto_expenses_queue"
        const val KEY_PENDING_TRIPS = "pending_trips"
        const val KEY_SEEN_EXPENSES = "seen_expense_records"
        const val KEY_LAST_PENDING_MS = "last_pending_trip_ms"
        const val QUIET_NOTIFICATION_ID = 47219
        const val QUIET_CHANNEL_ID = "masrofy_uber_quiet_reminder"

        private const val EXPENSE_DEDUP_WINDOW_MS = 15L * 60L * 1000L // 15 minutes
        private const val PENDING_DEDUP_WINDOW_MS = 20L * 60L * 1000L // 20 minutes
        private const val REMINDER_DELAY_MS = 15L * 60L * 1000L // 15 minutes after trip

        // Match currency + amount (e.g., "EGP 125.50", "LE 80", "L.E. 95", "ج.م 120")
        private val CURRENCY_FIRST_PATTERN = Pattern.compile(
            "(?:EGP|L\\.?E\\.?|EG\\.?|ج\\.?م\\.?|جنيه|جنية)\\s*([0-9]+(?:[.,][0-9]{1,3})*)",
            Pattern.CASE_INSENSITIVE or Pattern.UNICODE_CASE
        )

        // Match amount + currency (e.g., "125.50 EGP", "80 LE", "120 جنيه", "95.5 ج.م")
        private val AMOUNT_FIRST_PATTERN = Pattern.compile(
            "([0-9]+(?:[.,][0-9]{1,3})*)\\s*(?:EGP|L\\.?E\\.?|EG\\.?|ج\\.?م\\.?|جنيه|جنية)",
            Pattern.CASE_INSENSITIVE or Pattern.UNICODE_CASE
        )

        private val PAYMENT_KEYWORDS = listOf(
            "pay your driver",
            "pay driver",
            "pay cash",
            "cash trip",
            "please pay",
            "trip completed",
            "trip complete",
            "thanks for riding",
            "thank you for riding",
            "rate your driver",
            "rate your trip",
            "how was your ride",
            "how was your trip",
            "ride complete",
            "your receipt",
            "fare",
            "ادفع للسائق",
            "ادفع للكابتن",
            "الدفع للسائق",
            "دفع نقدي",
            "كاش",
            "انتهت الرحلة",
            "انتهت رحلتك",
            "قيم رحلتك",
            "تقييم السائق",
            "تقييم الكابتن",
            "شكراً لاستخدامك",
            "شكرا لاستخدامك",
            "فاتورة الرحلة",
            "أجرة الرحلة"
        )

        private fun normalizeArabicDigits(input: String): String {
            val sb = StringBuilder(input.length)
            for (ch in input) {
                when (ch) {
                    in '٠'..'٩' -> sb.append(('0'.code + (ch.code - '٠'.code)).toChar())
                    in '۰'..'۹' -> sb.append(('0'.code + (ch.code - '۰'.code)).toChar())
                    '٫' -> sb.append('.')
                    '٬' -> sb.append(',')
                    else -> sb.append(ch)
                }
            }
            return sb.toString()
        }

        private fun parseCleanNumber(raw: String): Double? {
            var s = raw.trim()
            if (s.isBlank()) return null
            // Handle thousand separators vs decimals (e.g., "1,250.50" or "1,250" or "125,50")
            if (s.contains(",") && s.contains(".")) {
                s = s.replace(",", "")
            } else if (s.contains(",")) {
                val lastComma = s.lastIndexOf(',')
                val after = s.length - lastComma - 1
                s = if (after == 3) s.replace(",", "") else s.replace(',', '.')
            }
            val value = s.toDoubleOrNull() ?: return null
            if (!value.isFinite() || value <= 0.0 || value > 50000.0) return null
            return Math.round(value * 100.0) / 100.0
        }

        fun extractUberAmount(rawText: String): Double? {
            val normalized = normalizeArabicDigits(rawText)
            val m1 = CURRENCY_FIRST_PATTERN.matcher(normalized)
            if (m1.find()) {
                val num = m1.group(1)?.let { parseCleanNumber(it) }
                if (num != null) return num
            }
            val m2 = AMOUNT_FIRST_PATTERN.matcher(normalized)
            if (m2.find()) {
                val num = m2.group(1)?.let { parseCleanNumber(it) }
                if (num != null) return num
            }
            return null
        }

        fun isPaymentOrTripEndPrompt(rawText: String): Boolean {
            val lower = rawText.lowercase(Locale.ROOT)
            return PAYMENT_KEYWORDS.any { lower.contains(it) }
        }

        private fun formatDate(ts: Long): String {
            return SimpleDateFormat("yyyy-MM-dd", Locale.US).format(Date(ts))
        }

        private fun formatTime(ts: Long): String {
            return SimpleDateFormat("HH:mm", Locale.US).format(Date(ts))
        }

        @Synchronized
        fun recordAutoExpense(context: Context, amount: Double, timestampMs: Long, snippet: String) {
            val prefs = context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
            val seenArr = try {
                JSONArray(prefs.getString(KEY_SEEN_EXPENSES, "[]") ?: "[]")
            } catch (_: Exception) {
                JSONArray()
            }

            // Duplicate check: same amount (within 0.01) within 15 minutes
            val newSeen = JSONArray()
            for (i in 0 until seenArr.length()) {
                val item = seenArr.optJSONObject(i) ?: continue
                val seenAmt = item.optDouble("amount", -1.0)
                val seenTs = item.optLong("ts", 0L)
                if (Math.abs(seenAmt - amount) < 0.01 && Math.abs(timestampMs - seenTs) <= EXPENSE_DEDUP_WINDOW_MS) {
                    return // Duplicate trip notification ignored
                }
                newSeen.put(item)
            }

            val id = "uber_exp_${timestampMs}_${Math.round(amount * 100)}"
            val record = JSONObject().apply {
                put("id", id)
                put("amount", amount)
                put("timestampMs", timestampMs)
                put("dateStr", formatDate(timestampMs))
                put("timeStr", formatTime(timestampMs))
                put("categoryId", "trns")
                put("paymentMethod", "csh")
                put("note", snippet.take(120))
            }

            val queue = try {
                JSONArray(prefs.getString(KEY_AUTO_EXPENSES, "[]") ?: "[]")
            } catch (_: Exception) {
                JSONArray()
            }
            queue.put(record)

            // Keep rolling last 120 seen expense records
            newSeen.put(JSONObject().apply {
                put("amount", amount)
                put("ts", timestampMs)
            })
            val trimmedSeen = JSONArray()
            val startIdx = maxOf(0, newSeen.length() - 120)
            for (i in startIdx until newSeen.length()) {
                trimmedSeen.put(newSeen.get(i))
            }

            prefs.edit()
                .putString(KEY_AUTO_EXPENSES, queue.toString())
                .putString(KEY_SEEN_EXPENSES, trimmedSeen.toString())
                .apply()
        }

        @Synchronized
        fun recordPendingTrip(context: Context, timestampMs: Long) {
            val prefs = context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
            val lastPendingMs = prefs.getLong(KEY_LAST_PENDING_MS, 0L)
            if (lastPendingMs > 0L && Math.abs(timestampMs - lastPendingMs) <= PENDING_DEDUP_WINDOW_MS) {
                return // Duplicate pending trip for the same ride
            }

            val arr = try {
                JSONArray(prefs.getString(KEY_PENDING_TRIPS, "[]") ?: "[]")
            } catch (_: Exception) {
                JSONArray()
            }

            // Extra check against stored pending trips
            for (i in 0 until arr.length()) {
                val item = arr.optJSONObject(i) ?: continue
                val ts = item.optLong("timestampMs", 0L)
                if (Math.abs(timestampMs - ts) <= PENDING_DEDUP_WINDOW_MS) {
                    return
                }
            }

            val trip = JSONObject().apply {
                put("id", "uber_pend_$timestampMs")
                put("timestampMs", timestampMs)
                put("dateStr", formatDate(timestampMs))
                put("timeStr", formatTime(timestampMs))
            }
            arr.put(trip)

            prefs.edit()
                .putString(KEY_PENDING_TRIPS, arr.toString())
                .putLong(KEY_LAST_PENDING_MS, timestampMs)
                .apply()

            // NO popup or sound right now. Only schedule a quiet reminder shortly after the trip.
            scheduleQuietReminder(context)
        }

        fun scheduleQuietReminder(context: Context) {
            try {
                val alarmManager = context.getSystemService(Context.ALARM_SERVICE) as? AlarmManager ?: return
                val intent = Intent(context, UberReminderReceiver::class.java)
                val flags = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
                    PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
                } else {
                    PendingIntent.FLAG_UPDATE_CURRENT
                }
                val pi = PendingIntent.getBroadcast(context, QUIET_NOTIFICATION_ID, intent, flags)
                val triggerAt = System.currentTimeMillis() + REMINDER_DELAY_MS
                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
                    alarmManager.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, triggerAt, pi)
                } else {
                    alarmManager.set(AlarmManager.RTC_WAKEUP, triggerAt, pi)
                }
            } catch (_: Exception) {
            }
        }

        fun cancelQuietNotification(context: Context) {
            try {
                val nm = context.getSystemService(Context.NOTIFICATION_SERVICE) as? NotificationManager
                nm?.cancel(QUIET_NOTIFICATION_ID)
            } catch (_: Exception) {
            }
        }
    }
}
