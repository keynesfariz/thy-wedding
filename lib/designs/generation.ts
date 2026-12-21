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
