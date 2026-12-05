package expo.modules.timowellbeing

import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.Context
import android.os.Build
import androidx.core.app.NotificationCompat

object Notices {
  const val SERVICE_ID = 7401
  private const val MONITOR = "timo.monitor"
  private const val LIMITS = "timo.limits"

  private fun manager(context: Context) = context.getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager

  private fun channel(context: Context, id: String, name: String, importance: Int) {
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
      manager(context).createNotificationChannel(NotificationChannel(id, name, importance))
    }
  }

  private fun builder(context: Context, channel: String, title: String, body: String): NotificationCompat.Builder {
    val open = context.packageManager.getLaunchIntentForPackage(context.packageName)?.let {
      PendingIntent.getActivity(context, 0, it, PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT)
    }
    val icon = context.applicationInfo.icon.takeIf { it != 0 } ?: android.R.drawable.ic_lock_idle_alarm
    return NotificationCompat.Builder(context, channel)
      .setSmallIcon(icon)
      .setContentTitle(title)
      .setContentText(body)
      .setContentIntent(open)
  }

  fun service(context: Context, title: String, body: String): Notification {
    channel(context, MONITOR, title, NotificationManager.IMPORTANCE_LOW)
    return builder(context, MONITOR, title, body).setOngoing(true).setSilent(true).build()
  }

  fun alert(context: Context, key: String, title: String, body: String) {
    channel(context, LIMITS, title, NotificationManager.IMPORTANCE_HIGH)
    val notification = builder(context, LIMITS, title, body)
      .setPriority(NotificationCompat.PRIORITY_HIGH)
      .setAutoCancel(true)
      .build()
    // Silently dropped by the system when notification permission is missing.
    manager(context).notify(key.hashCode(), notification)
  }
}
