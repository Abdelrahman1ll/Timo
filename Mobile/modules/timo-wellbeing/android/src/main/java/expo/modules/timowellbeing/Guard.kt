package expo.modules.timowellbeing

import android.app.admin.DeviceAdminReceiver
import android.app.admin.DevicePolicyManager
import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.os.UserManager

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
    return listOf(
      UserManager.DISALLOW_APPS_CONTROL,
      UserManager.DISALLOW_SAFE_BOOT,
      UserManager.DISALLOW_DEBUGGING_FEATURES,
      UserManager.DISALLOW_FACTORY_RESET,
    ).all(restrictions::getBoolean)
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
    listOf(
      UserManager.DISALLOW_APPS_CONTROL,
      UserManager.DISALLOW_SAFE_BOOT,
      UserManager.DISALLOW_DEBUGGING_FEATURES,
      UserManager.DISALLOW_FACTORY_RESET,
    ).forEach { restriction ->
      val active = restrictions.getBoolean(restriction)
      if (active != blocked) {
        if (blocked) policy.addUserRestriction(component(context), restriction)
        else policy.clearUserRestriction(component(context), restriction)
      }
    }
  }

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
    policy.setUninstallBlocked(component(context), context.packageName, false)
    listOf(
      UserManager.DISALLOW_APPS_CONTROL,
      UserManager.DISALLOW_SAFE_BOOT,
      UserManager.DISALLOW_DEBUGGING_FEATURES,
      UserManager.DISALLOW_FACTORY_RESET,
    ).forEach { policy.clearUserRestriction(component(context), it) }
    policy.clearDeviceOwnerApp(context.packageName)
    activity.startActivity(uninstallIntent)
  }
}
