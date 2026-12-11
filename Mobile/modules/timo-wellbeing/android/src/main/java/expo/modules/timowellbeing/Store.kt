package expo.modules.timowellbeing

import android.content.Context
import org.json.JSONArray
import org.json.JSONObject
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale
import java.util.TimeZone
import java.util.UUID

/** Everything the service needs survives process death in SharedPreferences. */
class Store(context: Context) {
  private val prefs = context.applicationContext.getSharedPreferences("timo.wellbeing", Context.MODE_PRIVATE)

  var enabled: Boolean
    get() = prefs.getBoolean("enabled", false)
    set(value) = prefs.edit().putBoolean("enabled", value).apply()

  /** False only before the user has made a choice; new installs start protected. */
  var monitoringConfigured: Boolean
    get() = prefs.getBoolean("monitoringConfigured", false)
    set(value) = prefs.edit().putBoolean("monitoringConfigured", value).apply()

  var rulesJson: String?
    get() = prefs.getString("rules", null)
    set(value) = prefs.edit().putString("rules", value).apply()

  /** Set on a child's phone: removing the app then asks for the parent's password. */
  var guardEnabled: Boolean
    get() = prefs.getBoolean("guard", false)
    set(value) = prefs.edit().putBoolean("guard", value).apply()

  /** Until when the parent's password has opened the way to removing the app. */
  var removalAllowedUntil: Long
    get() = prefs.getLong("removalAllowedUntil", 0)
    set(value) = prefs.edit().putLong("removalAllowedUntil", value).apply()

  /** Localized Device Admin explanation and deactivation warning. */
  var guardTexts: String?
    get() = prefs.getString("guardTexts", null)
    set(value) = prefs.edit().putString("guardTexts", value).apply()

  /** Until when the parent's password has lifted the whole-phone lock. */
  var phoneUnlockedUntil: Long
    get() = prefs.getLong("phoneUnlockedUntil", 0)
    set(value) = prefs.edit().putLong("phoneUnlockedUntil", value).apply()

  /** "voice" reads the title aloud; anything else is a sound the notification channel plays. */
  var notificationSound: String
    get() = prefs.getString("notificationSound", "voice")!!
    set(value) = prefs.edit().putString("notificationSound", value).apply()

  /** For each channel the server names, the one carrying the chosen sound. */
  var notificationChannels: String?
    get() = prefs.getString("notificationChannels", null)
    set(value) = prefs.edit().putString("notificationChannels", value).apply()

  fun channelFor(channel: String): String? =
    notificationChannels?.let { runCatching { JSONObject(it).optString(channel) }.getOrNull() }?.ifEmpty { null }

  var suspendedPackages: Set<String>
    get() {
      val array = JSONArray(prefs.getString("wholePhoneSuspendedPackages", "[]"))
      return (0 until array.length()).map { array.getString(it) }.toSet()
    }
    set(value) {
      prefs.edit().putString("wholePhoneSuspendedPackages", JSONArray(value.toList()).toString()).apply()
    }

  var wholePhoneLimitActive: Boolean
    get() = prefs.getBoolean("wholePhoneLimitActive", false)
    set(value) = prefs.edit().putBoolean("wholePhoneLimitActive", value).apply()

  var wholePhoneLimitDate: String?
    get() = prefs.getString("wholePhoneLimitDate", null)
    set(value) = prefs.edit().putString("wholePhoneLimitDate", value).apply()

  var wholePhoneRuleSignature: String?
    get() = prefs.getString("wholePhoneRuleSignature", null)
    set(value) = prefs.edit().putString("wholePhoneRuleSignature", value).apply()

  /** Where a child's phone checks in, with the device and its token; null elsewhere. */
  var heartbeat: String?
    get() = prefs.getString("heartbeat", null)
    set(value) = prefs.edit().putString("heartbeat", value).apply()

  /** What the child tapped in the window over other apps, until the app picks it up. */
  var liveAnswer: String?
    get() = prefs.getString("liveAnswer", null)
    set(value) = prefs.edit().putString("liveAnswer", value).apply()

  /** What is to be read aloud and when, kept to re-arm it after a restart. */
  fun speech(group: String): String = prefs.getString("speech.$group", "[]")!!

  fun setSpeech(group: String, json: String) = prefs.edit().putString("speech.$group", json).apply()

  fun guardText(key: String): String =
    guardTexts?.let { runCatching { JSONObject(it).optString(key) }.getOrNull() }.orEmpty()

  /** The monitor is needed for limits the user switched on, the guard, a child's phone checking in, and any running focus session. */
  val wanted: Boolean
    get() = enabled || guardEnabled || heartbeat != null || rulesJson?.let { runCatching { Rules.parse(it) }.getOrNull() }?.focusRunning() == true

  /** True the first time a key is seen, so each notice is shown once. */
  @Synchronized
  fun once(key: String, date: String): Boolean {
    val entry = "$date|$key"
    val seen = prefs.getStringSet("notices", emptySet())!!
    if (entry in seen) return false
    prefs.edit().putStringSet("notices", seen.filter { it.startsWith(date) }.toSet() + entry).apply()
    return true
  }

  private fun granted(): List<JSONObject> {
    val array = JSONArray(prefs.getString("granted", "[]"))
    return (0 until array.length()).map { array.getJSONObject(it) }
  }

  private fun saveGranted(list: List<JSONObject>) =
    prefs.edit().putString("granted", JSONArray(list).toString()).apply()

  /** Exceptions granted on the block screen, kept for the day even after the app has collected them. */
  @Synchronized
  fun grantedFor(limitId: String): List<Exemption> =
    granted().filter { it.getString("limitId") == limitId }
      .map { Exemption(it.getString("clientId"), it.getString("localDate"), it.getLong("expiresAtMs")) }

  @Synchronized
  fun grant(limitId: String, minutes: Int, now: Long, localDate: String) {
    val expires = now + minutes * 60_000L
    val entry = JSONObject()
      .put("clientId", UUID.randomUUID().toString())
      .put("limitId", limitId)
      .put("grantedAt", iso(now))
      .put("expiresAt", iso(expires))
      .put("expiresAtMs", expires)
      .put("localDate", localDate)
      .put("collected", false)
    saveGranted(granted().filter { it.getString("localDate") == localDate || it.getLong("expiresAtMs") > now || !it.getBoolean("collected") } + entry)
  }

  @Synchronized
  fun drain(): List<Map<String, String>> {
    val all = granted()
    val fresh = all.filter { !it.getBoolean("collected") }
    val result = fresh.map { item ->
      listOf("clientId", "limitId", "grantedAt", "expiresAt", "localDate").associateWith { item.getString(it) }
    }
    fresh.forEach { it.put("collected", true) }
    saveGranted(all)
    return result
  }

  private fun iso(ms: Long): String =
    SimpleDateFormat("yyyy-MM-dd'T'HH:mm:ss.SSS'Z'", Locale.US)
      .apply { timeZone = TimeZone.getTimeZone("UTC") }
      .format(Date(ms))
}
