package com.zoomtech.myzt

import android.Manifest
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.os.Build
import androidx.core.app.NotificationCompat
import androidx.core.app.NotificationManagerCompat
import androidx.core.content.ContextCompat
import androidx.work.Constraints
import androidx.work.CoroutineWorker
import androidx.work.ExistingPeriodicWorkPolicy
import androidx.work.ExistingWorkPolicy
import androidx.work.NetworkType
import androidx.work.OneTimeWorkRequestBuilder
import androidx.work.PeriodicWorkRequest
import androidx.work.PeriodicWorkRequestBuilder
import androidx.work.WorkManager
import androidx.work.WorkerParameters
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import org.json.JSONObject
import java.net.HttpURLConnection
import java.net.URL
import java.util.concurrent.TimeUnit

/**
 * MY ZT alerts like WhatsApp: about every 15 minutes (Android's shortest background period) the app asks the site
 * what is new for the signed-in employee (GET /api/ess/news?ch=app) and shows each item as a phone notification
 * with sound. Tapping one opens MY ZT on that screen. The server keeps what was already shown, so nothing repeats.
 */
class NewsWorker(ctx: Context, params: WorkerParameters) : CoroutineWorker(ctx, params) {

    override suspend fun doWork(): Result {
        val tok = token(applicationContext)
        if (tok.isEmpty()) return Result.success()
        val items = withContext(Dispatchers.IO) {
            val c = URL(BuildConfig.SITE + "/api/ess/news?ch=app").openConnection() as HttpURLConnection
            try {
                c.connectTimeout = 15000; c.readTimeout = 20000
                c.setRequestProperty("Authorization", "Bearer $tok")
                c.setRequestProperty("Cache-Control", "no-store")
                if (c.responseCode == 401) { setToken(applicationContext, ""); return@withContext null } // signed out or session ended
                if (c.responseCode != 200) return@withContext null
                JSONObject(c.inputStream.bufferedReader().use { it.readText() }).optJSONArray("items")
            } finally { c.disconnect() }
        } ?: return Result.success()
        for (i in 0 until items.length()) {
            val o = items.getJSONObject(i)
            show(applicationContext, o.optString("id"), o.optString("title"), o.optString("body"), o.optString("t", "home"))
        }
        return Result.success()
    }

    companion object {
        private const val PREFS = "myzt"
        const val CHANNEL = "myzt_alerts"
        private const val WORK = "myzt-news"

        fun token(ctx: Context): String = ctx.getSharedPreferences(PREFS, Context.MODE_PRIVATE).getString("token", "") ?: ""

        /** Called by the page when the employee signs in or out. Signed in: check now (takes the snapshot) and every ~15 minutes. */
        fun setToken(ctx: Context, t: String) {
            val p = ctx.getSharedPreferences(PREFS, Context.MODE_PRIVATE)
            if ((p.getString("token", "") ?: "") == t) { if (t.isNotEmpty()) schedule(ctx, false); return }
            p.edit().putString("token", t).apply()
            val wm = WorkManager.getInstance(ctx)
            if (t.isEmpty()) { wm.cancelUniqueWork(WORK); return }
            schedule(ctx, true)
        }

        fun schedule(ctx: Context, now: Boolean) {
            val net = Constraints.Builder().setRequiredNetworkType(NetworkType.CONNECTED).build()
            val wm = WorkManager.getInstance(ctx)
            wm.enqueueUniquePeriodicWork(WORK, ExistingPeriodicWorkPolicy.KEEP,
                PeriodicWorkRequestBuilder<NewsWorker>(PeriodicWorkRequest.MIN_PERIODIC_INTERVAL_MILLIS, TimeUnit.MILLISECONDS).setConstraints(net).build())
            if (now) wm.enqueueUniqueWork("$WORK-now", ExistingWorkPolicy.REPLACE, OneTimeWorkRequestBuilder<NewsWorker>().setConstraints(net).build())
        }

        /** The app was opened: also look now, so news shows without waiting for the next 15-minute slot. */
        fun checkNow(ctx: Context) {
            if (token(ctx).isEmpty()) return
            val net = Constraints.Builder().setRequiredNetworkType(NetworkType.CONNECTED).build()
            WorkManager.getInstance(ctx).enqueueUniqueWork("$WORK-now", ExistingWorkPolicy.KEEP, OneTimeWorkRequestBuilder<NewsWorker>().setConstraints(net).build())
        }

        fun channel(ctx: Context) {
            if (Build.VERSION.SDK_INT < 26) return
            val nm = ctx.getSystemService(NotificationManager::class.java)
            if (nm.getNotificationChannel(CHANNEL) != null) return
            nm.createNotificationChannel(NotificationChannel(CHANNEL, "MY ZT alerts", NotificationManager.IMPORTANCE_HIGH).apply {
                description = "Leave and advance results, salary slips, RCA to write, kaizen results, machine repairs and HR notices"
                enableVibration(true); setShowBadge(true)
            })
        }

        fun allowed(ctx: Context): Boolean =
            NotificationManagerCompat.from(ctx).areNotificationsEnabled() &&
                (Build.VERSION.SDK_INT < 33 || ContextCompat.checkSelfPermission(ctx, Manifest.permission.POST_NOTIFICATIONS) == PackageManager.PERMISSION_GRANTED)

        fun show(ctx: Context, id: String, title: String, body: String, tab: String) {
            channel(ctx)
            if (!allowed(ctx)) return
            val open = Intent(ctx, MainActivity::class.java).putExtra("t", tab).addFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP or Intent.FLAG_ACTIVITY_CLEAR_TOP)
            val pi = PendingIntent.getActivity(ctx, id.hashCode(), open, PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE)
            val n = NotificationCompat.Builder(ctx, CHANNEL)
                .setSmallIcon(R.drawable.ic_stat_myzt)
                .setColor(0xFF0B6E8A.toInt())
                .setContentTitle(title)
                .setContentText(body)
                .setStyle(NotificationCompat.BigTextStyle().bigText(body))
                .setPriority(NotificationCompat.PRIORITY_HIGH)
                .setDefaults(NotificationCompat.DEFAULT_ALL)
                .setCategory(NotificationCompat.CATEGORY_MESSAGE)
                .setAutoCancel(true)
                .setContentIntent(pi)
                .build()
            try { NotificationManagerCompat.from(ctx).notify(id.hashCode(), n) } catch (_: SecurityException) {}
        }
    }
}
