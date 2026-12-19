package de.spurwerk.scanner

import android.Manifest
import android.app.Activity
import android.content.Intent
import android.content.pm.PackageManager
import android.net.Uri
import android.os.Bundle
import android.provider.MediaStore
import android.view.WindowInsets
import android.webkit.*
import java.io.ByteArrayInputStream

class MainActivity : Activity() {
    private val origin = "https://appassets.androidplatform.net"
    private lateinit var browser: WebView
    private lateinit var classifier: CarClassifier
    private var request: PermissionRequest? = null
    private var picker: ValueCallback<Array<Uri>>? = null

    override fun onCreate(state: Bundle?) {
        super.onCreate(state)
        browser = WebView(this)
        setContentView(browser)
        browser.setOnApplyWindowInsetsListener { view, insets ->
            if (android.os.Build.VERSION.SDK_INT >= 30) {
                val bars = insets.getInsets(WindowInsets.Type.systemBars() or WindowInsets.Type.displayCutout())
                view.setPadding(bars.left,bars.top,bars.right,bars.bottom)
            }
            insets
        }
        browser.settings.apply {
            javaScriptEnabled = true
            domStorageEnabled = true
            allowFileAccess = false
            mediaPlaybackRequiresUserGesture = false
        }
        browser.webViewClient = object : WebViewClient() {
            override fun onPageFinished(view: WebView, url: String) {
                val debug = applicationInfo.flags and android.content.pm.ApplicationInfo.FLAG_DEBUGGABLE != 0
                if (debug && intent.getBooleanExtra("checkModel",false) && url == "$origin/index.html") {
                    intent.removeExtra("checkModel")
                    // Exercise the bridge with a blank canvas. Never read or save a camera frame.
                    view.evaluateJavascript("""
                        (async()=>{
                          lock(true)
                          try {
                            const {ranks,catalog}=await vehicleScan(document.createElement('canvas'))
                            const id=catalog[0].findIndex(x=>x[0]==='BMW 3er' && x[1]===2016)
                            const comparison=vehicleResult([[id,1]],catalog,{})
                            if(ranks.length===100 && catalog[0].length===8949 && comparison.value)
                              document.title='WAINK_MODEL_OK'
                            else document.title='WAINK_MODEL_FAILED'
                          } catch(e) { document.title='WAINK_MODEL_FAILED' }
                          finally { lock(false) }
                        })()
                    """.trimIndent(),null)
                }
            }
            override fun shouldOverrideUrlLoading(view: WebView, r: WebResourceRequest) = true
            override fun shouldInterceptRequest(view: WebView, r: WebResourceRequest): WebResourceResponse {
                val path = r.url.path.orEmpty().removePrefix("/")
                val type = when(path) {
                    "index.html" -> "text/html"
                    "style.css" -> "text/css"
                    "scene.svg","waink.svg" -> "image/svg+xml"
                    "catalog.json" -> "application/json"
                    "app.js","classic.js","vehicles.js","tf.min.js","recognize.js","mobilenet.js" -> "application/javascript"
                    else -> null
                }
                if (type != null && r.url.toString() == "$origin/$path")
                    return WebResourceResponse(type,"UTF-8",assets.open(path))
                return WebResourceResponse("text/plain","UTF-8",404,"Not found",emptyMap(),ByteArrayInputStream(byteArrayOf()))
            }
        }
        browser.webChromeClient = object : WebChromeClient() {
            override fun onReceivedTitle(view: WebView, title: String?) {
                if (title == "WAINK_MODEL_OK" || title == "WAINK_MODEL_FAILED")
                    android.util.Log.i("WainkModel",title)
            }
            override fun onPermissionRequest(r: PermissionRequest) {
                val video = PermissionRequest.RESOURCE_VIDEO_CAPTURE
                if (r.origin.toString().trimEnd('/') != origin || video !in r.resources || request != null) {
                    r.deny()
                } else if (checkSelfPermission(Manifest.permission.CAMERA) == PackageManager.PERMISSION_GRANTED) {
                    r.grant(arrayOf(video))
                } else {
                    request = r
                    requestPermissions(arrayOf(Manifest.permission.CAMERA), 1)
                }
            }
            override fun onPermissionRequestCanceled(r: PermissionRequest) {
                if (r === request) request = null
            }
            override fun onShowFileChooser(view: WebView, callback: ValueCallback<Array<Uri>>,
                                            params: FileChooserParams): Boolean {
                picker?.onReceiveValue(null)
                picker = callback
                val intent = if (android.os.Build.VERSION.SDK_INT >= 33) {
                    Intent(MediaStore.ACTION_PICK_IMAGES).apply { type = "image/*" }
                } else Intent(Intent.ACTION_OPEN_DOCUMENT).apply {
                    type = "image/*"
                    addCategory(Intent.CATEGORY_OPENABLE)
                }
                try { startActivityForResult(intent,2) }
                catch (_: android.content.ActivityNotFoundException) {
                    picker = null
                    callback.onReceiveValue(null)
                }
                return true
            }
        }
        classifier = CarClassifier(assets,browser)
        browser.addJavascriptInterface(classifier,"VehicleModel")
        browser.loadUrl("$origin/index.html")
    }

    override fun onRequestPermissionsResult(code: Int, permissions: Array<out String>, results: IntArray) {
        super.onRequestPermissionsResult(code,permissions,results)
        if (code != 1) return
        val pending = request ?: return
        request = null
        if (results.firstOrNull() == PackageManager.PERMISSION_GRANTED)
            pending.grant(arrayOf(PermissionRequest.RESOURCE_VIDEO_CAPTURE))
        else pending.deny()
    }

    override fun onActivityResult(code: Int, result: Int, data: Intent?) {
        super.onActivityResult(code,result,data)
        if (code != 2) return
        val uri = data?.data?.takeIf { result == RESULT_OK && it.scheme == "content" }
        picker?.onReceiveValue(uri?.let { arrayOf(it) })
        picker = null
    }

    override fun onDestroy() {
        request?.deny()
        picker?.onReceiveValue(null)
        classifier.close()
        browser.destroy()
        super.onDestroy()
    }
}
