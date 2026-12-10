package expo.modules.timowellbeing

import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent

/** Limits keep applying after a restart or an app update, from the last synced rules. */
class BootReceiver : BroadcastReceiver() {
  override fun onReceive(context: Context, intent: Intent) {
    val handled = intent.action == Intent.ACTION_BOOT_COMPLETED || intent.action == Intent.ACTION_MY_PACKAGE_REPLACED
    if (!handled) return
    SpeechSchedule.restore(context)
    Heartbeat.schedule(context)
    MonitorService.reconcile(context)
  }
}
