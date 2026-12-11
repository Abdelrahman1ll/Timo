package expo.modules.timowellbeing

import android.content.Context
import android.media.AudioAttributes
import android.media.AudioFormat
import android.media.AudioTrack
import android.os.SystemClock
import android.util.Log
import com.k2fsa.sherpa.onnx.OfflineTts
import com.k2fsa.sherpa.onnx.OfflineTtsConfig
import com.k2fsa.sherpa.onnx.OfflineTtsModelConfig
import com.k2fsa.sherpa.onnx.OfflineTtsVitsModelConfig
import java.io.File
import java.util.concurrent.Executors

/**
 * The Arabic voice that ships inside the app (see scripts/fetch-voice.js), for the many
 * phones that have none. It runs on the phone: no connection, and no text leaves it.
 */
object BuiltInVoice {
  private const val TAG = "TimoWellbeing"
  private const val ASSETS = "timo-voice"
  private const val MODEL = "ar_JO-kareem-medium.onnx"
  /** Change when the voice does, so phones unpack the new one. */
  private const val FOLDER = "timo-voice-1"

  /** One thread, so two sentences never talk over each other. */
  private val worker = Executors.newSingleThreadExecutor()
  private var engine: OfflineTts? = null

  /** Unpacks the voice ahead of time, so the first reminder is not kept waiting. */
  fun prepare(context: Context) {
    val app = context.applicationContext
    worker.execute {
      runCatching { unpack(app) }.onFailure { Log.w(TAG, "The built-in voice could not be unpacked", it) }
    }
  }

  /** Says [text] no sooner than [delayMs] from now. [done] gets false if nothing could be said. */
  fun say(context: Context, text: String, attributes: AudioAttributes, delayMs: Long, started: () -> Unit, done: (Boolean) -> Unit) {
    val app = context.applicationContext
    val due = SystemClock.elapsedRealtime() + delayMs
    worker.execute {
      val result = runCatching {
        val audio = load(app).generate(text, 0, 1.0f)
        check(audio.samples.isNotEmpty()) { "No sound was produced" }
        val wait = due - SystemClock.elapsedRealtime()
        if (wait > 0) Thread.sleep(wait)
        play(audio.samples, audio.sampleRate, attributes, started)
      }
      result.onSuccess { Log.i(TAG, "Read aloud with the built-in voice") }
      result.onFailure { Log.w(TAG, "The built-in voice failed", it) }
      done(result.isSuccess)
    }
  }

  private fun load(context: Context): OfflineTts {
    engine?.let { return it }
    val folder = unpack(context)
    val vits = OfflineTtsVitsModelConfig().apply {
      model = File(folder, MODEL).path
      tokens = File(folder, "tokens.txt").path
      dataDir = File(folder, "espeak-ng-data").path
    }
    val config = OfflineTtsConfig().apply {
      model = OfflineTtsModelConfig().also {
        it.vits = vits
        it.numThreads = 4
      }
    }
    return OfflineTts(null, config).also { engine = it }
  }

  /** The engine reads real files, so the voice is copied out of the app once. */
  private fun unpack(context: Context): File {
    val folder = File(context.filesDir, FOLDER)
    val complete = File(folder, ".complete")
    if (complete.exists()) return folder
    folder.deleteRecursively()
    copy(context, ASSETS, folder)
    complete.createNewFile()
    return folder
  }

  private fun copy(context: Context, asset: String, target: File) {
    val children = context.assets.list(asset).orEmpty()
    if (children.isEmpty()) {
      context.assets.open(asset).use { input -> target.outputStream().use { input.copyTo(it) } }
      return
    }
    target.mkdirs()
    for (child in children) copy(context, "$asset/$child", File(target, child))
  }

  private fun play(samples: FloatArray, sampleRate: Int, attributes: AudioAttributes, started: () -> Unit) {
    val format = AudioFormat.Builder()
      .setEncoding(AudioFormat.ENCODING_PCM_FLOAT)
      .setSampleRate(sampleRate)
      .setChannelMask(AudioFormat.CHANNEL_OUT_MONO)
      .build()
    val track = AudioTrack.Builder()
      .setAudioAttributes(attributes)
      .setAudioFormat(format)
      .setTransferMode(AudioTrack.MODE_STATIC)
      .setBufferSizeInBytes(samples.size * Float.SIZE_BYTES)
      .build()
    try {
      val written = track.write(samples, 0, samples.size, AudioTrack.WRITE_BLOCKING)
      check(written == samples.size) { "The speaker took $written of ${samples.size} samples" }
      track.play()
      started()
      Thread.sleep(samples.size * 1000L / sampleRate + 200)
    } finally {
      track.release()
    }
  }
}
