package expo.modules.timowellbeing

import android.app.Service
import android.content.Context
import android.content.Intent
import android.content.pm.ServiceInfo
import android.net.ConnectivityManager
import android.net.Network
import android.os.Build
import android.os.Handler
import android.os.IBinder
import android.os.Looper
import android.util.Log
import androidx.core.app.ServiceCompat
import androidx.core.content.ContextCompat

class MonitorService : Service() {
  private val handler = Handler(Looper.getMainLooper())
  private lateinit var enforcer: Enforcer

  private val loop = object : Runnable {
    override fun run() {
      Heartbeat.beat(this@MonitorService)
      val wanted = runCatching { enforcer.tick() }
        .onFailure { Log.w(TAG, "Monitoring tick failed", it) }
        .getOrDefault(true)
      // A focus session that ends while limits are off leaves nothing to watch.
      if (wanted) handler.postDelayed(this, INTERVAL_MS) else stopSelf()
    }
  }

  /** The internet coming back is reported at once, not at the next minute. */
  private val network = object : ConnectivityManager.NetworkCallback() {
    override fun onAvailable(available: Network) {
      handler.postDelayed({ Heartbeat.beat(this@MonitorService, force = true) }, 2000)
    }
  }

  override fun onCreate() {
    super.onCreate()
    enforcer = Enforcer(this)
    running = true
    runCatching { connectivity().registerDefaultNetworkCallback(network) }
      .onFailure { Log.w(TAG, "Cannot watch the network", it) }
  }

  private fun connectivity() = getSystemService(Context.CONNECTIVITY_SERVICE) as ConnectivityManager

  override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
    val rules = enforcer.rules()
    val notification = Notices.service(
      this,
      rules?.text("monitorTitle")?.ifEmpty { null } ?: "Timo",
      rules?.text("monitorBody") ?: "",
    )
    val type = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.UPSIDE_DOWN_CAKE) {
      ServiceInfo.FOREGROUND_SERVICE_TYPE_SPECIAL_USE
    } else {
      0
    }
    ServiceCompat.startForeground(this, Notices.SERVICE_ID, notification, type)
    handler.removeCallbacks(loop)
    handler.post(loop)
    return START_STICKY
  }

  override fun onDestroy() {
    handler.removeCallbacksAndMessages(null)
    runCatching { connectivity().unregisterNetworkCallback(network) }
    enforcer.stop()
    running = false
    super.onDestroy()
  }

  override fun onBind(intent: Intent?): IBinder? = null

  companion object {
    private const val TAG = "TimoWellbeing"
    private const val INTERVAL_MS = 1000L

    @Volatile
    var running = false
      private set

    /** Starts or stops the service to match what is stored. */
    fun reconcile(context: Context) {
      if (!Store(context).wanted) stop(context) else if (!running) start(context)
    }

    /** Android may refuse a start from the background; the next foreground launch retries. */
    private fun start(context: Context) {
      runCatching { ContextCompat.startForegroundService(context, Intent(context, MonitorService::class.java)) }
        .onFailure { Log.w(TAG, "Could not start monitoring", it) }
    }

    private fun stop(context: Context) {
      context.stopService(Intent(context, MonitorService::class.java))
    }
  }
}
