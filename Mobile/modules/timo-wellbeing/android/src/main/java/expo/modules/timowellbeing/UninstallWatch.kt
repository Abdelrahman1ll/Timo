package expo.modules.timowellbeing

import android.accessibilityservice.AccessibilityService
import android.accessibilityservice.GestureDescription
import android.graphics.Path
import android.os.Build
import android.util.DisplayMetrics
import android.view.WindowManager
import org.json.JSONObject
import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.net.Uri
import android.os.SystemClock
import android.provider.Settings
import android.view.accessibility.AccessibilityEvent
import android.view.accessibility.AccessibilityNodeInfo

/**
 * Covers only the ways of removing Timo itself. Usage access names the app in front, not the app
 * an uninstall dialog is about, so this reads the words on system screens: a screen is closed only
 * when it names Timo and offers to remove it. Every other app is removed as usual.
 * Nothing it reads is stored or sent.
 */
class UninstallWatchService : AccessibilityService() {
  private var connectedAt = 0L
  private var actedAt = 0L

  override fun onServiceConnected() {
    super.onServiceConnected()
    instance = this
    connectedAt = SystemClock.elapsedRealtime()
  }

  override fun onInterrupt() = Unit

  override fun onDestroy() {
    if (instance === this) instance = null
    super.onDestroy()
  }

  /**
   * Plays one touch a parent made while watching this screen, which the child allowed.
   * Places are fractions of the screen, so the two phones may differ in size.
   */
  private fun perform(input: JSONObject): Boolean {
    when (input.optString("t")) {
      "back" -> return performGlobalAction(GLOBAL_ACTION_BACK)
      "home" -> return performGlobalAction(GLOBAL_ACTION_HOME)
      "recents" -> return performGlobalAction(GLOBAL_ACTION_RECENTS)
      "touch" -> Unit
      else -> return false
    }
    if (Build.VERSION.SDK_INT < Build.VERSION_CODES.N) return false
    val size = DisplayMetrics()
    @Suppress("DEPRECATION")
    (getSystemService(Context.WINDOW_SERVICE) as WindowManager).defaultDisplay.getRealMetrics(size)
    fun across(key: String) = (input.optDouble(key, 0.0).coerceIn(0.0, 1.0) * (size.widthPixels - 1)).toFloat()
    fun down(key: String) = (input.optDouble(key, 0.0).coerceIn(0.0, 1.0) * (size.heightPixels - 1)).toFloat()
    val path = Path().apply {
      moveTo(across("x1"), down("y1"))
      lineTo(across("x2"), down("y2"))
    }
    val stroke = GestureDescription.StrokeDescription(path, 0, input.optLong("ms", 60).coerceIn(30, 2000))
    return dispatchGesture(GestureDescription.Builder().addStroke(stroke).build(), null, null)
  }

  override fun onAccessibilityEvent(event: AccessibilityEvent?) {
    val packageName = event?.packageName?.toString() ?: return
    if (!Store(this).guardEnabled || Guard.deviceOwner(this) || Guard.removalAllowed(this)) return
    val now = SystemClock.elapsedRealtime()
    if (now - actedAt < QUIET_MS) return
    val root = rootInActiveWindow ?: return
    val texts = mutableListOf<String>()
    collect(root, texts)
    // The person has only just switched this service on and is still looking at its own page.
    val settling = now - connectedAt < SETTLE_MS
    val label = applicationInfo.loadLabel(packageManager).toString()
    val serviceLabel = getString(R.string.timo_uninstall_watch_label)
    val attempt = UninstallScreens.threat(packageName, texts, label, serviceLabel, settling) ?: return
    actedAt = now
    // The parent hears of it now; Timo then asks for their password.
    Heartbeat.report(this, attempt)
    performGlobalAction(GLOBAL_ACTION_HOME)
    startActivity(
      Intent(Intent.ACTION_VIEW, Uri.parse("timo://uninstall-guard"))
        .setPackage(this.packageName)
        .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK),
    )
  }

  private fun collect(node: AccessibilityNodeInfo, into: MutableList<String>) {
    if (into.size >= MAX_TEXTS) return
    node.text?.toString()?.takeIf { it.isNotBlank() }?.let(into::add)
    node.contentDescription?.toString()?.takeIf { it.isNotBlank() }?.let(into::add)
    for (index in 0 until node.childCount) collect(node.getChild(index) ?: continue, into)
  }

  companion object {
    private const val QUIET_MS = 1500L
    private const val SETTLE_MS = 8000L
    private const val MAX_TEXTS = 200

    @Volatile
    private var instance: UninstallWatchService? = null

    /** False when the service is off, so the parent can be told why nothing moves. */
    fun remoteInput(input: JSONObject): Boolean = instance?.perform(input) ?: false

    fun enabled(context: Context): Boolean {
      val own = ComponentName(context, UninstallWatchService::class.java)
      return Settings.Secure.getString(context.contentResolver, Settings.Secure.ENABLED_ACCESSIBILITY_SERVICES)
        .orEmpty()
        .split(':')
        .any { ComponentName.unflattenFromString(it) == own }
    }
  }
}

