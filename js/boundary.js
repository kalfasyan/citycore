// The city limits: a dotted line drawn once the boundary arrives, in the colours of the light or dark look.

import { L, map } from './app.js';
import { loadBoundary } from './data.js';
import { isDark, onThemeChange } from './theme.js';

// The city limits line is drawn once the boundary arrives; it takes the look that is on then and any later one.
let boundaryLine = null;
const boundaryStyle = () => ({ color: isDark() ? '#A996FF' : '#6D4AFF', opacity: isDark() ? 0.7 : 0.55 });

onThemeChange(() => boundaryLine?.setStyle(boundaryStyle()));
function initBoundary() {
  loadBoundary().then((lines) => {
    boundaryLine = L.polyline(lines, { ...boundaryStyle(), weight: 3, dashArray: '1 7', lineCap: 'round', interactive: false }).addTo(map);
  }).catch(() => {});
}
export { initBoundary };
