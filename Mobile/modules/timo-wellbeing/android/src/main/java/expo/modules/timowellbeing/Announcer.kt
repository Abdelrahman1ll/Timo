package expo.modules.timowellbeing

import android.content.Context
import android.util.Log
import com.google.firebase.messaging.RemoteMessage
import expo.modules.notifications.service.ExpoFirebaseMessagingService
import org.json.JSONObject
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale
import java.util.concurrent.CountDownLatch
import java.util.concurrent.TimeUnit

/** Says a notification's title through the speaker, once, however many ways it arrived. */
object Announcer {
  /** [urgent] is said even on a silenced phone. */
  fun say(context: Context, key: String, text: String, urgent: Boolean, done: () -> Unit = {}) {
    if (text.isBlank() || !Store(context).once("said:$key", Moment.of(System.currentTimeMillis()).date)) return done()
    val language = if (text.any { it in '\u0600'..'\u06FF' }) "ar" else "en"
    Speaker.say(context, text, language, alarm = urgent, delayMs = if (urgent) URGENT_PAUSE_MS else PAUSE_MS) { result ->
      if (result != Speaker.SPOKEN) Log.w("TimoWellbeing", "Notification was not read aloud: $result")
      done()
    }
  }

  // The notification's own sound plays out first.
  private const val PAUSE_MS = 1500L
  private const val URGENT_PAUSE_MS = 2800L
}

/**
 * expo-notifications shows the push; this gives it the chosen sound, and reads its
 * title aloud when that is the choice. It runs natively because the app's
 * JavaScript may not wake for a closed app.
 */
class TimoMessagingService : ExpoFirebaseMessagingService() {
  override fun onMessageReceived(remoteMessage: RemoteMessage) {
    val store = Store(this)
    val urgent = remoteMessage.data["body"]?.let { runCatching { JSONObject(it) }.getOrNull() }
      ?.takeIf { it.optString("type") in Notices.RINGING }
    // Shown here instead, ringing like an alarm. The heartbeat may carry it too, so it rings once.
    if (urgent != null) {
      val key = urgent.optString("key")
      val today = SimpleDateFormat("yyyy-MM-dd", Locale.US).format(Date())
      if (store.once(key, today)) {
        Notices.urgent(this, key, remoteMessage.data["title"].orEmpty(), remoteMessage.data["message"].orEmpty())
      }
      return
    }
    super.onMessageReceived(withChosenChannel(remoteMessage, store))
    val data = remoteMessage.data["body"]?.let { runCatching { JSONObject(it) }.getOrNull() } ?: return
    if (data.optString("type") == "LIVE") LiveAsk.show(this, data)
    if (store.notificationSound != "voice") return
    val text = data.optString("speechText")
    if (text.isEmpty()) return
    val key = data.optString("key").ifEmpty { remoteMessage.data["tag"] ?: text }
    // This is a background thread; holding it keeps the process alive until the sentence ends.
    val spoken = CountDownLatch(1)
    Announcer.say(this, key, text, urgent = data.optString("type") == "PHONE_LIMIT_REACHED") { spoken.countDown() }
    spoken.await(12, TimeUnit.SECONDS)
  }

  /** The server names the default channel; Android fixes a sound to its channel, so the name is swapped here. */
  private fun withChosenChannel(message: RemoteMessage, store: Store): RemoteMessage {
    val channel = message.data["channelId"]?.let { store.channelFor(it) } ?: return message
    val extras = message.toIntent().extras ?: return message
    extras.putString("channelId", channel)
    return RemoteMessage(extras)
  }
}
