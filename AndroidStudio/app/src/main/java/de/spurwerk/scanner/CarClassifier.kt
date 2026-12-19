package de.spurwerk.scanner

import ai.onnxruntime.OnnxTensor
import ai.onnxruntime.OrtEnvironment
import ai.onnxruntime.OrtSession
import android.content.res.AssetManager
import android.graphics.BitmapFactory
import android.util.Base64
import android.webkit.JavascriptInterface
import android.webkit.WebView
import org.json.JSONArray
import java.nio.FloatBuffer
import java.util.concurrent.Executors
import kotlin.math.exp

/** Only accepts a small, locally resized crop. No camera data is written to disk. */
class CarClassifier(private val assets: AssetManager, private val view: WebView) {
    private val worker = Executors.newSingleThreadExecutor()
    private var model: OrtSession? = null
    @Volatile private var closed = false

    @JavascriptInterface
    fun analyze(jpeg: String) {
        if (closed || jpeg.length > 700000) return
        worker.execute {
            val result = try { predict(jpeg).toString() } catch (e: Exception) {
                android.util.Log.w("WainkModel","Local inference unavailable",e)
                "null"
            }
            view.post { if (!closed) view.evaluateJavascript("window.carResponse($result)",null) }
        }
    }

    private fun predict(jpeg: String): JSONArray {
        val bytes = Base64.decode(jpeg,Base64.DEFAULT)
        val image = BitmapFactory.decodeByteArray(bytes,0,bytes.size) ?: error("Invalid crop")
        val n = 380 * 380
        val rgb = IntArray(n)
        require(image.width == 380 && image.height == 380)
        image.getPixels(rgb,0,380,0,0,380,380)
        image.recycle()
        val input = FloatArray(3*n)
        rgb.forEachIndexed { i,c ->
            input[i] = (((c shr 16) and 255)/255f - .485f)/.229f
            input[n+i] = (((c shr 8) and 255)/255f - .456f)/.224f
            input[2*n+i] = ((c and 255)/255f - .406f)/.225f
        }
        val env = OrtEnvironment.getEnvironment()
        val session = model ?: OrtSession.SessionOptions().use { options ->
            options.setIntraOpNumThreads(2)
            options.setInterOpNumThreads(1)
            assets.open("cars.onnx").use { env.createSession(it.readBytes(),options) }
        }.also { model = it }
        return OnnxTensor.createTensor(env,FloatBuffer.wrap(input),longArrayOf(1,3,380,380)).use { tensor ->
            session.run(mapOf("image" to tensor)).use { output ->
                val logits = ((output[0].value as Array<*>)[0] as FloatArray)
                require(logits.size == 8949)
                val peak = logits.max()
                val weights = logits.map { exp((it - peak).toDouble()) }
                val sum = weights.sum()
                val ranks = JSONArray()
                weights.indices.sortedByDescending { weights[it] }.take(100).forEach {
                    ranks.put(JSONArray().put(it).put(weights[it]/sum))
                }
                ranks
            }
        }
    }

    fun close() {
        closed = true
        worker.execute { model?.close() }
        worker.shutdown()
    }
}
