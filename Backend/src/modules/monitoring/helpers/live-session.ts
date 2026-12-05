export const LiveKind = { SCREEN: 'SCREEN', CAMERA: 'CAMERA', MICROPHONE: 'MICROPHONE' } as const;
export type LiveKind = (typeof LiveKind)[keyof typeof LiveKind];

export const Facing = { FRONT: 'front', BACK: 'back' } as const;
export type Facing = (typeof Facing)[keyof typeof Facing];

export type Party = 'PARENT' | 'CHILD';
export type EndReason = 'parent' | 'child' | 'declined' | 'expired' | 'lost' | 'timeout' | 'disconnected';

export interface Signal {
  seq: number;
  from: Party;
  type: 'offer' | 'answer' | 'candidate';
  sdp?: string;
  candidate?: { candidate: string; sdpMid?: string | null; sdpMLineIndex?: number | null };
}

/** One live viewing. It exists only while it is happening: nothing here is stored. */
export interface LiveSession {
  id: string;
  kind: LiveKind;
  facing: Facing;
  parentId: string;
  parentDeviceId: string;
  parentName: string;
  childId: string;
  childDeviceId: string;
  childName: string;
  memberId: string;
  status: 'REQUESTED' | 'ACTIVE' | 'ENDED';
  reason: EndReason | null;
  createdAt: number;
  acceptedAt: number | null;
  endedAt: number | null;
  seen: Record<Party, number>;
  signals: Signal[];
}

export function view({ id, kind, facing, status, reason, childId, childName, parentName, createdAt, acceptedAt }: LiveSession) {
  return { id, kind, facing, status, reason, childId, childName, parentName, createdAt, acceptedAt };
}
