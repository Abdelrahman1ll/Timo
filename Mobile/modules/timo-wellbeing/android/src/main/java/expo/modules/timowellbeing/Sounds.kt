package expo.modules.timowellbeing

import android.content.Context
import android.media.AudioAttributes
import android.media.AudioManager
import android.media.MediaPlayer
import android.media.RingtoneManager

/** Plays one of the notification sounds the settings offer, so it can be heard before it is chosen. */
object Sounds {
  private var player: MediaPlayer? = null

  fun play(context: Context, id: String): String {
    val audio = context.getSystemService(Context.AUDIO_SERVICE) as AudioManager
    if (audio.ringerMode != AudioManager.RINGER_MODE_NORMAL) return Speaker.SILENT
    val attributes = AudioAttributes.Builder()
      .setUsage(AudioAttributes.USAGE_NOTIFICATION)
      .setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION)
      .build()
    val tone = when (id) {
      "chime" -> R.raw.timo_chime
      "bell" -> R.raw.timo_bell
      "marimba" -> R.raw.timo_marimba
      else -> null
    }
    player?.release()
    player = null
    if (tone == null) {
      val uri = RingtoneManager.getDefaultUri(RingtoneManager.TYPE_NOTIFICATION)
      RingtoneManager.getRingtone(context, uri)?.apply { audioAttributes = attributes }?.play()
    } else {
      player = MediaPlayer.create(context, tone, attributes, audio.generateAudioSessionId())?.apply { start() }
    }
    return Speaker.SPOKEN
  }
}
