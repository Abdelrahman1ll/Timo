package expo.modules.timowellbeing

import android.app.ActivityManager
import android.content.Context
import android.content.Intent
import android.graphics.Color
import android.graphics.PixelFormat
import android.graphics.drawable.GradientDrawable
import android.os.Build
import android.os.Handler
import android.os.Looper
import android.provider.Settings
import android.util.Log
import android.view.Gravity
import android.view.View
import android.view.WindowManager
import android.widget.Button
import android.widget.LinearLayout
import android.widget.TextView
import org.json.JSONObject

/**
 * A parent's request for a live viewing, shown to the child over whatever they are doing.
 * Either button opens Timo, which carries the answer out. Without "Display over other apps"
 * only the notification appears.
 */
object LiveAsk {
  private val handler = Handler(Looper.getMainLooper())
  private var view: View? = null
  private val expire = Runnable { remove() }

  fun show(context: Context, data: JSONObject) {
    val app = context.applicationContext
    val sessionId = data.optString("sessionId")
    // With Timo already on screen, its own card asks.
    if (sessionId.isEmpty() || !Settings.canDrawOverlays(app) || onScreen()) return
    handler.post {
      remove()
      val type = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
        WindowManager.LayoutParams.TYPE_APPLICATION_OVERLAY
      } else {
        @Suppress("DEPRECATION")
        WindowManager.LayoutParams.TYPE_PHONE
      }
      val params = WindowManager.LayoutParams(
        WindowManager.LayoutParams.MATCH_PARENT,
        WindowManager.LayoutParams.WRAP_CONTENT,
        type,
        // The app underneath keeps the keyboard and every touch outside the card.
        WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE,
        PixelFormat.TRANSLUCENT,
      ).apply {
        gravity = Gravity.TOP
        y = (48 * app.resources.displayMetrics.density).toInt()
      }
      val card = build(app, data, sessionId)
      runCatching { windows(app).addView(card, params) }
        .onSuccess {
          view = card
          handler.postDelayed(expire, ANSWER_MS)
        }
        .onFailure { Log.w("TimoWellbeing", "Could not show the live request", it) }
    }
  }

  /** Closes the window and returns "allow", "decline", or "" if the child tapped neither for this request. */
  @Synchronized
  fun take(context: Context, sessionId: String): String {
    handler.post { remove() }
    val store = Store(context)
    val saved = store.liveAnswer?.let { runCatching { JSONObject(it) }.getOrNull() } ?: return ""
    store.liveAnswer = null
    return if (saved.optString("sessionId") == sessionId) saved.optString("answer") else ""
  }

  private fun onScreen(): Boolean {
    val state = ActivityManager.RunningAppProcessInfo()
    ActivityManager.getMyMemoryState(state)
    return state.importance == ActivityManager.RunningAppProcessInfo.IMPORTANCE_FOREGROUND
  }

  private fun windows(context: Context) = context.getSystemService(Context.WINDOW_SERVICE) as WindowManager

  private fun remove() {
    handler.removeCallbacks(expire)
    view?.let { shown -> runCatching { windows(shown.context).removeView(shown) } }
    view = null
  }

  private fun answer(context: Context, sessionId: String, answer: String) {
    Store(context).liveAnswer = JSONObject().put("sessionId", sessionId).put("answer", answer).toString()
    remove()
    // Allowed from the background because the app may draw over other apps.
    context.packageManager.getLaunchIntentForPackage(context.packageName)?.let {
      context.startActivity(it.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))
    }
  }

  private fun build(context: Context, data: JSONObject, sessionId: String): View {
    fun dp(value: Int) = (value * context.resources.displayMetrics.density).toInt()
    val card = LinearLayout(context).apply {
      orientation = LinearLayout.VERTICAL
      setPadding(dp(20), dp(20), dp(20), dp(20))
      background = GradientDrawable(
        GradientDrawable.Orientation.TL_BR,
        intArrayOf(Color.parseColor("#0B1B3B"), Color.parseColor("#2563EB")),
      ).apply { cornerRadius = dp(20).toFloat() }
    }
    fun text(value: String, size: Float) = TextView(context).apply {
      text = value
      textSize = size
      gravity = Gravity.CENTER
      textDirection = View.TEXT_DIRECTION_FIRST_STRONG
      setTextColor(Color.WHITE)
      setPadding(0, 0, 0, dp(8))
    }
    fun button(label: String, filled: Boolean, value: String) = Button(context).apply {
      text = label
      isAllCaps = false
      setTextColor(if (filled) Color.parseColor("#1E3A8A") else Color.WHITE)
      background = GradientDrawable().apply {
        cornerRadius = dp(24).toFloat()
        if (filled) setColor(Color.WHITE) else setStroke(dp(1), Color.WHITE)
      }
      setOnClickListener { answer(context, sessionId, value) }
      layoutParams = LinearLayout.LayoutParams(LinearLayout.LayoutParams.MATCH_PARENT, dp(48)).apply { topMargin = dp(8) }
    }
    card.addView(text(data.optString("title"), 20f))
    card.addView(text(data.optString("ask"), 16f))
    card.addView(button(data.optString("allow"), true, "allow"))
    card.addView(button(data.optString("decline"), false, "decline"))
    // The margin around the card.
    return LinearLayout(context).apply {
      setPadding(dp(12), 0, dp(12), 0)
      addView(card, LinearLayout.LayoutParams(LinearLayout.LayoutParams.MATCH_PARENT, LinearLayout.LayoutParams.WRAP_CONTENT))
    }
  }

  /** As long as the server waits for an answer. */
  private const val ANSWER_MS = 120_000L
}
