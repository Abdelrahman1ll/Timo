package expo.modules.timowellbeing

import android.app.Activity
import android.app.admin.DevicePolicyManager
import android.content.Intent
import android.os.Bundle

class ProvisioningActivity : Activity() {
  override fun onCreate(savedInstanceState: Bundle?) {
    super.onCreate(savedInstanceState)

    when (intent.action) {
      DevicePolicyManager.ACTION_GET_PROVISIONING_MODE -> {
        setResult(
          RESULT_OK,
          Intent().putExtra(
            DevicePolicyManager.EXTRA_PROVISIONING_MODE,
            DevicePolicyManager.PROVISIONING_MODE_FULLY_MANAGED_DEVICE,
          ),
        )
      }

      DevicePolicyManager.ACTION_ADMIN_POLICY_COMPLIANCE -> {
        if (!Guard.deviceOwner(this)) {
          setResult(RESULT_CANCELED)
        } else {
          Store(this).guardEnabled = true
          Guard.enforceUninstallProtection(this)
          setResult(RESULT_OK)
        }
      }

      else -> setResult(RESULT_CANCELED)
    }

    finish()
  }
}
