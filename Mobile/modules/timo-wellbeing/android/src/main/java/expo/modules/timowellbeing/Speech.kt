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

/**
 * Reads text aloud: Arabic with the voice inside the app, anything else (and Arabic,
 * should that fail) with the phone's own. Free, offline and without an account.
 */
object Speaker {
  const val SPOKEN = "spoken"
  /** The phone is on silent or vibrate. */
  const val SILENT = "silent"
  /** No speech engine on the phone has a voice for the language. */
  const val NO_VOICE = "noVoice"

  /** [done] is called exactly once with one of the results above. */
  fun say(context: Context, text: String, language: String, alarm: Boolean, delayMs: Long, done: (String) -> Unit = {}) {
    val app = context.applicationContext
    val audio = app.getSystemService(Context.AUDIO_SERVICE) as AudioManager
    // A silenced phone stays silent, except for something set to ring as an alarm.
    if (text.isBlank() || (!alarm && audio.ringerMode != AudioManager.RINGER_MODE_NORMAL)) return done(SILENT)
    val handler = Handler(Looper.getMainLooper())
    // The words decide, not the app's language: an Arabic title is read in Arabic either way.
    val arabic = text.any { it in '\u0600'..'\u06FF' } || (language == "ar" && text.none { it.isLetter() })
    val locale = Locale.forLanguageTag(if (arabic) "ar" else "en-US")
    val attributes = AudioAttributes.Builder()
      // Media volume is usually set much higher than notification volume.
      .setUsage(if (alarm) AudioAttributes.USAGE_ALARM else AudioAttributes.USAGE_MEDIA)
      .setContentType(AudioAttributes.CONTENT_TYPE_SPEECH)
      .build()
    var engine: TextToSpeech? = null
    var finished = false
    var started = false
    fun finish(result: String) = handler.post {
      if (finished) return@post
      finished = true
      runCatching { engine?.shutdown() }
      done(result)
    }
    // A broadcast receiver may only stay alive for about ten seconds.
    handler.postDelayed({ finish(if (started) SPOKEN else NO_VOICE) }, LIMIT_MS)

    fun speak(tts: TextToSpeech) {
      tts.setAudioAttributes(attributes)
      tts.setOnUtteranceProgressListener(object : UtteranceProgressListener() {
        override fun onStart(utteranceId: String?) {
          started = true
        }

        override fun onDone(utteranceId: String?) {
          finish(SPOKEN)
        }

        @Deprecated("Deprecated in Java")
        override fun onError(utteranceId: String?) {
          finish(NO_VOICE)
        }
      })
      // The pause lets the notification's own sound play first.
      handler.postDelayed({
        if (!finished && tts.speak(text, TextToSpeech.QUEUE_FLUSH, null, "timo") != TextToSpeech.SUCCESS) finish(NO_VOICE)
      }, delayMs)
    }

    /*
     * Many phones ship with a default engine that cannot read Arabic. Google's is
     * tried next, which most phones also have.
     */
    fun open(engines: List<String?>) {
      if (engines.isEmpty()) {
        Log.w(TAG, "No voice for $locale on this phone")
        finish(NO_VOICE)
        return
      }
      var created: TextToSpeech? = null
      val ready = TextToSpeech.OnInitListener { status ->
        // Posted, because a missing engine reports back before the constructor returns.
        handler.post {
          val tts = created
          if (finished || tts == null) return@post
          if (status == TextToSpeech.SUCCESS && tts.setLanguage(locale) >= TextToSpeech.LANG_AVAILABLE) {
            speak(tts)
          } else {
            runCatching { tts.shutdown() }
            open(engines.drop(1))
          }
        }
      }
      created = TextToSpeech(app, ready, engines.first())
      engine = created
    }

    val phoneEngines = listOf(null, GOOGLE_ENGINE)
    if (!arabic) return open(phoneEngines)
    BuiltInVoice.say(app, text, attributes, delayMs, started = { handler.post { started = true } }) { said ->
      if (said) finish(SPOKEN) else handler.post { if (!finished) open(phoneEngines) }
    }
  }

  private const val TAG = "TimoWellbeing"
  private const val GOOGLE_ENGINE = "com.google.android.tts"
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

  /** What tapping the alarm icon in the status bar opens. */
  private fun openApp(context: Context): PendingIntent? =
    context.packageManager.getLaunchIntentForPackage(context.packageName)?.let {
      PendingIntent.getActivity(context, 0, it, PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT)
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
      // An alarm-clock alarm fires on the minute. Some phones hold the other kinds back for
      // minutes, and an idle phone lets only one of them through at a time.
      if (exact) alarms.setAlarmClock(AlarmManager.AlarmClockInfo(at, openApp(context)), pending)
      else alarms.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, at, pending)
    }
  }

  private val GROUPS = listOf("plan", "focus")
}

class SpeechReceiver : BroadcastReceiver() {
  override fun onReceive(context: Context, intent: Intent) {
    val text = intent.getStringExtra("text") ?: return
    val alarm = intent.getBooleanExtra("alarm", false)
    val pending = goAsync()
    Speaker.say(
      context,
      text,
      intent.getStringExtra("language") ?: "en",
      alarm,
      if (alarm) ALARM_MS else CHIME_MS,
    ) { result ->
      if (result != Speaker.SPOKEN) Log.w("TimoWellbeing", "Reminder was not read aloud: $result")
      pending.finish()
    }
  }

  private companion object {
    // The notification's own sound plays out first.
    const val CHIME_MS = 1500L
    const val ALARM_MS = 2800L
  }
}
