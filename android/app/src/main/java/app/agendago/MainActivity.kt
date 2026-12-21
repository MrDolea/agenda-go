package app.agendago

import android.Manifest
import android.app.Activity
import android.content.ActivityNotFoundException
import android.content.Intent
import android.content.pm.PackageManager
import android.media.projection.MediaProjectionManager
import android.net.Uri
import android.os.Build
import android.os.Bundle
import android.provider.Settings
import android.webkit.JavascriptInterface
import android.webkit.RenderProcessGoneDetail
import android.webkit.ValueCallback
import android.webkit.WebChromeClient
import android.webkit.WebResourceRequest
import android.webkit.WebView
import android.webkit.WebViewClient
import android.widget.Toast

/** La app es la web de Agenda GO en una ventana propia, más un puente (window.Android) para el escáner. */
class MainActivity : Activity() {
    private lateinit var web: WebView
    private var picker: ValueCallback<Array<Uri>>? = null
    private var scanning = false
    private var away = false // el escaneo dura mientras estás fuera, en el juego; al volver se termina
    private var asked = false // el permiso del círculo se pide una vez por sesión; si no se da, se escanea sin él

    override fun onCreate(saved: Bundle?) {
        super.onCreate(saved)
        load()
    }

    private fun load() {
        web = WebView(this)
        setContentView(web)
        web.setBackgroundColor(0xFF0E0E10.toInt())
        web.settings.javaScriptEnabled = true
        web.settings.domStorageEnabled = true
        web.addJavascriptInterface(Bridge(), "Android")
        web.webViewClient = object : WebViewClient() {
            // El puente solo debe verlo nuestra web: cualquier otro enlace se abre en el navegador.
            override fun shouldOverrideUrlLoading(view: WebView, request: WebResourceRequest): Boolean {
                if (request.url.toString().startsWith(HOME)) return false
                try {
                    startActivity(Intent(Intent.ACTION_VIEW, request.url))
                } catch (e: ActivityNotFoundException) {
                    // sin navegador no hay dónde abrirlo
                }
                return true
            }

            // Android puede cerrar el motor de la web para dar memoria al juego. Sin esto cerraría la app entera, y con ella lo escaneado.
            override fun onRenderProcessGone(view: WebView, detail: RenderProcessGoneDetail): Boolean {
                load() // la ventana pasa a una web nueva, que al arrancar recoge lo escaneado
                view.destroy()
                return true
            }
        }
        web.webChromeClient = object : WebChromeClient() {
            // Elegir el archivo de Poke Genie desde la web.
            override fun onShowFileChooser(view: WebView, callback: ValueCallback<Array<Uri>>, params: WebChromeClient.FileChooserParams): Boolean {
                picker?.onReceiveValue(null)
                picker = callback
                return try {
                    startActivityForResult(params.createIntent(), PICK)
                    true
                } catch (e: ActivityNotFoundException) {
                    picker = null
                    false
                }
            }
        }
        web.loadUrl(HOME)
    }

    override fun onStop() {
        super.onStop()
        if (scanning) away = true
    }

    override fun onResume() {
        super.onResume()
        if (!away) return
        away = false
        scanning = false
        stopService(Intent(this, ScanService::class.java))
        web.evaluateJavascript("dispatchEvent(new Event('scans'))", null)
    }

    @Deprecated("Deprecated in Java")
    override fun onBackPressed() {
        if (web.canGoBack()) web.goBack() else super.onBackPressed()
    }

    private fun capture() = startActivityForResult(getSystemService(MediaProjectionManager::class.java).createScreenCaptureIntent(), CAPTURE)

    /** Antes de capturar: el permiso para pintar el círculo sobre el juego, que se da en una pantalla de Android. */
    private fun overlay() {
        if (asked || Settings.canDrawOverlays(this)) return capture()
        asked = true
        try {
            startActivityForResult(Intent(Settings.ACTION_MANAGE_OVERLAY_PERMISSION, Uri.parse("package:$packageName")), OVERLAY)
        } catch (e: ActivityNotFoundException) {
            capture() // este móvil no tiene esa pantalla: se escanea sin círculo
        }
    }

    // Con el aviso permitido o sin él, se escanea igual.
    override fun onRequestPermissionsResult(code: Int, permissions: Array<out String>, results: IntArray) = overlay()

    override fun onActivityResult(code: Int, result: Int, data: Intent?) {
        if (code == OVERLAY) capture()
        else if (code == PICK) {
            picker?.onReceiveValue(WebChromeClient.FileChooserParams.parseResult(result, data))
            picker = null
        } else if (code == CAPTURE && result == RESULT_OK && data != null) {
            scanning = true
            startForegroundService(Intent(this, ScanService::class.java).putExtra("code", result).putExtra("data", data))
            val game = packageManager.getLaunchIntentForPackage("com.nianticlabs.pokemongo")
            if (game != null) startActivity(game) else Toast.makeText(this, "Abre Pokémon GO", Toast.LENGTH_LONG).show()
        }
    }

    inner class Bridge {
        @JavascriptInterface
        fun startScan() = runOnUiThread {
            if (Build.VERSION.SDK_INT >= 33 && checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED)
                requestPermissions(arrayOf(Manifest.permission.POST_NOTIFICATIONS), 0)
            else overlay()
        }

        /** Los Pokémon ya guardados (uno por línea, «PC|PS|nombre»), para que el círculo los reconozca sobre el juego. */
        @JavascriptInterface
        fun setKnown(text: String) = Scans.setKnown(text)

        @JavascriptInterface
        fun takeScans(): String = Scans.take().put("version", packageManager.getPackageInfo(packageName, 0).versionName).toString()

        @JavascriptInterface
        fun share(text: String) = runOnUiThread {
            startActivity(Intent.createChooser(Intent(Intent.ACTION_SEND).setType("text/plain").putExtra(Intent.EXTRA_TEXT, text), null))
        }
    }

    companion object {
        const val HOME = "https://mrdolea.github.io/agenda-go/"
        private const val PICK = 1
        private const val CAPTURE = 2
        private const val OVERLAY = 3
    }
}
