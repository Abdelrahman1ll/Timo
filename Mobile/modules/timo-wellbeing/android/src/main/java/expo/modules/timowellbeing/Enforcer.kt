package expo.modules.timowellbeing

import android.app.KeyguardManager
import android.content.Context
import android.content.Intent
import android.net.Uri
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

  /** Never covered by a whole-phone rule: calls and system settings stay reachable. */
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
    val moment = Moment.of(System.currentTimeMillis())
    val usage = reader.read(moment.startOfDay, moment.now, moment.now)
    val wholePhoneRule = rules?.rules?.firstOrNull { WHOLE_PHONE in it.packages }
    val wholePhoneSignature = wholePhoneRule?.let {
      "${it.limitId}:${it.minutes.toSortedMap()}:${it.windows}"
    }
    val wholePhoneExempt = wholePhoneRule?.let { rule ->
      (rule.exceptions + store.grantedFor(rule.limitId)).any { it.expiresAt > moment.now }
    } == true
    val wholePhoneScheduled = wholePhoneRule?.windows?.any { moment.inWindow(it) } == true
    val wholePhoneBudget = wholePhoneRule?.minutes?.get(moment.weekday)?.times(60_000L)
    val wholePhoneUsed = usage.byPackage.values.sumOf { it.totalMs }
    val wholePhoneSpent = wholePhoneBudget != null && wholePhoneUsed >= wholePhoneBudget
    val sameSpentRule = store.wholePhoneLimitActive &&
      store.wholePhoneLimitDate == moment.date &&
      store.wholePhoneRuleSignature == wholePhoneSignature
    val wholePhoneBlocked = store.enabled && wholePhoneRule != null && !wholePhoneExempt &&
      (wholePhoneScheduled || wholePhoneSpent || sameSpentRule)
    Guard.enforceWholePhoneLimit(context, wholePhoneBlocked)
    store.wholePhoneLimitDate = if (wholePhoneBlocked) moment.date else null
    store.wholePhoneRuleSignature = if (wholePhoneBlocked) wholePhoneSignature else null
    if (wholePhoneBlocked && store.once("reached:${wholePhoneRule.limitId}", moment.date)) {
      Notices.alert(
        context,
        "reached:${wholePhoneRule.limitId}",
        rules.text("reachedTitle"),
        rules.text("limitBody", wholePhoneRule.name),
      )
    }
    if ((rules == null && !store.guardEnabled) || !power.isInteractive || keyguard.isKeyguardLocked) return overlay.hide()
    val app = usage.foreground
    val guarded = Guard.isRemovalScreen(app, usage.foregroundClass) || Guard.isPermissionScreen(app, usage.foregroundClass)
    if (store.guardEnabled && guarded && Guard.adminActive(context) && !Guard.removalAllowed(context)) {
      return blockRemoval(moment)
    }
    if (rules == null) {
      // The removal screen was covered and left for the launcher: its message stays until answered.
      if (app == null || (app in exempt && app != context.packageName)) return
      return overlay.hide()
    }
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
      val counted = if (WHOLE_PHONE in rule.packages) usage.byPackage.keys else rule.packages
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

  fun stop() = overlay.hide()

  /** Covers the way to removing the app or disarming its guard, and offers the parent a place to type their password. */
  private fun blockRemoval(moment: Moment) {
    val title = store.guardText("blockedTitle")
    val body = store.guardText("blockedBody")
    if (!overlay.allowed) {
      if (store.once("removal", moment.date)) Notices.alert(context, "removal", title, body)
      return
    }
    overlay.show(
      Block(
        key = "removal",
        title = title,
        body = body,
        homeLabel = store.guardText("back"),
        extraLabel = store.guardText("enterPassword"),
        onExtra = {
          context.startActivity(
            Intent(Intent.ACTION_VIEW, Uri.parse("timo://uninstall-guard"))
              .setPackage(context.packageName)
              .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK),
          )
        },
      ),
    )
  }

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
