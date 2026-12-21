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
import org.json.JSONObject

/** La app es la web de Agenda GO en una ventana propia, más un puente (window.Android) para el escáner. */
class MainActivity : Activity() {
    private lateinit var web: WebView
    private var picker: ValueCallback<Array<Uri>>? = null
    private var scanning = false
    private var away = false // el escaneo dura mientras estás fuera, en el juego; al volver se termina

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
        web.evaluateJavascript("dispatchEvent(new Event('app'))", null) // al volver de Ajustes puede haber cambiado el permiso de pintar sobre el juego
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

    // Con el aviso permitido o sin él, se escanea igual.
    override fun onRequestPermissionsResult(code: Int, permissions: Array<out String>, results: IntArray) = capture()

    override fun onActivityResult(code: Int, result: Int, data: Intent?) {
        if (code == PICK) {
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
            else capture()
        }

        /** Lo que la web enseña antes de escanear: la versión, si Android deja pintar sobre el juego, que esta versión pone marco y marcas, y el móvil (para el diagnóstico). */
        @JavascriptInterface
        fun info(): String = JSONObject().put("version", packageManager.getPackageInfo(packageName, 0).versionName)
            .put("overlay", Settings.canDrawOverlays(this@MainActivity)).put("marks", true).put("android", Build.VERSION.RELEASE)
            .put("device", "${Build.MANUFACTURER} ${Build.MODEL}").toString()

        /** Abre la pantalla de Android donde se permite pintar sobre otras apps; con `app`, o si este móvil no la tiene, la ficha de la app en Ajustes. */
        @JavascriptInterface
        fun askOverlay(app: Boolean) = runOnUiThread {
            val me = Uri.parse("package:$packageName")
            val details = Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, me)
            try {
                startActivity(if (app) details else Intent(Settings.ACTION_MANAGE_OVERLAY_PERMISSION, me))
            } catch (e: ActivityNotFoundException) {
                if (!app) startActivity(details)
            }
        }

        /** Los Pokémon ya guardados (uno por línea, «PC|PS|nombre|variocolor»), para reconocerlos sobre el juego. */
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
    }
}
