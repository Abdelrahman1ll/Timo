package expo.modules.timowellbeing

import android.app.PendingIntent
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.content.pm.PackageInstaller
import android.net.Uri
import android.os.Build
import android.provider.Settings
import android.util.Log
import java.io.File
import java.net.HttpURLConnection
import java.net.URL
import java.security.MessageDigest

/** Downloads a new version of Timo and hands it to Android to install over this one. */
object ApkUpdate {
  private const val TAG = "TimoWellbeing"
  private const val TIMEOUT_MS = 30_000

  @Suppress("DEPRECATION")
  fun versionCode(context: Context): Int {
    val info = context.packageManager.getPackageInfo(context.packageName, 0)
    return if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) info.longVersionCode.toInt() else info.versionCode
  }

  /** Returns the path of the file. One that was already downloaded and is whole is not fetched again. */
  @Synchronized
  fun download(context: Context, url: String, sha256: String): String {
    val folder = File(context.cacheDir, "updates").apply { mkdirs() }
    val file = File(folder, "$sha256.apk")
    if (file.exists() && hash(file) == sha256) return file.path
    // Earlier versions are of no further use.
    folder.listFiles()?.forEach { it.delete() }

    val part = File(folder, "$sha256.part")
    val connection = URL(url).openConnection() as HttpURLConnection
    try {
      connection.connectTimeout = TIMEOUT_MS
      connection.readTimeout = TIMEOUT_MS
      if (connection.responseCode != 200) throw IllegalStateException("The server answered ${connection.responseCode}")
      connection.inputStream.use { input -> part.outputStream().use { input.copyTo(it, 64 * 1024) } }
    } finally {
      connection.disconnect()
    }
    if (hash(part) != sha256) {
      part.delete()
      throw IllegalStateException("The download is damaged")
    }
    if (!part.renameTo(file)) throw IllegalStateException("The download could not be saved")
    return file.path
  }

  /**
   * A Device Owner installs without asking. Otherwise Android shows its own confirmation, after the
   * person has once allowed Timo to install apps; "needsPermission" means that screen was opened instead.
   */
  fun install(context: Context, path: String): String {
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O && !Guard.deviceOwner(context) &&
      !context.packageManager.canRequestPackageInstalls()
    ) {
      context.startActivity(
        Intent(Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES, Uri.parse("package:${context.packageName}"))
          .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK),
      )
      return "needsPermission"
    }

    val file = File(path)
    val installer = context.packageManager.packageInstaller
    val params = PackageInstaller.SessionParams(PackageInstaller.SessionParams.MODE_FULL_INSTALL)
    params.setAppPackageName(context.packageName)
    val id = installer.createSession(params)
    try {
      installer.openSession(id).use { session ->
        session.openWrite("timo.apk", 0, file.length()).use { output ->
          file.inputStream().use { it.copyTo(output, 64 * 1024) }
          session.fsync(output)
        }
        // Android writes its answer into this intent, so it has to be mutable.
        val flags = PendingIntent.FLAG_UPDATE_CURRENT or
          (if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) PendingIntent.FLAG_MUTABLE else 0)
        val answer = PendingIntent.getBroadcast(context, id, Intent(context, ApkInstallReceiver::class.java), flags)
        session.commit(answer.intentSender)
      }
    } catch (error: Exception) {
      Log.w(TAG, "Could not install the update", error)
      runCatching { installer.abandonSession(id) }
      throw error
    }
    return "started"
  }

  private fun hash(file: File): String {
    val digest = MessageDigest.getInstance("SHA-256")
    file.inputStream().use { input ->
      val buffer = ByteArray(64 * 1024)
      while (true) {
        val read = input.read(buffer)
        if (read < 0) break
        digest.update(buffer, 0, read)
      }
    }
    return digest.digest().joinToString("") { "%02x".format(it) }
  }
}

/** Android's answer to an install: usually a request to show the person its confirmation screen. */
class ApkInstallReceiver : BroadcastReceiver() {
  @Suppress("DEPRECATION")
  override fun onReceive(context: Context, intent: Intent) {
    val status = intent.getIntExtra(PackageInstaller.EXTRA_STATUS, PackageInstaller.STATUS_FAILURE)
    if (status == PackageInstaller.STATUS_PENDING_USER_ACTION) {
      val confirm = intent.getParcelableExtra<Intent>(Intent.EXTRA_INTENT) ?: return
      runCatching { context.startActivity(confirm.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)) }
        .onFailure { Log.w("TimoWellbeing", "Could not show the install confirmation", it) }
    } else if (status != PackageInstaller.STATUS_SUCCESS) {
      Log.w("TimoWellbeing", "Update not installed: ${intent.getStringExtra(PackageInstaller.EXTRA_STATUS_MESSAGE)}")
    }
  }
}
