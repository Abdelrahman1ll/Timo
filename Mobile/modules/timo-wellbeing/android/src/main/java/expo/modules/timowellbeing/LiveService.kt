package expo.modules.timowellbeing

import android.app.Service
import android.content.Context
import android.content.Intent
import android.content.pm.ServiceInfo
import android.os.Build
import android.os.Handler
import android.os.IBinder
import android.os.Looper
import android.util.Log
import androidx.core.app.ServiceCompat
import androidx.core.content.ContextCompat

/**
 * Runs only while the child is sharing with their parent, which they agreed to a moment before.
 * Its notification stays up for the whole time and stops the sharing. It also gives JavaScript a
 * tick, because React Native timers pause while the app is in the background.
 */
class LiveService : Service() {
  private val handler = Handler(Looper.getMainLooper())

  private val tick = object : Runnable {
    override fun run() {
      listener?.invoke(TICK)
      handler.postDelayed(this, TICK_MS)
    }
  }

  override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
    if (intent == null || intent.action == ACTION_STOP) {
      end()
      return START_NOT_STICKY
    }
    val notification = Notices.live(
      this,
      intent.getStringExtra("title") ?: "Timo",
      intent.getStringExtra("body") ?: "",
      intent.getStringExtra("stop") ?: "Stop",
    )
    runCatching { ServiceCompat.startForeground(this, Notices.LIVE_ID, notification, typeFor(intent.getStringExtra("kind"))) }
      .onSuccess {
        completeStart(null)
        handler.removeCallbacks(tick)
        handler.postDelayed(tick, TICK_MS)
      }
      .onFailure { error ->
        completeStart(error)
        // Without a visible notice nothing may be shared.
        Log.w(TAG, "Could not show the sharing notice", error)
        end()
      }
    return START_NOT_STICKY
  }

  /** Swiping the app away ends the sharing too. */
  override fun onTaskRemoved(rootIntent: Intent?) {
    end()
  }

  override fun onDestroy() {
    handler.removeCallbacks(tick)
    super.onDestroy()
  }

  override fun onBind(intent: Intent?): IBinder? = null

  private fun end() {
    listener?.invoke(STOP)
    stopSelf()
  }

  private fun typeFor(kind: String?): Int = when {
    kind == "CAMERA" && Build.VERSION.SDK_INT >= Build.VERSION_CODES.R ->
      ServiceInfo.FOREGROUND_SERVICE_TYPE_CAMERA or ServiceInfo.FOREGROUND_SERVICE_TYPE_MICROPHONE
    kind == "MICROPHONE" && Build.VERSION.SDK_INT >= Build.VERSION_CODES.R -> ServiceInfo.FOREGROUND_SERVICE_TYPE_MICROPHONE
    // Screen capture has its own media projection service; this one only holds the notice.
    Build.VERSION.SDK_INT >= Build.VERSION_CODES.UPSIDE_DOWN_CAKE -> ServiceInfo.FOREGROUND_SERVICE_TYPE_SPECIAL_USE
    else -> 0
  }

  companion object {
    const val STOP = "onLiveStop"
    const val TICK = "onLiveTick"
    const val ACTION_STOP = "expo.modules.timowellbeing.STOP_SHARING"
    private const val TAG = "TimoWellbeing"
    private const val TICK_MS = 5000L

    @Volatile
    var listener: ((String) -> Unit)? = null

    @Volatile
    private var startResult: ((Throwable?) -> Unit)? = null

    private fun completeStart(error: Throwable?) {
      val result = startResult
      startResult = null
      result?.invoke(error)
    }

    fun start(
      context: Context,
      kind: String,
      title: String,
      body: String,
      stop: String,
      onStarted: () -> Unit,
      onFailure: (Throwable) -> Unit,
    ) {
      startResult = { error -> if (error == null) onStarted() else onFailure(error) }
      val intent = Intent(context, LiveService::class.java)
        .putExtra("kind", kind)
        .putExtra("title", title)
        .putExtra("body", body)
        .putExtra("stop", stop)
      try {
        ContextCompat.startForegroundService(context, intent)
      } catch (error: RuntimeException) {
        startResult = null
        onFailure(error)
      }
    }

    fun stop(context: Context) {
      context.stopService(Intent(context, LiveService::class.java))
    }
  }
}
