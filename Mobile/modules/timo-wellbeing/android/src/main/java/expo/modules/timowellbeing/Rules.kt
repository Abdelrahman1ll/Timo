package expo.modules.timowellbeing

import org.json.JSONArray
import org.json.JSONObject
import java.util.Calendar

// Mirrors NativeRules in modules/timo-wellbeing/src/rules.ts.

/** A rule listing this package covers every app on the phone. */
const val WHOLE_PHONE = "*"

data class Window(val days: Set<Int>, val start: Int, val end: Int)

data class Exemption(val clientId: String, val localDate: String, val expiresAt: Long)

data class Rule(
  val limitId: String,
  val name: String,
  val packages: Set<String>,
  val minutes: Map<Int, Int>,
  val windows: List<Window>,
  val allowExceptions: Boolean,
  val exceptionMinutes: Int,
  val maxExceptionsPerDay: Int,
  val exceptions: List<Exemption>,
)

data class Focus(val endsAt: Long, val packages: Set<String>)

data class Rules(
  val warnPercent: Int,
  val notifyWarnings: Boolean,
  val strings: Map<String, String>,
  val rules: List<Rule>,
  val focus: Focus?,
) {
  fun focusRunning(now: Long = System.currentTimeMillis()): Boolean =
    focus != null && focus.endsAt > now && focus.packages.isNotEmpty()

  fun text(key: String, name: String = "", minutes: Int = 0): String =
    (strings[key] ?: "").replace("{name}", name).replace("{minutes}", minutes.toString())

  companion object {
    fun parse(json: String): Rules {
      val root = JSONObject(json)
      val strings = root.getJSONObject("strings")
      return Rules(
        warnPercent = root.getInt("warnPercent"),
        notifyWarnings = root.getBoolean("notifyWarnings"),
        strings = strings.keys().asSequence().associateWith { strings.getString(it) },
        rules = root.getJSONArray("rules").objects().map(::rule),
        focus = root.optJSONObject("focus")?.let { Focus(it.getLong("endsAt"), it.getJSONArray("packages").strings()) },
      )
    }

    private fun rule(json: JSONObject): Rule {
      val minutes = json.getJSONObject("minutes")
      return Rule(
        limitId = json.getString("limitId"),
        name = json.getString("name"),
        packages = json.getJSONArray("packages").strings(),
        minutes = minutes.keys().asSequence().associate { it.toInt() to minutes.getInt(it) },
        windows = json.getJSONArray("windows").objects().map { window ->
          val days = window.getJSONArray("days")
          Window((0 until days.length()).map { days.getInt(it) }.toSet(), window.getInt("start"), window.getInt("end"))
        },
        allowExceptions = json.getBoolean("allowExceptions"),
        exceptionMinutes = json.getInt("exceptionMinutes"),
        maxExceptionsPerDay = json.getInt("maxExceptionsPerDay"),
        exceptions = json.getJSONArray("exceptions").objects().map {
          Exemption(it.getString("clientId"), it.getString("localDate"), it.getLong("expiresAt"))
        },
      )
    }

    private fun JSONArray.objects() = (0 until length()).map { getJSONObject(it) }
    private fun JSONArray.strings() = (0 until length()).map { getString(it) }.toSet()
  }
}

/** The local clock as the rules see it. Weekdays are ISO: Monday is 1. */
data class Moment(val now: Long, val date: String, val weekday: Int, val minuteOfDay: Int, val startOfDay: Long) {
  fun inWindow(window: Window): Boolean {
    if (window.start <= window.end) {
      return weekday in window.days && minuteOfDay >= window.start && minuteOfDay < window.end
    }
    // Spans midnight: the day listed is the day the window opens.
    val yesterday = if (weekday == 1) 7 else weekday - 1
    return (weekday in window.days && minuteOfDay >= window.start) || (yesterday in window.days && minuteOfDay < window.end)
  }

  companion object {
    fun of(now: Long): Moment {
      val calendar = Calendar.getInstance().apply { timeInMillis = now }
      val date = "%04d-%02d-%02d".format(
        java.util.Locale.US,
        calendar.get(Calendar.YEAR),
        calendar.get(Calendar.MONTH) + 1,
        calendar.get(Calendar.DAY_OF_MONTH),
      )
      val weekday = (calendar.get(Calendar.DAY_OF_WEEK) + 5) % 7 + 1
      val minute = calendar.get(Calendar.HOUR_OF_DAY) * 60 + calendar.get(Calendar.MINUTE)
      calendar.set(Calendar.HOUR_OF_DAY, 0)
      calendar.set(Calendar.MINUTE, 0)
      calendar.set(Calendar.SECOND, 0)
      calendar.set(Calendar.MILLISECOND, 0)
      return Moment(now, date, weekday, minute, calendar.timeInMillis)
    }
  }
}
