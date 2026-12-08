import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsIn, IsInt, IsOptional, Max, Min } from 'class-validator';

const EVENTS = ['state', 'media', 'stats', 'ended'] as const;
const CONNECTION_STATES = ['new', 'connecting', 'connected', 'disconnected', 'failed', 'closed'] as const;
const ICE_STATES = ['new', 'checking', 'connected', 'completed', 'disconnected', 'failed', 'closed'] as const;
const GATHERING_STATES = ['new', 'gathering', 'complete'] as const;
const CANDIDATE_TYPES = ['host', 'srflx', 'prflx', 'relay'] as const;
const PROTOCOLS = ['udp', 'tcp'] as const;
const DTLS_STATES = ['new', 'connecting', 'connected', 'closed', 'failed'] as const;

export class DiagnosticsDto {
  @ApiProperty({ enum: EVENTS })
  @IsIn(EVENTS)
  event!: (typeof EVENTS)[number];

  @ApiPropertyOptional({ enum: CONNECTION_STATES })
  @IsOptional() @IsIn(CONNECTION_STATES)
  connectionState?: (typeof CONNECTION_STATES)[number];

  @ApiPropertyOptional({ enum: ICE_STATES })
  @IsOptional() @IsIn(ICE_STATES)
  iceConnectionState?: (typeof ICE_STATES)[number];

  @ApiPropertyOptional({ enum: GATHERING_STATES })
  @IsOptional() @IsIn(GATHERING_STATES)
  iceGatheringState?: (typeof GATHERING_STATES)[number];

  @ApiPropertyOptional({ enum: CANDIDATE_TYPES })
  @IsOptional() @IsIn(CANDIDATE_TYPES)
  selectedCandidateType?: (typeof CANDIDATE_TYPES)[number];

  @ApiPropertyOptional({ enum: PROTOCOLS })
  @IsOptional() @IsIn(PROTOCOLS)
  selectedProtocol?: (typeof PROTOCOLS)[number];

  @ApiPropertyOptional({ enum: DTLS_STATES })
  @IsOptional() @IsIn(DTLS_STATES)
  dtlsState?: (typeof DTLS_STATES)[number];

  @ApiPropertyOptional({ minimum: 0 })
  @IsOptional() @IsInt() @Min(0) @Max(2_000_000_000)
  videoFramesReceived?: number;

  @ApiPropertyOptional({ minimum: 0 })
  @IsOptional() @IsInt() @Min(0) @Max(2_000_000_000)
  audioPacketsReceived?: number;

  @ApiPropertyOptional({ minimum: 0 })
  @IsOptional() @IsInt() @Min(0) @Max(2_000_000_000)
  durationMs?: number;
}
