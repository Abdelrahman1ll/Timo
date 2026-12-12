package expo.modules.timowellbeing

import android.content.Context
import expo.modules.kotlin.exception.Exceptions
import expo.modules.kotlin.Promise
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

class TimoWellbeingModule : Module() {
  private val context: Context
    get() = appContext.reactContext ?: throw Exceptions.ReactContextLost()

  override fun definition() = ModuleDefinition {
    Name("TimoWellbeing")

    Events(LiveService.STOP, LiveService.TICK)

    OnCreate {
      LiveService.listener = { event -> sendEvent(event, emptyMap<String, Any>()) }
    }

    OnDestroy {
      LiveService.listener = null
      appContext.reactContext?.let { LiveService.stop(it) }
    }

    AsyncFunction("startLiveNotice") { kind: String, title: String, body: String, stop: String, promise: Promise ->
      LiveService.start(
        context,
        kind,
        title,
        body,
        stop,
        onStarted = { promise.resolve() },
        onFailure = { error -> promise.reject("LIVE_NOTICE_FAILED", error.message, error) },
      )
    }

    AsyncFunction("stopLiveNotice") {
      LiveService.stop(context)
    }

    // A parent's touch during a screen share the child allowed.
    AsyncFunction("remoteInput") { json: String ->
      UninstallWatchService.remoteInput(org.json.JSONObject(json))
    }

    AsyncFunction("takeLiveAnswer") { sessionId: String ->
      LiveAsk.take(context, sessionId)
    }

    AsyncFunction("getCapabilities") {
      mapOf(
        "usageAccess" to Permissions.usageAccess(context),
        "overlay" to android.provider.Settings.canDrawOverlays(context),
        "exactAlarms" to Permissions.exactAlarms(context),
        "batteryUnrestricted" to Permissions.batteryUnrestricted(context),
        "deviceAdmin" to Permissions.deviceAdmin(context),
        "deviceOwner" to Guard.deviceOwner(context),
        "uninstallWatch" to UninstallWatchService.enabled(context),
        "uninstallBlocked" to Guard.uninstallBlocked(context),
        "servicesProtected" to Guard.servicesProtected(context),
        "wholePhoneLimitActive" to Guard.wholePhoneLimitActive(context),
        "guard" to Store(context).guardEnabled,
        "monitoring" to Store(context).enabled,
        "monitoringConfigured" to Store(context).monitoringConfigured,
      )
    }

    AsyncFunction("requestPermission") { kind: String ->
      Permissions.request(appContext.currentActivity ?: context, kind)
    }

    AsyncFunction("setRules") { json: String ->
      // Refuse a malformed payload here rather than silently stop enforcing.
      Rules.parse(json)
      Store(context).rulesJson = json
      MonitorService.reconcile(context)
    }

    AsyncFunction("setMonitoring") { enabled: Boolean ->
      Store(context).let { store ->
        store.enabled = enabled
        store.monitoringConfigured = true
      }
      MonitorService.reconcile(context)
    }

    // Used for sign-out cleanup; it must not count as the user's choice for
    // the default-on protection switch.
    AsyncFunction("setMonitoringSilently") { enabled: Boolean ->
      Store(context).enabled = enabled
      MonitorService.reconcile(context)
    }

    AsyncFunction("setGuard") { enabled: Boolean, texts: String ->
      val store = Store(context)
      store.guardTexts = texts
      store.guardEnabled = enabled
      Guard.enforceUninstallProtection(context)
      MonitorService.reconcile(context)
    }

    // The backend has consumed a parent-authorized, device-bound, one-time grant.
    AsyncFunction("requestAuthorizedRemoval") {
      Guard.requestAuthorizedRemoval(appContext.currentActivity ?: context)
    }

    // The server has accepted the parent's password.
    AsyncFunction("removeWithParentApproval") {
      Guard.removeWithParentApproval(appContext.currentActivity ?: context)
    }

    // The server has accepted the parent's password.
    AsyncFunction("allowSettingsChange") {
      Guard.allowSettingsChange(context)
    }

    AsyncFunction("getInstalledApps") {
      InstalledApps.list(context)
    }

    AsyncFunction("getUsage") { startMs: Double, endMs: Double ->
      if (!Permissions.usageAccess(context)) {
        emptyList()
      } else {
        UsageReader(context).read(startMs.toLong(), endMs.toLong()).byPackage.map { (name, usage) ->
          mapOf("packageName" to name, "totalMs" to usage.totalMs.toDouble(), "launches" to usage.launches)
        }
      }
    }

    AsyncFunction("setHeartbeat") { url: String, deviceId: String, token: String ->
      Heartbeat.configure(context, url, deviceId, token)
    }

    AsyncFunction("heartbeatDevice") {
      Store(context).heartbeat?.let { org.json.JSONObject(it).optString("deviceId") }.orEmpty()
    }

    AsyncFunction("setSpeechSchedule") { group: String, json: String ->
      SpeechSchedule.set(context, group, json)
    }

    AsyncFunction("speak") { text: String, language: String, promise: Promise ->
      Speaker.say(context, text, language, alarm = false, delayMs = 1200) { result -> promise.resolve(result) }
    }

    AsyncFunction("announce") { key: String, text: String, urgent: Boolean ->
      Announcer.say(context, key, text, urgent)
    }

    AsyncFunction("setNotificationSound") { sound: String, channels: String ->
      Store(context).let { store ->
        store.notificationSound = sound
        store.notificationChannels = channels
      }
      if (sound == "voice") BuiltInVoice.prepare(context)
    }

    AsyncFunction("playSound") { id: String ->
      Sounds.play(context, id)
    }

    // The server has accepted the parent's password: lifts the whole-phone lock for a while.
    AsyncFunction("unlockPhone") { minutes: Int ->
      Store(context).phoneUnlockedUntil = System.currentTimeMillis() + minutes * 60_000L
    }

    // Where a missing voice is downloaded or another speech engine chosen.
    AsyncFunction("openVoiceSettings") {
      val intent = android.content.Intent("com.android.settings.TTS_SETTINGS")
        .addFlags(android.content.Intent.FLAG_ACTIVITY_NEW_TASK)
      runCatching { context.startActivity(intent) }.onFailure {
        context.startActivity(
          android.content.Intent(android.provider.Settings.ACTION_SETTINGS)
            .addFlags(android.content.Intent.FLAG_ACTIVITY_NEW_TASK),
        )
      }
    }

    AsyncFunction("appVersionCode") {
      ApkUpdate.versionCode(context)
    }

    // A download takes minutes, and would hold up every other call if it ran on the module's own queue.
    AsyncFunction("downloadApk") { url: String, sha256: String, promise: Promise ->
      val app = context.applicationContext
      Thread {
        runCatching { ApkUpdate.download(app, url, sha256) }
          .onSuccess { promise.resolve(it) }
          .onFailure { promise.reject("APK_DOWNLOAD_FAILED", it.message, it) }
      }.start()
    }

    AsyncFunction("installApk") { path: String ->
      ApkUpdate.install(context, path)
    }

    AsyncFunction("drainExceptions") {
      Store(context).drain()
    }
  }
}
