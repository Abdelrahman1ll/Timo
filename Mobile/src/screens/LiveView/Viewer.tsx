import { Mic, MicOff, Volume2, VolumeX } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';
import { webrtc } from '../../shared/live/peer';
import { space } from '../../shared/theme/tokens';
import { useTheme } from '../../shared/theme/useTheme';
import { AppText, Button } from '../../shared/ui/controls';
import { Card } from '../../shared/ui/layout';
import type { LiveViewModel } from './logic/useLiveView';

/** The viewing in progress. Sound plays by itself; only pictures need a surface. */
export function Viewer({ model }: { model: LiveViewModel }) {
  const { t } = useTranslation('liveView');
  const { colors } = useTheme();
  const { phase, kind, streamUrl, childOnline, facing, audioOn, hasAudio, micReady, micOn, elapsedSec } = model;
  const status = phase === 'live' ? t('live') : phase === 'connecting' ? t('connecting') : t('waiting');
  const picture = kind !== 'MICROPHONE' && streamUrl;
  const { RTCView } = picture ? webrtc() : { RTCView: null };
  return (
    <Card testID="live-viewer">
      <AppText variant="heading" tone={phase === 'live' ? 'coral' : 'primary'} testID="live-status">
        {status}
      </AppText>
      {phase === 'live' ? <AppText tone="muted" testID="live-duration">{`${String(Math.floor(elapsedSec / 60)).padStart(2, '0')}:${String(elapsedSec % 60).padStart(2, '0')}`}</AppText> : null}
      {phase === 'waiting' && !childOnline ? <AppText tone="muted">{t('childOffline')}</AppText> : null}
      {RTCView && picture ? (
        <RTCView
          testID="live-video"
          streamURL={picture}
          objectFit="contain"
          mirror={kind === 'CAMERA' && facing === 'front'}
          onDimensionsChange={model.onVideoFrame}
          style={styles.picture}
        />
      ) : null}
      {kind === 'MICROPHONE' && phase === 'live' ? (
        <View style={styles.sound}>
          <Mic size={40} color={colors.coral} />
          <AppText>{t('listening')}</AppText>
        </View>
      ) : null}
      {kind === 'CAMERA' && phase !== 'waiting' ? (
        <Button testID="live-turn" kind="secondary" label={t(facing === 'front' ? 'back' : 'front')} onPress={() => void model.turn()} />
      ) : null}
      {hasAudio ? (
        <Button
          testID="live-audio"
          kind="secondary"
          icon={audioOn ? Volume2 : VolumeX}
          label={t(audioOn ? 'audioOff' : 'audioOn')}
          onPress={model.toggleAudio}
        />
      ) : null}
      {kind === 'CAMERA' && micReady ? (
        <Button
          testID="live-mic"
          kind="secondary"
          icon={micOn ? Mic : MicOff}
          label={t(micOn ? 'micOff' : 'micOn')}
          onPress={model.toggleMic}
        />
      ) : null}
      <Button testID="live-end" label={t('stop')} onPress={model.stop} />
    </Card>
  );
}

const styles = StyleSheet.create({
  picture: { width: '100%', aspectRatio: 9 / 16, borderRadius: 14, backgroundColor: '#000000' },
  sound: { alignItems: 'center', gap: space.md, paddingVertical: space.xl },
});
