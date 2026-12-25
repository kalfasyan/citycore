// The emoji and the depth each stratum of a core sample is shown with, on the city map and on the start map.
const STRATUM_UI = {
  sky: { emoji: '☁️', depth: 'above' },
  surface: { emoji: '🌱', depth: '± 0 m' },
  outdoors: { emoji: '🌲', depth: 'out there' },
  rules: { emoji: '📜', depth: 'on paper' },
  water: { emoji: '💧', depth: 'just below' },
  underground: { emoji: '🪨', depth: 'deeper' },
  home: { emoji: '🏠', depth: 'on the market' },
  nearby: { emoji: '🚶', depth: '≤ 1.2 km' },
};
export const ui = (id) => STRATUM_UI[id] || { emoji: '•', depth: '' };
