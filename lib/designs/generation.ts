export const vibePresets = [
  'romantic',
  'minimalist',
  'editorial',
  'botanical',
  'classic',
  'modern',
  'luxury',
  'playful',
] as const;
export type GenerationEvent = {
  runId: string;
  phase:
    'reserving_credit' | 'generating' | 'sanitizing' | 'completed' | 'failed';
  versionId?: string;
  errorCode?: string;
  refunded?: boolean;
};

export function terminal(
  event: GenerationEvent | null,
): event is GenerationEvent & { phase: 'completed' | 'failed' } {
  return event?.phase === 'completed' || event?.phase === 'failed';
}
