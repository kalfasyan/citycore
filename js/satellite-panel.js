// The "Latest satellite image" layer: the newest Sentinel-2 scene over the spot, found and drawn the
// way Vresto Lite does it (js/satellite.js, js/satellite-layer.js), its legend note, the cloud limit
// and the "Look from space" link. js/overlays.js calls initSatellitePanel() once with what it shares.
import { CITY, OVERLAYS } from './config.js';
import { esc } from './dom.js';
import { SITE } from './site.js';
import { SAT_CLOUD } from './url-state.js';
import { niceDate } from './card-format.js';
import { latestScene, vrestoLiteUrl } from './satellite.js';
import { loadLibs, sentinelLayer } from './satellite-layer.js';

export function initSatellitePanel({ map, state, overlayLayers, baseLayers, isBooting, toast, busy, setStatus, setBusyStatus, writeHash, toggleOverlay }) {
  const L = window.L;
  // Nothing is fetched until the visitor turns the layer on. The scene is the newest one covering
  // the drilled spot (or the middle of the map), whatever the clouds unless a limit is set.
  const sat = { scene: null, seq: 0 };
  async function satelliteLayer(cfg) {
    const my = ++sat.seq;
    const c = map.getCenter();
    const where = state.point || { lat: c.lat, lon: c.lng };
    cfg._why = '';
    try {
      const [scene] = await Promise.all([latestScene(where.lat, where.lon, { maxCloud: state.satCloud }), loadLibs()]);
      if (my !== sat.seq) { cfg._why = 'superseded'; return null; }
      if (!scene) {
        if (overlayLayers[cfg.id]) map.removeLayer(overlayLayers[cfg.id]);
        cfg._why = state.satCloud != null ? `none under ${state.satCloud}% cloud this year` : 'no image found';
        return null;
      }
      if (overlayLayers[cfg.id]) map.removeLayer(overlayLayers[cfg.id]);
      const [w, s, e, n] = scene.bbox;
      const layer = sentinelLayer(L, scene, {
        bounds: [[s, w], [n, e]], zIndex: 0,
        attribution: `Contains modified Copernicus Sentinel data ${scene.date.slice(0, 4)}, via <a href="${esc(vrestoLiteUrl(where.lat, where.lon, map.getZoom(), scene, state.satCloud))}" target="_blank" rel="noopener">Vresto Lite</a>`,
      });
      layer._status = `${new Date(scene.date).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })}${scene.cloud != null ? ` · ${Math.round(scene.cloud)}% cloud` : ''}`;
      layer.on('add', () => baseLayers[state.base]?.bringToBack()); // under the other overlays, over the base map
      watchSatTiles(cfg, layer);
      sat.scene = scene;
      overlayLayers[cfg.id] = layer;
      if (!isBooting()) toast(`🛰️ Found the Sentinel-2 image of ${niceDate(scene.date)}${scene.cloud != null ? `, ${Math.round(scene.cloud)}% cloudy` : ''}.`, 4000);
      return layer;
    } catch {
      cfg._why = my === sat.seq ? 'the satellite catalogue did not answer' : 'superseded';
      if (my === sat.seq && overlayLayers[cfg.id]) map.removeLayer(overlayLayers[cfg.id]);
      return null;
    }
  }
  // The image is read straight from a large file on AWS, tile by tile, which can take a while
  // (longest the first time). Say so while it draws, and say plainly if it cannot be drawn.
  function watchSatTiles(cfg, layer) {
    let ok = 0, bad = 0;
    const mine = () => map.hasLayer(layer) && overlayLayers[cfg.id] === layer;
    layer.on('loading', () => {
      if (!mine()) return;
      ok = bad = 0;
      setBusyStatus(cfg, 'drawing…');
      busy('🛰️ Drawing the satellite image… this can take up to a minute');
    });
    layer.on('tileload', () => { ok++; });
    layer.on('tileerror', () => { bad++; });
    layer.on('load', () => {
      if (!mine()) return;
      busy(null);
      const status = document.querySelector(`[data-layer="${cfg.id}"] .status`);
      status?.classList.remove('busy');
      if (bad && !ok) {
        setStatus(cfg, 'could not be drawn');
        toast('😕 The satellite image could not be drawn. Try again in a moment, or open it in Vresto Lite.', 6000);
      } else setStatus(cfg, layer._status);
    });
    layer.on('remove', () => { if (overlayLayers[cfg.id] === layer) busy(null); });
  }
  function satLegend() {
    const s = sat.scene;
    if (!s) return '';
    const c = map.getCenter();
    const when = new Date(s.datetime).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', timeZone: CITY.timezone });
    return `<p class="lg-note">🛰️ Taken ${esc(niceDate(s.date))} at ${esc(when)} by ${esc(s.platform || 'Sentinel-2')}, tile ${esc(s.tile)}. ${s.cloud != null ? `${Math.round(s.cloud)}% of the scene is cloud.` : ''}
      ${state.satCloud != null ? `Cloud limit ${state.satCloud}%.` : 'Newest image, whatever the clouds.'}</p>
      <p class="lg-note"><a href="${esc(vrestoLiteUrl(c.lat, c.lng, map.getZoom(), s, state.satCloud))}" target="_blank" rel="noopener">Compare dates in Vresto Lite ↗</a> · <a href="${esc(s.item)}" target="_blank" rel="noopener">scene record ↗</a></p>`;
  }
  // Vresto Lite (the satellite image browser) opened on the spot or the middle of the map.
  const VRESTO_BTN = `<p class="sat-ask"><a class="pill" data-vresto target="_blank" rel="noopener" href="${esc(SITE.vresto)}" title="See this place in recent satellite pictures, compare dates (opens Vresto Lite)">🛰️ Look from space <small>(using vresto)</small> ↗</a></p>`;
  document.addEventListener('click', (e) => {
    const a = e.target.closest('a[data-vresto]');
    if (!a) return;
    const c = map.getCenter();
    const p = state.point || { lat: c.lat, lon: c.lng };
    a.href = vrestoLiteUrl(p.lat, p.lon, Math.max(map.getZoom(), 13), sat.scene, state.satCloud); // set as the click happens, so it follows the map
  });
  function satOptsHtml() {
    return `<label class="sat-opts" title="Skip images cloudier than this">☁️ Clouds
      <select id="sat-cloud">${[null, ...SAT_CLOUD].map((v) => `<option value="${v ?? ''}"${v === state.satCloud ? ' selected' : ''}>${v == null ? 'any (newest image)' : `at most ${v}%`}</option>`).join('')}</select></label>`;
  }
  function setSatCloud(v) {
    state.satCloud = v === '' ? null : Number(v);
    writeHash();
    const cfg = OVERLAYS.find((o) => o.kind === 'sentinel');
    if (state.layers.has(cfg.id)) toggleOverlay(cfg, true);
  }

  return {
    satelliteLayer, satLegend, satOptsHtml, setSatCloud, VRESTO_BTN,
    /** The scene on the map now, or null. */
    scene: () => sat.scene,
    /** Forget a search still running (the layer was switched off). */
    cancel: () => { sat.seq++; },
  };
}
