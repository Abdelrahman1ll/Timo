package expo.modules.timowellbeing

import android.app.KeyguardManager
import android.content.Context
import android.content.Intent
import android.os.PowerManager
import android.telecom.TelecomManager

/** One tick of monitoring: which app is in front, and does a rule forbid it right now? */
class Enforcer(private val context: Context) {
  private val store = Store(context)
  private val reader = UsageReader(context)
  private val overlay = BlockOverlay(context)
  private val power = context.getSystemService(Context.POWER_SERVICE) as PowerManager
  private val keyguard = context.getSystemService(Context.KEYGUARD_SERVICE) as KeyguardManager
  private var parsed: Pair<String, Rules>? = null

  private val exempt: Set<String> by lazy {
    val home = Intent(Intent.ACTION_MAIN).addCategory(Intent.CATEGORY_HOME)
    context.packageManager.queryIntentActivities(home, 0).map { it.activityInfo.packageName }.toSet() +
      context.packageName
  }

  /** Never counted or covered by a whole-phone rule: calls and system settings stay reachable. */
  private val essential: Set<String> by lazy {
    val telecom = context.getSystemService(Context.TELECOM_SERVICE) as TelecomManager
    exempt + setOfNotNull(telecom.defaultDialerPackage, "com.android.settings", "com.android.systemui")
  }

  fun rules(): Rules? {
    val json = store.rulesJson ?: return null
    parsed?.let { if (it.first == json) return it.second }
    return runCatching { Rules.parse(json) }.getOrNull()?.also { parsed = json to it }
  }

  /** Returns false once there is nothing left to watch. */
  fun tick(): Boolean {
    if (!store.wanted) {
      overlay.hide()
      return false
    }
    Guard.enforceUninstallProtection(context)
    check()
    return true
  }

  private fun check() {
    val rules = rules()
    if ((rules == null && !store.guardEnabled) || !power.isInteractive || keyguard.isKeyguardLocked) return overlay.hide()
    val moment = Moment.of(System.currentTimeMillis())
    val usage = reader.read(moment.startOfDay, moment.now, moment.now)
    if (guardRemoval(usage, moment)) return
    if (rules == null) return overlay.hide()
    val app = usage.foreground
    if (app == null) return
    if (app in exempt) {
      if (app == context.packageName) overlay.hide()
      return
    }

    val focus = rules.focus
    if (focus != null && focus.endsAt > moment.now && app in focus.packages) {
      return block(rules, "focus:${focus.endsAt}", moment, appName(app), "focusBody", null)
    }

    // Limits and schedules apply only while the user has protection switched on.
    val limits = if (store.enabled) {
      rules.rules.filter { app in it.packages || (WHOLE_PHONE in it.packages && app !in essential) }
    } else {
      emptyList()
    }
    for (rule in limits) {
      val exemptions = (rule.exceptions + store.grantedFor(rule.limitId)).distinctBy { it.clientId }
      if (exemptions.any { it.expiresAt > moment.now }) continue
      val scheduled = rule.windows.any { moment.inWindow(it) }
      val budget = rule.minutes[moment.weekday]?.let { it * 60_000L }
      val counted = if (WHOLE_PHONE in rule.packages) usage.byPackage.keys - essential else rule.packages
      val remaining = budget?.let { total -> total - counted.sumOf { usage.byPackage[it]?.totalMs ?: 0L } }
      val spent = remaining != null && remaining <= 0

      if (spent && rules.notifyWarnings && store.once("reached:${rule.limitId}", moment.date)) {
        Notices.alert(context, "reached:${rule.limitId}", rules.text("reachedTitle"), rules.text("limitBody", rule.name))
      }
      if (scheduled || spent) {
        val left = rule.maxExceptionsPerDay - exemptions.count { it.localDate == moment.date }
        val extra = rule.takeIf { it.allowExceptions && left > 0 }
        return block(rules, "limit:${rule.limitId}", moment, rule.name, if (scheduled) "scheduleBody" else "limitBody", extra)
      }
      if (budget != null && remaining != null && rules.notifyWarnings &&
        remaining <= budget * (100 - rules.warnPercent) / 100 && store.once("warn:${rule.limitId}", moment.date)
      ) {
        val minutes = ((remaining + 59_999) / 60_000).toInt()
        Notices.alert(context, "warn:${rule.limitId}", rules.text("warningTitle"), rules.text("warningBody", rule.name, minutes))
      }
    }
    overlay.hide()
  }

  /** Covers a screen that could remove this app until the parent has typed their password. */
  private fun guardRemoval(usage: UsageSnapshot, moment: Moment): Boolean {
    if (!store.guardEnabled || moment.now < store.guardUnlockedUntil) return false
    if (!Guard.isRemovalScreen(usage.foreground, usage.foregroundClass)) return false
    if (!overlay.allowed) {
      if (store.once("guard", moment.date)) Notices.alert(context, "guard", store.guardText("title"), store.guardText("body"))
      return false
    }
    overlay.show(
      Block(
        key = "guard",
        title = store.guardText("title"),
        body = store.guardText("body"),
        homeLabel = store.guardText("home"),
        extraLabel = store.guardText("enter"),
        onExtra = { Guard.openPasswordScreen(context) },
      ),
    )
    return true
  }

  fun stop() = overlay.hide()

  private fun block(rules: Rules, key: String, moment: Moment, name: String, bodyKey: String, extra: Rule?) {
    val title = rules.text("blockedTitle", name)
    val body = rules.text(bodyKey, name)
    if (!overlay.allowed) {
      // Without the overlay permission the app cannot be covered; say so with a notice instead.
      if (store.once(key, moment.date)) Notices.alert(context, key, title, body)
      return
    }
    overlay.show(
      Block(
        key = "$key:$bodyKey:${extra != null}",
        title = title,
        body = body,
        homeLabel = rules.text("goHome"),
        extraLabel = extra?.let { rules.text("allowMore", minutes = it.exceptionMinutes) },
        onExtra = {
          if (extra != null) store.grant(extra.limitId, extra.exceptionMinutes, System.currentTimeMillis(), moment.date)
        },
      ),
    )
  }

  private fun appName(packageName: String): String = runCatching {
    val manager = context.packageManager
    manager.getApplicationLabel(manager.getApplicationInfo(packageName, 0)).toString()
  }.getOrDefault(packageName)
}
