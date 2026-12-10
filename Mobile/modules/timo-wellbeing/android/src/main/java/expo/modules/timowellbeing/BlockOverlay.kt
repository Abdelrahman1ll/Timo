package expo.modules.timowellbeing

import android.content.Context
import android.content.Intent
import android.graphics.Color
import android.graphics.PixelFormat
import android.graphics.drawable.GradientDrawable
import android.os.Build
import android.provider.Settings
import android.view.Gravity
import android.view.View
import android.view.WindowManager
import android.widget.Button
import android.widget.LinearLayout
import android.widget.TextView

data class Block(
  val key: String,
  val title: String,
  val body: String,
  val homeLabel: String,
  val extraLabel: String?,
  val onExtra: () -> Unit,
  /** What the main button does instead of going to the home screen. */
  val onHome: (() -> Unit)? = null,
)

/** A full-screen window drawn over a blocked app. Needs "Display over other apps". */
class BlockOverlay(private val context: Context) {
  private val windows = context.getSystemService(Context.WINDOW_SERVICE) as WindowManager
  private var view: View? = null
  private var shownKey: String? = null

  val allowed: Boolean get() = Settings.canDrawOverlays(context)
  fun isShowing(key: String) = shownKey == key

  fun show(block: Block) {
    if (shownKey == block.key) return
    hide()
    val type = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
      WindowManager.LayoutParams.TYPE_APPLICATION_OVERLAY
    } else {
      @Suppress("DEPRECATION")
      WindowManager.LayoutParams.TYPE_PHONE
    }
    val params = WindowManager.LayoutParams(
      WindowManager.LayoutParams.MATCH_PARENT,
      WindowManager.LayoutParams.MATCH_PARENT,
      type,
      WindowManager.LayoutParams.FLAG_LAYOUT_IN_SCREEN,
      PixelFormat.OPAQUE,
    )
    val content = build(block)
    windows.addView(content, params)
    view = content
    shownKey = block.key
    sendHome()
  }

  fun hide() {
    view?.let { windows.removeView(it) }
    view = null
    shownKey = null
  }

  private fun dp(value: Int) = (value * context.resources.displayMetrics.density).toInt()

  private fun build(block: Block): View {
    val root = LinearLayout(context).apply {
      orientation = LinearLayout.VERTICAL
      gravity = Gravity.CENTER
      setPadding(dp(32), dp(32), dp(32), dp(32))
      background = GradientDrawable(
        GradientDrawable.Orientation.TL_BR,
        intArrayOf(Color.parseColor("#0B1B3B"), Color.parseColor("#2563EB")),
      )
    }
    fun text(value: String, size: Float, bottom: Int) = TextView(context).apply {
      text = value
      textSize = size
      gravity = Gravity.CENTER
      textDirection = View.TEXT_DIRECTION_FIRST_STRONG
      setTextColor(Color.WHITE)
      setPadding(0, 0, 0, dp(bottom))
    }
    fun button(label: String, filled: Boolean, action: () -> Unit) = Button(context).apply {
      text = label
      isAllCaps = false
      setTextColor(if (filled) Color.parseColor("#1E3A8A") else Color.WHITE)
      background = GradientDrawable().apply {
        cornerRadius = dp(28).toFloat()
        if (filled) setColor(Color.WHITE) else setStroke(dp(1), Color.WHITE)
      }
      setOnClickListener { action() }
      layoutParams = LinearLayout.LayoutParams(LinearLayout.LayoutParams.MATCH_PARENT, dp(56)).apply { topMargin = dp(12) }
    }
    root.addView(text(block.title, 26f, 12))
    root.addView(text(block.body, 16f, 24))
    root.addView(button(block.homeLabel, true) {
      val action = block.onHome ?: return@button goHome()
      action()
      hide()
    })
    block.extraLabel?.let { label ->
      root.addView(button(label, false) {
        block.onExtra()
        hide()
      })
    }
    return root
  }

  fun sendHome() {
    context.startActivity(
      Intent(Intent.ACTION_MAIN).addCategory(Intent.CATEGORY_HOME).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK),
    )
  }

  private fun goHome() {
    sendHome()
    hide()
  }
}
