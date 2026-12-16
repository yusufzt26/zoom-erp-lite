package com.zoomtech.myzt

import android.annotation.SuppressLint
import android.content.ActivityNotFoundException
import android.content.Intent
import android.graphics.Bitmap
import android.net.Uri
import android.os.Bundle
import android.provider.MediaStore
import android.view.View
import android.webkit.CookieManager
import android.webkit.ValueCallback
import android.webkit.WebChromeClient
import android.webkit.WebResourceError
import android.webkit.WebResourceRequest
import android.webkit.WebView
import android.webkit.WebViewClient
import android.widget.Button
import android.widget.LinearLayout
import android.widget.TextView
import android.view.Gravity
import androidx.activity.ComponentActivity
import androidx.activity.OnBackPressedCallback
import androidx.activity.result.contract.ActivityResultContracts
import androidx.core.content.FileProvider
import java.io.File

/**
 * MY ZT My Work: a full-screen window on the live employee site (/my), so every Netlify deploy
 * updates the screens without a new app file. The only native parts are the step counter bridge
 * (Health Connect, see StepsBridge), photo picking with the camera, and printing the salary slip.
 */
class MainActivity : ComponentActivity() {

    private lateinit var web: WebView
    private lateinit var offline: View
    private lateinit var steps: StepsBridge
    private val siteHost = Uri.parse(BuildConfig.SITE).host

    private var fileCb: ValueCallback<Array<Uri>>? = null
    private var photoUri: Uri? = null

    private val pickFile = registerForActivityResult(ActivityResultContracts.StartActivityForResult()) { r ->
        val cb = fileCb ?: return@registerForActivityResult
        fileCb = null
        var out: Array<Uri>? = null
        if (r.resultCode == RESULT_OK) {
            val data = r.data
            out = when {
                data?.clipData != null -> Array(data.clipData!!.itemCount) { data.clipData!!.getItemAt(it).uri }
                data?.data != null -> arrayOf(data.data!!)
                photoUri != null -> arrayOf(photoUri!!) // taken with the camera
                else -> null
            }
        }
        photoUri = null
        cb.onReceiveValue(out)
    }

    @SuppressLint("SetJavaScriptEnabled")
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        web = WebView(this)
        offline = offlineView()
        val root = android.widget.FrameLayout(this)
        root.addView(web)
        root.addView(offline)
        setContentView(root)

        steps = StepsBridge(this, web) { siteHost == Uri.parse(web.url ?: "").host }

        with(web.settings) {
            javaScriptEnabled = true
            domStorageEnabled = true          // keeps the employee signed in (token in localStorage)
            databaseEnabled = true
            allowFileAccess = false
            mediaPlaybackRequiresUserGesture = true
            userAgentString = "$userAgentString MYZTApp/${BuildConfig.VERSION_NAME}"
        }
        CookieManager.getInstance().setAcceptCookie(true)
        web.addJavascriptInterface(steps, "ZTApp")

        web.webViewClient = object : WebViewClient() {
            override fun shouldOverrideUrlLoading(view: WebView, req: WebResourceRequest): Boolean {
                val u = req.url
                if ((u.scheme == "https" || u.scheme == "http") && u.host == siteHost) return false
                // WhatsApp, phone numbers, maps and any other site open in their own app
                try { startActivity(Intent(Intent.ACTION_VIEW, u)) } catch (_: ActivityNotFoundException) {}
                return true
            }
            override fun onPageStarted(view: WebView, url: String?, favicon: Bitmap?) { offline.visibility = View.GONE }
            override fun onReceivedError(view: WebView, req: WebResourceRequest, err: WebResourceError) {
                if (req.isForMainFrame) offline.visibility = View.VISIBLE
            }
        }
        web.webChromeClient = object : WebChromeClient() {
            override fun onShowFileChooser(view: WebView, cb: ValueCallback<Array<Uri>>, params: FileChooserParams): Boolean {
                fileCb?.onReceiveValue(null)
                fileCb = cb
                return openChooser(params)
            }
        }

