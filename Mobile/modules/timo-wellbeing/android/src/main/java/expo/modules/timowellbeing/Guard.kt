package expo.modules.timowellbeing

import android.app.admin.DeviceAdminReceiver
import android.app.admin.DevicePolicyManager
import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.net.Uri

/**
 * While this app is an active device administrator the system refuses to uninstall it. Switching that off
 * happens on a system screen, which [Enforcer] covers with a password prompt for the parent.
 */
class GuardAdminReceiver : DeviceAdminReceiver() {
  override fun onDisableRequested(context: Context, intent: Intent): CharSequence? =
    Store(context).guardText("warning")
}

object Guard {
  /** Shown to the user instead of the system screen: how long the parent has once the password is right. */
  const val UNLOCK_MINUTES = 5

  fun component(context: Context) = ComponentName(context, GuardAdminReceiver::class.java)

  fun adminActive(context: Context): Boolean =
    (context.getSystemService(Context.DEVICE_POLICY_SERVICE) as DevicePolicyManager).isAdminActive(component(context))

  /**
   * Only device-administrator settings can remove Timo's protection. Android
   * does not reveal the target package on installer screens, so monitoring them
   * would also block removal of unrelated apps.
   */
  fun isRemovalScreen(packageName: String?, className: String?): Boolean {
    if (packageName == null || className == null) return false
    return packageName.contains("settings", ignoreCase = true) && className.contains("DeviceAdmin", ignoreCase = true)
  }

  /** Brings this app forward on the screen where the parent types the password. */
  fun openPasswordScreen(context: Context) {
    val intent = Intent(Intent.ACTION_VIEW, Uri.parse("timo://uninstall-guard"))
      .setPackage(context.packageName)
      .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
    context.startActivity(intent)
  }
}
