package expo.modules.timowellbeing

import android.app.admin.DeviceAdminReceiver
import android.app.admin.DevicePolicyManager
import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.os.Build
import android.os.Handler
import android.os.Looper
import android.telecom.TelecomManager
import android.os.UserManager
import android.util.Log

/**
 * A fully managed Device Owner blocks this package through Android policy. A regular Device Admin
 * cannot prevent its own deactivation and is not treated as uninstall protection.
 */
class GuardAdminReceiver : DeviceAdminReceiver() {
  override fun onEnabled(context: Context, intent: Intent) {
    super.onEnabled(context, intent)
    if (Guard.deviceOwner(context)) {
      Store(context).guardEnabled = true
      Guard.enforceUninstallProtection(context)
      MonitorService.reconcile(context)
    }
  }

  override fun onDisableRequested(context: Context, intent: Intent): CharSequence? =
    Store(context).guardText("warning")

  override fun onDisabled(context: Context, intent: Intent) {
    super.onDisabled(context, intent)
    MonitorService.reconcile(context)
  }
}

object Guard {
  private const val TAG = "TimoWellbeing"
  private val DEVICE_RESTRICTIONS = listOf(
    UserManager.DISALLOW_SAFE_BOOT,
    UserManager.DISALLOW_DEBUGGING_FEATURES,
    UserManager.DISALLOW_FACTORY_RESET,
  )

  fun component(context: Context) = ComponentName(context, GuardAdminReceiver::class.java)

  fun adminActive(context: Context): Boolean =
    (context.getSystemService(Context.DEVICE_POLICY_SERVICE) as DevicePolicyManager).isAdminActive(component(context))

  fun deviceOwner(context: Context): Boolean =
    (context.getSystemService(Context.DEVICE_POLICY_SERVICE) as DevicePolicyManager).isDeviceOwnerApp(context.packageName)

  fun uninstallBlocked(context: Context): Boolean {
    val policy = context.getSystemService(Context.DEVICE_POLICY_SERVICE) as DevicePolicyManager
    return policy.isDeviceOwnerApp(context.packageName) &&
      policy.isUninstallBlocked(component(context), context.packageName)
  }

  fun servicesProtected(context: Context): Boolean {
    val policy = context.getSystemService(Context.DEVICE_POLICY_SERVICE) as DevicePolicyManager
    if (!policy.isDeviceOwnerApp(context.packageName)) return false
    val restrictions = policy.getUserRestrictions(component(context))
    return DEVICE_RESTRICTIONS.all(restrictions::getBoolean)
  }

  fun wholePhoneLimitActive(context: Context): Boolean =
    deviceOwner(context) && Store(context).wholePhoneLimitActive

  /**
   * A Device Owner can suspend launchable apps without a network connection. Keep the system
   * launcher, phone, settings and Timo available; only restore packages this policy suspended.
   */
  fun enforceWholePhoneLimit(context: Context, active: Boolean) {
    val policy = context.getSystemService(Context.DEVICE_POLICY_SERVICE) as DevicePolicyManager
    val store = Store(context)
    if (!policy.isDeviceOwnerApp(context.packageName)) {
      store.wholePhoneLimitActive = false
      return
    }
    val admin = component(context)
    if (active && store.wholePhoneLimitActive) return
    if (!active) {
      val suspended = store.suspendedPackages
      if (suspended.isNotEmpty()) policy.setPackagesSuspended(admin, suspended.toTypedArray(), false)
      store.suspendedPackages = emptySet()
      store.wholePhoneLimitActive = false
      return
    }

    val telecom = context.getSystemService(Context.TELECOM_SERVICE) as TelecomManager
    val home = Intent(Intent.ACTION_MAIN).addCategory(Intent.CATEGORY_HOME)
    val launchers = Intent(Intent.ACTION_MAIN).addCategory(Intent.CATEGORY_LAUNCHER)
    val essential = context.packageManager.queryIntentActivities(home, 0).map { it.activityInfo.packageName }.toSet() +
      setOfNotNull(telecom.defaultDialerPackage, context.packageName, "com.android.settings", "com.android.systemui")
    val previouslySuspended = store.suspendedPackages
    val candidates = context.packageManager.queryIntentActivities(launchers, 0)
      .map { it.activityInfo.packageName }
      .distinct()
      .filter { it !in essential && it !in previouslySuspended && !policy.isPackageSuspended(admin, it) }
    val failed = if (candidates.isEmpty()) emptySet() else policy.setPackagesSuspended(admin, candidates.toTypedArray(), true).toSet()
    store.suspendedPackages = previouslySuspended + candidates.filterNot { it in failed }
    store.wholePhoneLimitActive = failed.isEmpty()
    if (failed.isNotEmpty()) Log.w(TAG, "Some launchable apps could not be suspended: ${failed.joinToString()}")
  }

