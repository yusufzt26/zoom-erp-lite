package com.zoomtech.myzt

import android.Manifest
import android.content.ActivityNotFoundException
import android.content.Context
import android.content.Intent
import android.net.Uri
import android.os.Build
import android.print.PrintAttributes
import android.print.PrintManager
import android.webkit.JavascriptInterface
import android.webkit.WebView
import android.webkit.WebViewClient
import android.provider.Settings
import androidx.activity.ComponentActivity
import androidx.activity.result.contract.ActivityResultContracts
import androidx.health.connect.client.HealthConnectClient
import androidx.health.connect.client.PermissionController
import androidx.health.connect.client.permission.HealthPermission
import androidx.health.connect.client.records.StepsRecord
import androidx.health.connect.client.request.AggregateGroupByPeriodRequest
import androidx.health.connect.client.time.TimeRangeFilter
import androidx.lifecycle.lifecycleScope
import kotlinx.coroutines.CompletableDeferred
import kotlinx.coroutines.launch
import org.json.JSONObject
import java.time.LocalDate
import java.time.Period

/**
 * Bridge the MY ZT page calls as window.ZTApp. Every call that needs Android to answer takes a
 * callback id; the answer comes back as window.ZTAppCb(id, json).
 *
 * Steps states: "ok" (allowed), "ask" (not allowed yet), "install" (Health Connect app must be
 * installed or updated from the Play Store), "none" (this phone cannot use Health Connect).
 */
