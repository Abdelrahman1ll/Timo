package expo.modules.timowellbeing

import android.app.AlarmManager
import android.app.PendingIntent
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.os.SystemClock
import android.util.Log
import org.json.JSONObject
import java.net.HttpURLConnection
import java.net.URL
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale
import java.util.concurrent.Executors

/**
 * Tells the server a phone is online, with the app closed too. When a child's stop
 * arriving the parent is told the phone went offline. The reply carries any messages
 * that push could not deliver.
 */
object Heartbeat {
  private val worker = Executors.newSingleThreadExecutor()

  @Volatile
  private var lastAt = 0L
  private val reportedAt = mutableMapOf<String, Long>()

  const val ATTEMPT_UNINSTALL = "UNINSTALL"
  const val ATTEMPT_PERMISSIONS = "PERMISSIONS"

  /** An empty device id switches it off. */
  fun configure(context: Context, url: String, deviceId: String, token: String) {
    Store(context).heartbeat =
      if (deviceId.isEmpty()) null else JSONObject().put("url", url).put("deviceId", deviceId).put("token", token).toString()
    lastAt = 0
    schedule(context)
    MonitorService.reconcile(context)
  }

  /** At most once a minute, unless the network has just come back. */
  fun beat(context: Context, force: Boolean = false, done: () -> Unit = {}) {
    val config = Store(context).heartbeat?.let { runCatching { JSONObject(it) }.getOrNull() } ?: return done()
    val now = SystemClock.elapsedRealtime()
    if (!force && lastAt != 0L && now - lastAt < EVERY_MS) return done()
    lastAt = now
    send(context, config, null, done)
  }

  /**
   * Tells the server at once that the child is on a screen that removes Timo or switches off its
   * protection, so the parent hears of it. Once a minute for each kind, since the screen can come back.
   */
  fun report(context: Context, attempt: String) {
    val config = Store(context).heartbeat?.let { runCatching { JSONObject(it) }.getOrNull() } ?: return
    val now = SystemClock.elapsedRealtime()
    synchronized(reportedAt) {
      val last = reportedAt[attempt]
      if (last != null && now - last < EVERY_MS) return
      reportedAt[attempt] = now
    }
    send(context, config, attempt) {}
  }

  private fun send(context: Context, config: JSONObject, attempt: String?, done: () -> Unit) {
    val app = context.applicationContext
    worker.execute {
      try {
        val connection = URL(config.getString("url")).openConnection() as HttpURLConnection
        try {
          connection.requestMethod = "POST"
          connection.connectTimeout = 5000
          connection.readTimeout = 5000
          connection.doOutput = true
          connection.setRequestProperty("content-type", "application/json")
          val body = JSONObject().put("deviceId", config.getString("deviceId")).put("token", config.getString("token"))
          if (attempt != null) body.put("attempt", attempt)
          connection.outputStream.use { it.write(body.toString().toByteArray()) }
          // A refused token is replaced by the app at its next sync.
          if (connection.responseCode == HttpURLConnection.HTTP_UNAUTHORIZED) Store(app).heartbeat = null
          else if (connection.responseCode == HttpURLConnection.HTTP_OK) show(app, connection.inputStream.bufferedReader().readText())
        } finally {
          connection.disconnect()
        }
      } catch (error: Exception) {
        // No network: the silence is what the server notices.
        Log.d("TimoWellbeing", "Heartbeat not sent: ${error.message}")
      } finally {
        done()
      }
    }
  }

  /**
   * The reply lists the messages no push has delivered. A phone without Google services never
   * receives FCM, so it shows them itself: every message becomes a notification, once.
   */
  private fun show(context: Context, reply: String) {
    val notices = runCatching { JSONObject(reply).optJSONArray("notices") }.getOrNull() ?: return
    val today = SimpleDateFormat("yyyy-MM-dd", Locale.US).format(Date())
    for (index in 0 until notices.length()) {
      val notice = notices.optJSONObject(index) ?: continue
      val key = notice.optString("key")
      if (key.isEmpty() || !Store(context).once(key, today)) continue
      val title = notice.optString("title")
      val body = notice.optString("body")
      if (notice.optBoolean("alarm")) Notices.urgent(context, key, title, body) else Notices.alert(context, key, title, body)
    }
  }

  /** A wake-up while the phone sleeps, when the service's own timer stands still. */
  fun schedule(context: Context) {
    val alarms = context.getSystemService(Context.ALARM_SERVICE) as AlarmManager
    val pending = PendingIntent.getBroadcast(
      context,
      0,
      Intent(context, HeartbeatReceiver::class.java),
      PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT,
    )
    if (Store(context).heartbeat == null) return alarms.cancel(pending)
    alarms.setAndAllowWhileIdle(AlarmManager.ELAPSED_REALTIME_WAKEUP, SystemClock.elapsedRealtime() + SLEEPING_MS, pending)
  }

  private const val EVERY_MS = 60_000L
  private const val SLEEPING_MS = 5 * 60_000L
}

class HeartbeatReceiver : BroadcastReceiver() {
  override fun onReceive(context: Context, intent: Intent) {
    val pending = goAsync()
    Heartbeat.schedule(context)
    MonitorService.reconcile(context)
    Heartbeat.beat(context, force = true) { pending.finish() }
  }
}
