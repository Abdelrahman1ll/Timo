package expo.modules.timowellbeing

import android.app.AlarmManager
import android.app.PendingIntent
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.media.AudioAttributes
import android.media.AudioManager
import android.net.Uri
import android.os.Build
import android.os.Handler
import android.os.Looper
import android.speech.tts.TextToSpeech
import android.speech.tts.UtteranceProgressListener
import android.util.Log
import org.json.JSONArray
import org.json.JSONObject
import java.util.Locale

/** Reads text aloud with the phone's own voice: free, offline and without an account. */
object Speaker {
  /** [done] is called exactly once, whether the text was read or not. */
  fun say(context: Context, text: String, language: String, alarm: Boolean, delayMs: Long, done: () -> Unit = {}) {
    val app = context.applicationContext
    val audio = app.getSystemService(Context.AUDIO_SERVICE) as AudioManager
    // A silenced phone stays silent, except for something set to ring as an alarm.
    if (text.isBlank() || (!alarm && audio.ringerMode != AudioManager.RINGER_MODE_NORMAL)) return done()
    val handler = Handler(Looper.getMainLooper())
    var engine: TextToSpeech? = null
    var finished = false
    fun finish() = handler.post {
      if (finished) return@post
      finished = true
      runCatching { engine?.shutdown() }
      done()
    }
    // A broadcast receiver may only stay alive for about ten seconds.
    handler.postDelayed({ finish() }, LIMIT_MS)
    engine = TextToSpeech(app) { status ->
      val tts = engine
      if (status != TextToSpeech.SUCCESS || tts == null) {
        Log.w(TAG, "No speech engine on this phone")
        finish()
        return@TextToSpeech
      }
      tts.language = Locale.forLanguageTag(if (language == "ar") "ar" else "en-US")
      tts.setAudioAttributes(
        AudioAttributes.Builder()
          .setUsage(if (alarm) AudioAttributes.USAGE_ALARM else AudioAttributes.USAGE_NOTIFICATION)
          .setContentType(AudioAttributes.CONTENT_TYPE_SPEECH)
          .build(),
      )
      tts.setOnUtteranceProgressListener(object : UtteranceProgressListener() {
        override fun onStart(utteranceId: String?) {}

        override fun onDone(utteranceId: String?) {
          finish()
        }

        @Deprecated("Deprecated in Java")
        override fun onError(utteranceId: String?) {
          finish()
        }
      })
      // The pause lets the notification's own sound play first.
      handler.postDelayed({
        if (!finished && tts.speak(text, TextToSpeech.QUEUE_FLUSH, null, "timo") != TextToSpeech.SUCCESS) finish()
      }, delayMs)
    }
  }

  private const val TAG = "TimoWellbeing"
  private const val LIMIT_MS = 9500L
}

/**
 * Alarms that speak at the same moment as the app's notifications. Each group
 * ("plan", "focus") is replaced as a whole, so an edited or deleted task never
 * speaks at its old time.
 */
object SpeechSchedule {
  fun set(context: Context, group: String, json: String) {
    val items = JSONArray(json)
    val store = Store(context)
    cancel(context, group, store.speech(group))
    store.setSpeech(group, items.toString())
    arm(context, group, items)
  }

  /** Alarms do not survive a restart. */
  fun restore(context: Context) {
    val store = Store(context)
    for (group in GROUPS) arm(context, group, JSONArray(store.speech(group)))
  }

  private fun intent(context: Context, group: String, item: JSONObject): PendingIntent {
    val intent = Intent(context, SpeechReceiver::class.java)
      .setData(Uri.parse("timo-speech://$group/${Uri.encode(item.getString("key"))}"))
      .addFlags(Intent.FLAG_RECEIVER_FOREGROUND)
      .putExtra("text", item.getString("text"))
      .putExtra("language", item.optString("language", "en"))
      .putExtra("alarm", item.optBoolean("alarm"))
    return PendingIntent.getBroadcast(context, 0, intent, PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT)
  }

  private fun cancel(context: Context, group: String, json: String) {
    val alarms = context.getSystemService(Context.ALARM_SERVICE) as AlarmManager
    val items = JSONArray(json)
    for (i in 0 until items.length()) alarms.cancel(intent(context, group, items.getJSONObject(i)))
  }

  private fun arm(context: Context, group: String, items: JSONArray) {
    val alarms = context.getSystemService(Context.ALARM_SERVICE) as AlarmManager
    val now = System.currentTimeMillis()
    for (i in 0 until items.length()) {
      val item = items.getJSONObject(i)
      val at = item.getLong("at")
      if (at <= now) continue
      val exact = Build.VERSION.SDK_INT < Build.VERSION_CODES.S || alarms.canScheduleExactAlarms()
      val pending = intent(context, group, item)
      if (exact) alarms.setExactAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, at, pending)
      else alarms.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, at, pending)
    }
  }

  private val GROUPS = listOf("plan", "focus")
}

class SpeechReceiver : BroadcastReceiver() {
  override fun onReceive(context: Context, intent: Intent) {
    val text = intent.getStringExtra("text") ?: return
    val pending = goAsync()
    Speaker.say(
      context,
      text,
      intent.getStringExtra("language") ?: "en",
      intent.getBooleanExtra("alarm", false),
      CHIME_MS,
    ) { pending.finish() }
  }

  private companion object {
    const val CHIME_MS = 1500L
  }
}
