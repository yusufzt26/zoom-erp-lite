package com.zoomtech.myzt

import android.app.Activity
import android.os.Bundle
import android.widget.ScrollView
import android.widget.TextView

/** Shown by Health Connect when the employee asks why MY ZT wants their steps. */
class PrivacyActivity : Activity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        val d = resources.displayMetrics.density
        val t = TextView(this).apply {
            text = getString(R.string.privacy_text)
            textSize = 16f
            setTextColor(0xFF1D3346.toInt())
            setLineSpacing(0f, 1.25f)
            setPadding((24 * d).toInt(), (24 * d).toInt(), (24 * d).toInt(), (24 * d).toInt())
        }
        setContentView(ScrollView(this).apply { addView(t) })
        title = getString(R.string.privacy_title)
    }
}