  /** Only a fully managed Device Owner can enforce this restriction in Android itself. */
  fun enforceUninstallProtection(context: Context) {
    val policy = context.getSystemService(Context.DEVICE_POLICY_SERVICE) as DevicePolicyManager
    if (!policy.isDeviceOwnerApp(context.packageName)) return
    val store = Store(context)
    val blocked = store.guardEnabled
    if (policy.isUninstallBlocked(component(context), context.packageName) != blocked) {
      policy.setUninstallBlocked(component(context), context.packageName, blocked)
    }
    val restrictions = policy.getUserRestrictions(component(context))
    // Earlier versions set this, which stopped every app on the phone being uninstalled.
    if (restrictions.getBoolean(UserManager.DISALLOW_APPS_CONTROL)) {
      policy.clearUserRestriction(component(context), UserManager.DISALLOW_APPS_CONTROL)
    }
    protectFromForceStop(context, blocked)
    DEVICE_RESTRICTIONS.forEach { restriction ->
      val active = restrictions.getBoolean(restriction)
      if (active != blocked) {
        if (blocked) policy.addUserRestriction(component(context), restriction)
        else policy.clearUserRestriction(component(context), restriction)
      }
    }
  }

  /** Stops force-stop and clear-data for Timo alone. Device Owner only; Android 11 and later. */
  private fun protectFromForceStop(context: Context, protect: Boolean) {
    if (Build.VERSION.SDK_INT < Build.VERSION_CODES.R) return
    val policy = context.getSystemService(Context.DEVICE_POLICY_SERVICE) as DevicePolicyManager
    val packages = if (protect) listOf(context.packageName) else emptyList()
    if (policy.getUserControlDisabledPackages(component(context)) != packages) {
      policy.setUserControlDisabledPackages(component(context), packages)
    }
  }

  /**
   * The screens that turn off administrator access, which is what stops Android uninstalling Timo.
   * The uninstaller is deliberately not one of them: it cannot be told apart per app.
   */
  fun isAdminScreen(packageName: String?, className: String?): Boolean {
    if (packageName == null || className == null) return false
    val system = packageName.contains("settings") || packageName.contains("packageinstaller") ||
      packageName.contains("securitycenter") || packageName.contains("systemmanager")
    return system && className.contains("DeviceAdmin")
  }

  /** The screens that switch off what the removal guard needs: usage access and drawing over other apps. */
  fun isPermissionScreen(packageName: String?, className: String?): Boolean {
    if (packageName == null || className == null) return false
    return packageName.contains("settings") && (className.contains("UsageAccess") || className.contains("Overlay"))
  }

  /** Called after the server accepted the parent's password: opens those screens to the parent for a while. */
  fun allowSettingsChange(context: Context) {
    val store = Store(context)
    store.removalAllowedUntil = maxOf(store.removalAllowedUntil, System.currentTimeMillis() + SETTINGS_WINDOW_MS)
  }

  fun removalAllowed(context: Context): Boolean = System.currentTimeMillis() < Store(context).removalAllowedUntil

  /** Called after the server accepted the parent's password: gives up protection and asks Android to uninstall. */
  @Suppress("DEPRECATION")
  fun removeWithParentApproval(context: Context) {
    Store(context).removalAllowedUntil = System.currentTimeMillis() + REMOVAL_WINDOW_MS
    if (deviceOwner(context)) return requestAuthorizedRemoval(context)
    val policy = context.getSystemService(Context.DEVICE_POLICY_SERVICE) as DevicePolicyManager
    if (policy.isAdminActive(component(context))) policy.removeActiveAdmin(component(context))
    val uninstall = Intent(Intent.ACTION_DELETE, android.net.Uri.parse("package:${context.packageName}"))
    if (context !is android.app.Activity) uninstall.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
    // Giving up administrator access takes a moment, and Android refuses to uninstall until then.
    Handler(Looper.getMainLooper()).postDelayed({
      runCatching { context.startActivity(uninstall) }.onFailure { Log.w(TAG, "Could not open the uninstaller", it) }
    }, 1000)
  }

  private const val REMOVAL_WINDOW_MS = 5 * 60_000L
  private const val SETTINGS_WINDOW_MS = 2 * 60_000L

  /** Called only after the backend has consumed a parent-authorized, device-bound grant. */
  @Suppress("DEPRECATION")
  fun requestAuthorizedRemoval(context: Context) {
    val policy = context.getSystemService(Context.DEVICE_POLICY_SERVICE) as DevicePolicyManager
    if (!policy.isDeviceOwnerApp(context.packageName)) throw SecurityException("Timo is not the Device Owner")
    val activity = (context as? android.app.Activity)
      ?: throw IllegalStateException("Removal confirmation requires Timo to be in the foreground")
    val uninstallIntent = Intent(Intent.ACTION_DELETE, android.net.Uri.parse("package:${context.packageName}"))
    if (uninstallIntent.resolveActivity(context.packageManager) == null) {
      throw IllegalStateException("Android uninstall confirmation is unavailable")
    }
    enforceWholePhoneLimit(context, false)
    Store(context).guardEnabled = false
    policy.setUninstallBlocked(component(context), context.packageName, false)
    protectFromForceStop(context, false)
    (DEVICE_RESTRICTIONS + UserManager.DISALLOW_APPS_CONTROL)
      .forEach { policy.clearUserRestriction(component(context), it) }
    policy.clearDeviceOwnerApp(context.packageName)
    activity.startActivity(uninstallIntent)
  }
}