        onBackPressedDispatcher.addCallback(this, object : OnBackPressedCallback(true) {
            override fun handleOnBackPressed() {
                // the page closes its own pop-ups (salary slip, forms) first; then the app goes back or closes
                web.evaluateJavascript("(function(){var o=document.querySelectorAll('.ov');if(o.length){o[o.length-1].remove();return 1}return 0})()") { r ->
                    if (r == "1") return@evaluateJavascript
                    if (web.canGoBack()) web.goBack() else finish()
                }
            }
        })

        NewsWorker.channel(this)
        val tab = tabOf(intent)
        if (savedInstanceState != null && tab == null) web.restoreState(savedInstanceState)
        else web.loadUrl(BuildConfig.SITE + "/my" + (if (tab != null) "#t=$tab" else ""))
    }

    /** MY ZT tab an alert asks to open (home, pay, apply, kz, mnt, att, news, more), or null. */
    private fun tabOf(i: Intent?): String? = i?.getStringExtra("t")?.takeIf { it.matches(Regex("home|pay|pout|apply|kz|mnt|att|news|more")) }

    // an alert tapped while the app is already open: switch to its screen
    override fun onNewIntent(intent: Intent) {
        super.onNewIntent(intent)
        val t = tabOf(intent) ?: return
        web.evaluateJavascript("window.dispatchEvent(new CustomEvent('ztapp-tab',{detail:'$t'}))", null)
    }

    override fun onSaveInstanceState(outState: Bundle) {
        super.onSaveInstanceState(outState)
        web.saveState(outState)
    }

    override fun onResume() {
        super.onResume()
        // the page listens for this and refreshes today's steps
        web.evaluateJavascript("window.dispatchEvent(new Event('ztapp-resume'))", null)
        NewsWorker.checkNow(this)
    }

    private fun openChooser(params: WebChromeClient.FileChooserParams): Boolean {
        val images = params.acceptTypes.any { it.startsWith("image") }
        val pick = params.createIntent().apply { addCategory(Intent.CATEGORY_OPENABLE) }
        val extras = mutableListOf<Intent>()
        if (images) {
            try {
                val dir = File(cacheDir, "photos").apply { mkdirs() }
                dir.listFiles()?.forEach { if (System.currentTimeMillis() - it.lastModified() > 86_400_000) it.delete() }
                val f = File.createTempFile("photo_", ".jpg", dir)
                photoUri = FileProvider.getUriForFile(this, "$packageName.files", f)
                extras += Intent(MediaStore.ACTION_IMAGE_CAPTURE).putExtra(MediaStore.EXTRA_OUTPUT, photoUri)
                    .addFlags(Intent.FLAG_GRANT_WRITE_URI_PERMISSION or Intent.FLAG_GRANT_READ_URI_PERMISSION)
            } catch (_: Exception) { photoUri = null }
        }
        // the kaizen form asks for the camera directly ("capture"), so open it straight away when it exists
        val camFirst = images && params.isCaptureEnabled && extras.isNotEmpty() && extras[0].resolveActivity(packageManager) != null
        val intent = if (camFirst) extras[0] else Intent.createChooser(pick, "Choose a photo").apply {
            if (extras.isNotEmpty()) putExtra(Intent.EXTRA_INITIAL_INTENTS, extras.toTypedArray())
        }
        return try { pickFile.launch(intent); true } catch (_: ActivityNotFoundException) {
            fileCb = null; photoUri = null; false
        }
    }

    private fun offlineView(): View {
        val d = resources.displayMetrics.density
        return LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            gravity = Gravity.CENTER
            setBackgroundColor(0xFFFFFFFF.toInt())
            setPadding((24 * d).toInt(), 0, (24 * d).toInt(), 0)
            visibility = View.GONE
            isClickable = true
            addView(TextView(context).apply {
                text = "No internet\n\nMY ZT needs the internet. Check mobile data or Wi-Fi and try again."
                textSize = 17f
                gravity = Gravity.CENTER
                setTextColor(0xFF1D3346.toInt())
            })
            addView(Button(context).apply {
                text = "Try again"
                setOnClickListener { web.reload() }
            }, LinearLayout.LayoutParams(LinearLayout.LayoutParams.WRAP_CONTENT, LinearLayout.LayoutParams.WRAP_CONTENT).apply {
                topMargin = (20 * d).toInt()
            })
        }
    }
}
