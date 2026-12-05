package expo.modules.timowellbeing

import android.content.Context
import expo.modules.kotlin.exception.Exceptions
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

class TimoWellbeingModule : Module() {
  private val context: Context
    get() = appContext.reactContext ?: throw Exceptions.ReactContextLost()

  override fun definition() = ModuleDefinition {
    Name("TimoWellbeing")

    AsyncFunction("getCapabilities") {
      mapOf(
        "usageAccess" to Permissions.usageAccess(context),
        "overlay" to android.provider.Settings.canDrawOverlays(context),
        "exactAlarms" to Permissions.exactAlarms(context),
        "batteryUnrestricted" to Permissions.batteryUnrestricted(context),
        "monitoring" to Store(context).enabled,
      )
    }

    AsyncFunction("requestPermission") { kind: String ->
      Permissions.request(context, kind)
    }

    AsyncFunction("setRules") { json: String ->
      // Refuse a malformed payload here rather than silently stop enforcing.
      Rules.parse(json)
      Store(context).rulesJson = json
      MonitorService.reconcile(context)
    }

    AsyncFunction("setMonitoring") { enabled: Boolean ->
      Store(context).enabled = enabled
      MonitorService.reconcile(context)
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

    AsyncFunction("drainExceptions") {
      Store(context).drain()
    }
  }
}