/** Which system screens put Timo at risk, judged from their words alone. */
object UninstallScreens {
  private val REMOVAL = listOf(
    "uninstall", "deactivate", "force stop", "clear data", "clear storage", "remove app",
    "إلغاء التثبيت", "الغاء التثبيت", "إلغاء تثبيت", "الغاء تثبيت", "إزالة التثبيت", "ازالة التثبيت",
    "إلغاء التنشيط", "إلغاء تنشيط", "إيقاف إجباري", "فرض الإيقاف", "فرض الايقاف", "مسح البيانات", "محو البيانات",
  )
  /** The words that mean removing the app itself, rather than switching its protection off. */
  private val UNINSTALL = listOf(
    "uninstall", "remove app", "إلغاء التثبيت", "الغاء التثبيت", "إلغاء تثبيت", "الغاء تثبيت", "إزالة التثبيت", "ازالة التثبيت",
  )
  /** Too common to mean removal on a settings page, but plain on an uninstall box. */
  private val BOX_REMOVAL = listOf("remove", "delete", "حذف", "إزالة", "ازالة")
  /** A launcher's own "remove this app?" box holds a few lines; its home screen holds dozens. */
  private const val DIALOG_TEXTS = 12

  fun threatens(packageName: String, texts: List<String>, label: String, serviceLabel: String, settling: Boolean): Boolean =
    threat(packageName, texts, label, serviceLabel, settling) != null

  /** What the screen would do to Timo: remove it, or switch its protection off. Null when it is safe. */
  fun threat(packageName: String, texts: List<String>, label: String, serviceLabel: String, settling: Boolean): String? {
    val name = packageName.lowercase()
    val installer = name.contains("packageinstaller")
    val settings = name.contains("settings") || name.contains("securitycenter") || name.contains("systemmanager")
    val launcher = name.contains("launcher") || name.contains(".home")
    if (!installer && !settings && !launcher) return null
    // The page that switches this guard off.
    if (settings && !settling && texts.any { it.contains(serviceLabel, ignoreCase = true) }) return Heartbeat.ATTEMPT_PERMISSIONS
    if (launcher && texts.size > DIALOG_TEXTS) return null
    val named = Regex("(^|[^\\p{L}])${Regex.escape(label)}($|[^\\p{L}])", RegexOption.IGNORE_CASE)
    val words = if (settings) REMOVAL else REMOVAL + BOX_REMOVAL
    val threatened = texts.any(named::containsMatchIn) &&
      texts.any { text -> words.any { text.contains(it, ignoreCase = true) } }
    if (!threatened) return null
    val uninstall = !settings || texts.any { text -> UNINSTALL.any { text.contains(it, ignoreCase = true) } }
    return if (uninstall) Heartbeat.ATTEMPT_UNINSTALL else Heartbeat.ATTEMPT_PERMISSIONS
  }
}
