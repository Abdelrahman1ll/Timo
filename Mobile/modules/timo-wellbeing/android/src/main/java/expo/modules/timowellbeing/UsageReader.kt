package expo.modules.timowellbeing

import android.app.usage.UsageEvents
import android.app.usage.UsageStatsManager
import android.content.Context

data class PackageUsage(var totalMs: Long = 0, var launches: Int = 0)

data class UsageSnapshot(val byPackage: Map<String, PackageUsage>, val foreground: String?, val foregroundClass: String? = null)

/**
 * Foreground time rebuilt from raw usage events. The system's aggregated
 * buckets do not line up with local days, so they are not used.
 */
class UsageReader(context: Context) {
  private val manager = context.getSystemService(Context.USAGE_STATS_SERVICE) as UsageStatsManager

  fun read(start: Long, end: Long, now: Long = System.currentTimeMillis()): UsageSnapshot {
    val until = minOf(end, now)
    val totals = HashMap<String, PackageUsage>()
    var current: String? = null
    var currentClass: String? = null
    var since = 0L
    var pausedAt: Long? = null
    var previous: String? = null
    var previousEnd = 0L

    fun close(at: Long) {
      val name = current ?: return
      val duration = minOf(at, until) - maxOf(since, start)
      if (duration > 0) totals.getOrPut(name) { PackageUsage() }.totalMs += duration
      previous = name
      previousEnd = at
      current = null
      pausedAt = null
    }

    // Looking back catches an app that was already open when the range began.
    val events = manager.queryEvents(start - LOOK_BACK_MS, until)
    val event = UsageEvents.Event()
    while (events.hasNextEvent()) {
      events.getNextEvent(event)
      val time = event.timeStamp
      when (event.eventType) {
        RESUMED -> {
          val name = event.packageName
          currentClass = event.className
          // Moving between screens of one app pauses it for an instant. Coming back
          // later is a new visit: the time away was not spent in the app.
          if (current == name && time - (pausedAt ?: time) < SCREEN_CHANGE_MS) {
            pausedAt = null
          } else {
            close(pausedAt ?: time)
            current = name
            since = time
            val returned = name == previous && time - previousEnd < SAME_VISIT_MS
            if (time >= start && !returned) totals.getOrPut(name) { PackageUsage() }.launches += 1
          }
        }
        PAUSED -> if (current == event.packageName) pausedAt = time
        SCREEN_OFF, KEYGUARD_SHOWN, SHUTDOWN -> close(pausedAt ?: time)
      }
    }
    val foreground = if (pausedAt == null) current else null
    val foregroundClass = if (foreground != null) currentClass else null
    close(pausedAt ?: until)
    return UsageSnapshot(totals, foreground, foregroundClass)
  }

  private companion object {
    const val LOOK_BACK_MS = 3 * 60 * 60 * 1000L
    const val SAME_VISIT_MS = 1000L
    const val SCREEN_CHANGE_MS = 3000L
    const val RESUMED = 1
    const val PAUSED = 2
    const val SCREEN_OFF = 16
    const val KEYGUARD_SHOWN = 17
    const val SHUTDOWN = 26
  }
}
