import type { Light } from './search.ts';

export const LIGHT_LABEL: Record<Light, string> = {
  green: 'Healthy',
  amber: 'Check first',
  red: 'Likely down or abandoned',
  unknown: 'Watching for calls',
};

// When the light comes only from call counts it says how busy the API is, not whether it is up.
export const ACTIVITY_LABEL: Record<Light, string> = {
  green: 'Called this week',
  amber: 'No calls for 7+ days',
  red: 'No calls for 30+ days',
  unknown: 'Watching for calls',
};

export const lightLabel = (light: Light, activityOnly: boolean) => (activityOnly ? ACTIVITY_LABEL : LIGHT_LABEL)[light];

export const LIGHT_COLOR: Record<Light, string> = { green: '#15803d', amber: '#b45309', red: '#b91c1c', unknown: '#6b7280' };