class StepsBridge(
    private val act: ComponentActivity,
    private val web: WebView,
    private val onOurSite: () -> Boolean,
) {
    private val perms = setOf(HealthPermission.getReadPermission(StepsRecord::class))
    private var askDone: CompletableDeferred<Set<String>>? = null

    private val askLauncher = act.registerForActivityResult(PermissionController.createRequestPermissionResultContract()) { granted ->
        askDone?.complete(granted); askDone = null
    }

    private var notifyDone: CompletableDeferred<Boolean>? = null
    private val notifyLauncher = act.registerForActivityResult(ActivityResultContracts.RequestPermission()) { ok ->
        notifyDone?.complete(ok); notifyDone = null
    }

    private fun sdk() = HealthConnectClient.getSdkStatus(act)

    private suspend fun state(): String = when (sdk()) {
        HealthConnectClient.SDK_AVAILABLE -> {
            val granted = HealthConnectClient.getOrCreate(act).permissionController.getGrantedPermissions()
            if (granted.containsAll(perms)) "ok" else "ask"
        }
        HealthConnectClient.SDK_UNAVAILABLE_PROVIDER_UPDATE_REQUIRED -> "install"
        else -> "none"
    }

    private fun reply(id: String, o: JSONObject) {
        val js = "window.ZTAppCb&&window.ZTAppCb(" + JSONObject.quote(id) + "," + JSONObject.quote(o.toString()) + ")"
        web.post { web.evaluateJavascript(js, null) }
    }

    private fun run(id: String, work: suspend () -> JSONObject) {
        act.runOnUiThread {
            if (!onOurSite()) return@runOnUiThread
            act.lifecycleScope.launch {
                val o = try { work() } catch (e: Exception) { JSONObject().put("state", "error").put("error", e.message ?: "Could not read steps") }
                reply(id, o)
            }
        }
    }

    @JavascriptInterface fun version(): String = BuildConfig.VERSION_NAME

    // ---------- MY ZT alerts (NewsWorker) ----------
    /** The page passes its sign-in token (empty on sign-out), so the background check can ask for news. */
    @JavascriptInterface fun setToken(t: String) {
        act.runOnUiThread { if (onOurSite()) NewsWorker.setToken(act, t.take(200)) }
    }

    private fun notifyStateNow(): String {
        if (NewsWorker.allowed(act)) return "on"
        val prefs = act.getSharedPreferences("myzt", android.content.Context.MODE_PRIVATE)
        if (Build.VERSION.SDK_INT >= 33 && !prefs.getBoolean("askedNotify", false)) return "off"
        if (Build.VERSION.SDK_INT >= 33 && act.shouldShowRequestPermissionRationale(Manifest.permission.POST_NOTIFICATIONS)) return "off"
        return "blocked"
    }

    /** "on", "off" (can be asked) or "blocked" (only the phone's Settings can turn them on). */
    @JavascriptInterface fun notifyState(): String = notifyStateNow()

    @JavascriptInterface fun askNotify(id: String) = run(id) {
        NewsWorker.channel(act)
        if (Build.VERSION.SDK_INT >= 33 && notifyStateNow() == "off") {
            act.getSharedPreferences("myzt", android.content.Context.MODE_PRIVATE).edit().putBoolean("askedNotify", true).apply()
            val d = CompletableDeferred<Boolean>(); notifyDone = d
            notifyLauncher.launch(Manifest.permission.POST_NOTIFICATIONS)
            d.await()
        }
        if (notifyStateNow() == "on") NewsWorker.checkNow(act)
        JSONObject().put("state", notifyStateNow())
    }

    @JavascriptInterface fun openNotifySettings() {
        act.runOnUiThread {
            if (!onOurSite()) return@runOnUiThread
            try { act.startActivity(Intent(Settings.ACTION_APP_NOTIFICATION_SETTINGS).putExtra(Settings.EXTRA_APP_PACKAGE, act.packageName)) }
            catch (_: Exception) { try { act.startActivity(Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, Uri.parse("package:" + act.packageName))) } catch (_: Exception) {} }
        }
    }

    @JavascriptInterface fun stepsState(id: String) = run(id) { JSONObject().put("state", state()) }

    /** Opens the Health Connect "Allow MY ZT to read steps" screen. */
    @JavascriptInterface fun askSteps(id: String) = run(id) {
        val s = state()
        if (s != "ask") return@run JSONObject().put("state", s)
        val d = CompletableDeferred<Set<String>>()
        askDone = d
        askLauncher.launch(perms)
        val granted = d.await()
        JSONObject().put("state", if (granted.containsAll(perms)) "ok" else "ask").put("asked", true)
    }

    /** Steps per day for the last [days] days (today included), on the phone's own calendar days. */
    @JavascriptInterface fun readSteps(id: String, days: Int) = run(id) {
        val s = state()
        val o = JSONObject().put("state", s)
        if (s != "ok") return@run o
        val n = days.coerceIn(1, 7)
        val today = LocalDate.now()
        val from = today.minusDays((n - 1).toLong()).atStartOfDay()
        val rows = HealthConnectClient.getOrCreate(act).aggregateGroupByPeriod(
            AggregateGroupByPeriodRequest(
                metrics = setOf(StepsRecord.COUNT_TOTAL),
                timeRangeFilter = TimeRangeFilter.between(from, today.plusDays(1).atStartOfDay()),
                timeRangeSlicer = Period.ofDays(1),
            )
        )
        val out = JSONObject()
        for (r in rows) {
            val c = r.result[StepsRecord.COUNT_TOTAL] ?: continue
            out.put(r.startTime.toLocalDate().toString(), c)
        }
        o.put("days", out)
    }

    /** Health Connect itself: the Play Store page when it must be installed, else its settings. */
    @JavascriptInterface fun openHealthConnect() {
        act.runOnUiThread {
            if (!onOurSite()) return@runOnUiThread
            val pkg = "com.google.android.apps.healthdata"
            val i = if (sdk() == HealthConnectClient.SDK_UNAVAILABLE_PROVIDER_UPDATE_REQUIRED)
                Intent(Intent.ACTION_VIEW, Uri.parse("market://details?id=$pkg&url=healthconnect%3A%2F%2Fonboarding")).setPackage("com.android.vending")
            else if (Build.VERSION.SDK_INT >= 34) Intent("android.health.connect.action.MANAGE_HEALTH_PERMISSIONS").putExtra(Intent.EXTRA_PACKAGE_NAME, act.packageName)
            else Intent(HealthConnectClient.ACTION_HEALTH_CONNECT_SETTINGS)
            try { act.startActivity(i) } catch (_: ActivityNotFoundException) {
                try { act.startActivity(Intent(Intent.ACTION_VIEW, Uri.parse("https://play.google.com/store/apps/details?id=$pkg"))) } catch (_: Exception) {}
            }
        }
    }

    /** Salary slip: Android's print screen, which also offers "Save as PDF". */
    @JavascriptInterface fun printHtml(html: String, title: String) {
        act.runOnUiThread {
            if (!onOurSite()) return@runOnUiThread
            val pw = WebView(act)
            pw.webViewClient = object : WebViewClient() {
                override fun onPageFinished(view: WebView, url: String?) {
                    val pm = act.getSystemService(Context.PRINT_SERVICE) as PrintManager
                    val name = title.ifBlank { "MY ZT" }.replace(Regex("[^A-Za-z0-9 _-]"), "")
                    pm.print(name, view.createPrintDocumentAdapter(name), PrintAttributes.Builder().setMediaSize(PrintAttributes.MediaSize.ISO_A4).build())
                }
            }
            pw.loadDataWithBaseURL(BuildConfig.SITE + "/", html, "text/html", "utf-8", null)
            printing = pw // keep it alive while the print screen is open
        }
    }

    private var printing: WebView? = null
}
