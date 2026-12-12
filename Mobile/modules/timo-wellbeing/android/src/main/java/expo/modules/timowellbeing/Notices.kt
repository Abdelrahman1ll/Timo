package expo.modules.timowellbeing

import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.Context
import android.content.Intent
import android.graphics.Color
import android.media.AudioAttributes
import android.media.AudioManager
import android.media.RingtoneManager
import android.os.Build
import androidx.core.app.NotificationCompat

object Notices {
  const val SERVICE_ID = 7401
  const val LIVE_ID = 7402
  private const val LIVE = "timo.live"
  private const val MONITOR = "timo.monitor.v2"
  private const val LIMITS = "timo.limits"
  private const val URGENT = "timo.urgent"
  /** News about a child's phone that the parent must not sleep through. */
  val RINGING = setOf("DEVICE_REMOVED", "DEVICE_OFFLINE", "DEVICE_PROTECTION")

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
    return NotificationCompat.Builder(context, channel)
      .setSmallIcon(R.drawable.ic_timo_notice)
      .setLargeIcon(android.graphics.BitmapFactory.decodeResource(context.resources, R.drawable.timo_notification_large))
      .setColor(Color.parseColor("#2563EB"))
      .setContentTitle(title)
      .setContentText(body)
      .setContentIntent(open)
  }

  fun service(context: Context, title: String, body: String): Notification {
    val importance = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.N) {
      NotificationManager.IMPORTANCE_MIN
    } else {
      NotificationManager.IMPORTANCE_LOW
    }
    channel(context, MONITOR, title, importance)
    return builder(context, MONITOR, title, body)
      .setOngoing(true)
      .setSilent(true)
      .setShowWhen(false)
      .setPriority(NotificationCompat.PRIORITY_MIN)
      .build()
  }

  /** The standing notice of a live viewing, with the button that stops it. */
  fun live(context: Context, title: String, body: String, stopLabel: String): Notification {
    channel(context, LIVE, title, NotificationManager.IMPORTANCE_DEFAULT)
    val stop = PendingIntent.getService(
      context,
      1,
      Intent(context, LiveService::class.java).setAction(LiveService.ACTION_STOP),
      PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT,
    )
    return builder(context, LIVE, title, body)
      .setOngoing(true)
      .setOnlyAlertOnce(true)
      .setForegroundServiceBehavior(NotificationCompat.FOREGROUND_SERVICE_IMMEDIATE)
      .addAction(0, stopLabel, stop)
      .build()
  }

  /** Rings with the phone's alarm sound, over and over, until the notice is opened or swiped away. */
  fun urgent(context: Context, key: String, title: String, body: String) {
    val sound = RingtoneManager.getDefaultUri(RingtoneManager.TYPE_ALARM)
      ?: RingtoneManager.getDefaultUri(RingtoneManager.TYPE_NOTIFICATION)
    val pattern = longArrayOf(0, 800, 400, 800)
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
      val channel = NotificationChannel(URGENT, title, NotificationManager.IMPORTANCE_HIGH)
      channel.setSound(sound, AudioAttributes.Builder().setUsage(AudioAttributes.USAGE_ALARM).build())
      channel.enableVibration(true)
      channel.vibrationPattern = pattern
      manager(context).createNotificationChannel(channel)
    }
    val notification = builder(context, URGENT, title, body)
      .setPriority(NotificationCompat.PRIORITY_MAX)
      .setCategory(NotificationCompat.CATEGORY_ALARM)
      .setSound(sound, AudioManager.STREAM_ALARM)
      .setVibrate(pattern)
      .setStyle(NotificationCompat.BigTextStyle().bigText(body))
      .setAutoCancel(true)
      .build()
    notification.flags = notification.flags or Notification.FLAG_INSISTENT
    manager(context).notify(key.hashCode(), notification)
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
