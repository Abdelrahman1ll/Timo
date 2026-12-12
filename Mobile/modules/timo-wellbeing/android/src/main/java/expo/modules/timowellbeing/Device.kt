package expo.modules.timowellbeing

import android.annotation.SuppressLint
import android.app.AlarmManager
import android.app.AppOpsManager
import android.app.admin.DevicePolicyManager
import android.content.Context
import android.content.Intent
import android.content.pm.ApplicationInfo
import android.graphics.Bitmap
import android.graphics.Canvas
import android.graphics.drawable.Drawable
import android.net.Uri
import android.os.Build
import android.os.PowerManager
import android.os.Process
import android.provider.Settings
import android.util.Base64
import java.io.ByteArrayOutputStream

object Permissions {
  fun usageAccess(context: Context): Boolean {
    val ops = context.getSystemService(Context.APP_OPS_SERVICE) as AppOpsManager
    val mode = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
      ops.unsafeCheckOpNoThrow(AppOpsManager.OPSTR_GET_USAGE_STATS, Process.myUid(), context.packageName)
    } else {
      @Suppress("DEPRECATION")
      ops.checkOpNoThrow(AppOpsManager.OPSTR_GET_USAGE_STATS, Process.myUid(), context.packageName)
    }
    return mode == AppOpsManager.MODE_ALLOWED
  }

  fun deviceAdmin(context: Context): Boolean = Guard.adminActive(context)

  fun exactAlarms(context: Context): Boolean =
    Build.VERSION.SDK_INT < Build.VERSION_CODES.S ||
      (context.getSystemService(Context.ALARM_SERVICE) as AlarmManager).canScheduleExactAlarms()

  fun batteryUnrestricted(context: Context): Boolean =
    (context.getSystemService(Context.POWER_SERVICE) as PowerManager).isIgnoringBatteryOptimizations(context.packageName)

  /** Opens the system screen where the user grants the permission; none can be granted in-app. */
  @SuppressLint("BatteryLife", "InlinedApi")
  fun request(context: Context, kind: String) {
    val own = Uri.parse("package:${context.packageName}")
    val intent = when (kind) {
      "usageAccess" -> Intent(Settings.ACTION_USAGE_ACCESS_SETTINGS)
      "overlay" -> Intent(Settings.ACTION_MANAGE_OVERLAY_PERMISSION, own)
      "exactAlarms" -> if (exactAlarms(context)) return else Intent(Settings.ACTION_REQUEST_SCHEDULE_EXACT_ALARM, own)
      "batteryUnrestricted" -> Intent(Settings.ACTION_REQUEST_IGNORE_BATTERY_OPTIMIZATIONS, own)
      "uninstallWatch" -> Intent(Settings.ACTION_ACCESSIBILITY_SETTINGS)
      "deviceAdmin" -> if (deviceAdmin(context)) return else {
        Intent(DevicePolicyManager.ACTION_ADD_DEVICE_ADMIN)
          .putExtra(DevicePolicyManager.EXTRA_DEVICE_ADMIN, Guard.component(context))
          .putExtra(DevicePolicyManager.EXTRA_ADD_EXPLANATION, Store(context).guardText("explain"))
      }
      else -> throw IllegalArgumentException("Unknown permission: $kind")
    }
    val resolved = if (intent.resolveActivity(context.packageManager) != null) {
      intent
    } else {
      Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, own)
    }
    if (context !is android.app.Activity) {
      resolved.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
    }
    // This is invoked while Timo is in the foreground. Huawei's settings app
    // immediately closes DeviceAdminAdd when it is launched as a separate new
    // task, so keep it in the caller's task when an Activity is available.
    context.startActivity(resolved)
  }
}

object InstalledApps {
  private const val ICON_PX = 96

  fun list(context: Context): List<Map<String, Any?>> {
    val manager = context.packageManager
    val launcher = Intent(Intent.ACTION_MAIN).addCategory(Intent.CATEGORY_LAUNCHER)
    return manager.queryIntentActivities(launcher, 0)
      .distinctBy { it.activityInfo.packageName }
      .filter { it.activityInfo.packageName != context.packageName }
      .map { info ->
        mapOf(
          "packageName" to info.activityInfo.packageName,
          "label" to info.loadLabel(manager).toString(),
          "category" to category(info.activityInfo.applicationInfo),
          "isSystem" to isSystem(info.activityInfo.applicationInfo),
          "icon" to runCatching { encode(info.loadIcon(manager)) }.getOrNull(),
        )
      }
  }

  private fun category(info: ApplicationInfo): String? {
    if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) return null
    return when (info.category) {
      ApplicationInfo.CATEGORY_GAME -> "Games"
      ApplicationInfo.CATEGORY_SOCIAL -> "Social Media"
      ApplicationInfo.CATEGORY_AUDIO, ApplicationInfo.CATEGORY_VIDEO -> "Entertainment"
      ApplicationInfo.CATEGORY_PRODUCTIVITY -> "Productivity"
      else -> null
    }
  }

  /** Built into the device image (including a system app updated from a store). */
  private fun isSystem(info: ApplicationInfo): Boolean =
    info.flags and (ApplicationInfo.FLAG_SYSTEM or ApplicationInfo.FLAG_UPDATED_SYSTEM_APP) != 0

  private fun encode(drawable: Drawable): String {
    val bitmap = Bitmap.createBitmap(ICON_PX, ICON_PX, Bitmap.Config.ARGB_8888)
    drawable.setBounds(0, 0, ICON_PX, ICON_PX)
    drawable.draw(Canvas(bitmap))
    val bytes = ByteArrayOutputStream()
    bitmap.compress(Bitmap.CompressFormat.PNG, 100, bytes)
    bitmap.recycle()
    return Base64.encodeToString(bytes.toByteArray(), Base64.NO_WRAP)
  }
}
