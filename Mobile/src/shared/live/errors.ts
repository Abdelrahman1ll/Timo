export type LiveErrorCategory =
  | 'device_offline'
  | 'backend_unavailable'
  | 'signaling_failure'
  | 'permission_denied'
  | 'user_rejected'
  | 'device_busy'
  | 'hardware_unavailable'
  | 'streaming_failure'
  | 'network_failure'
  | 'session_timeout'
  | 'session_expired'
  | 'unexpected';

export interface LiveError {
  code: string;
  category: LiveErrorCategory;
  titleKey: string;
  messageKey: string;
  actionKey: string;
  retryable: boolean;
}

export const LIVE_ERRORS: Record<string, LiveError> = {
  DEVICE_OFFLINE: { code: 'LIVE_DEVICE_OFFLINE', category: 'device_offline', titleKey: 'deviceOfflineTitle', messageKey: 'deviceOfflineMessage', actionKey: 'deviceOfflineAction', retryable: true },
  ALREADY_OPEN: { code: 'LIVE_ALREADY_OPEN', category: 'device_busy', titleKey: 'alreadyOpenTitle', messageKey: 'alreadyOpenMessage', actionKey: 'alreadyOpenAction', retryable: true },
  PARENT_OFFLINE: { code: 'LIVE_PARENT_OFFLINE', category: 'device_offline', titleKey: 'parentOfflineTitle', messageKey: 'parentOfflineMessage', actionKey: 'parentOfflineAction', retryable: true },
  BACKEND_UNAVAILABLE: { code: 'LIVE_BACKEND_UNAVAILABLE', category: 'backend_unavailable', titleKey: 'backendTitle', messageKey: 'backendMessage', actionKey: 'backendAction', retryable: true },
  SIGNALING_UNAVAILABLE: { code: 'LIVE_SIGNALING_UNAVAILABLE', category: 'signaling_failure', titleKey: 'signalingTitle', messageKey: 'signalingMessage', actionKey: 'signalingAction', retryable: true },
  CAMERA_PERMISSION_DENIED: { code: 'LIVE_CAMERA_PERMISSION_DENIED', category: 'permission_denied', titleKey: 'cameraPermissionTitle', messageKey: 'cameraPermissionMessage', actionKey: 'cameraPermissionAction', retryable: false },
  SCREEN_PERMISSION_DENIED: { code: 'LIVE_SCREEN_PERMISSION_DENIED', category: 'permission_denied', titleKey: 'screenPermissionTitle', messageKey: 'screenPermissionMessage', actionKey: 'screenPermissionAction', retryable: false },
  USER_REJECTED: { code: 'LIVE_USER_REJECTED', category: 'user_rejected', titleKey: 'rejectedTitle', messageKey: 'rejectedMessage', actionKey: 'rejectedAction', retryable: true },
  CAMERA_BUSY: { code: 'LIVE_CAMERA_BUSY', category: 'device_busy', titleKey: 'cameraBusyTitle', messageKey: 'cameraBusyMessage', actionKey: 'cameraBusyAction', retryable: true },
  HARDWARE_UNAVAILABLE: { code: 'LIVE_HARDWARE_UNAVAILABLE', category: 'hardware_unavailable', titleKey: 'hardwareTitle', messageKey: 'hardwareMessage', actionKey: 'hardwareAction', retryable: true },
  ICE_FAILED: { code: 'LIVE_ICE_FAILED', category: 'network_failure', titleKey: 'iceTitle', messageKey: 'iceMessage', actionKey: 'iceAction', retryable: true },
  TURN_FAILED: { code: 'LIVE_TURN_FAILED', category: 'streaming_failure', titleKey: 'turnTitle', messageKey: 'turnMessage', actionKey: 'turnAction', retryable: true },
  SESSION_TIMEOUT: { code: 'LIVE_SESSION_TIMEOUT', category: 'session_timeout', titleKey: 'timeoutTitle', messageKey: 'timeoutMessage', actionKey: 'timeoutAction', retryable: true },
  SESSION_EXPIRED: { code: 'LIVE_SESSION_EXPIRED', category: 'session_expired', titleKey: 'expiredTitle', messageKey: 'expiredMessage', actionKey: 'expiredAction', retryable: true },
  NETWORK_CHANGED: { code: 'LIVE_NETWORK_CHANGED', category: 'network_failure', titleKey: 'networkTitle', messageKey: 'networkMessage', actionKey: 'networkAction', retryable: true },
  CAPTURE_INTERRUPTED: { code: 'LIVE_CAPTURE_INTERRUPTED', category: 'streaming_failure', titleKey: 'interruptedTitle', messageKey: 'interruptedMessage', actionKey: 'interruptedAction', retryable: true },
  INTERNAL_ERROR: { code: 'LIVE_INTERNAL_ERROR', category: 'unexpected', titleKey: 'internalTitle', messageKey: 'internalMessage', actionKey: 'internalAction', retryable: true },
};

const text = (error: unknown) => error instanceof Error ? `${error.name} ${error.message}` : String(error ?? '');

export function classifyLiveError(error: unknown, kind: 'SCREEN' | 'CAMERA' | 'MICROPHONE' = 'SCREEN'): LiveError {
  const value = text(error).toLowerCase();
  if (value.includes('offline') || value.includes('offline')) return LIVE_ERRORS.DEVICE_OFFLINE;
  if (value.includes('fetch_error') || value.includes('network request failed') || value.includes('timeout')) {
    return value.includes('timeout') ? LIVE_ERRORS.SESSION_TIMEOUT : LIVE_ERRORS.BACKEND_UNAVAILABLE;
  }
  if (value.includes('already in use') || value.includes('camera busy') || value.includes('notreadable')) return LIVE_ERRORS.CAMERA_BUSY;
  if (value.includes('permission') || value.includes('denied')) {
    return kind === 'SCREEN' ? LIVE_ERRORS.SCREEN_PERMISSION_DENIED : LIVE_ERRORS.CAMERA_PERMISSION_DENIED;
  }
  if (value.includes('capture') || value.includes('ended') || value.includes('interrupt')) return LIVE_ERRORS.CAPTURE_INTERRUPTED;
  if (value.includes('turn') || value.includes('relay')) return LIVE_ERRORS.TURN_FAILED;
  if (value.includes('ice') || value.includes('webrtc') || value.includes('connection')) return LIVE_ERRORS.ICE_FAILED;
  if (value.includes('hardware') || value.includes('notfound') || value.includes('unsupported')) return LIVE_ERRORS.HARDWARE_UNAVAILABLE;
  return LIVE_ERRORS.INTERNAL_ERROR;
}
