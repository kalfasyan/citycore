// "Buildings by height": every building footprint of the city's saved copy (js/buildings-data.js),
// coloured by how tall it is. Drawn on a canvas, only in the cells the map shows, from the zoom the
// layer asks for (`minZoom`, 15); nothing is loaded while the layer is off. Tap a building for
// what the data says about its height (lib/buildings.js describeHeight): a measured height, a number
// of floors, or that it is not known. Nothing is guessed for the words.

import { L, map } from './app.js';
import { SOURCES } from './config.js';
import { esc } from './dom.js';
import { t } from './i18n.js';
import { isDark, onThemeChange } from './theme.js';
import { describeHeight, heightClass, heightColour } from '../lib/buildings.js';
import { buildingSource, savedCells } from './buildings-data.js';

/** The words about one building: "About 14 m tall (4 floors)", "4 floors (height estimated)" or "Height not known". */
export function heightWords(b) {
  const d = describeHeight(b);
  const floors = (n) => t(n === 1 ? 'bld.floor_one' : 'bld.floor_other', { n });
  if (d.kind === 'height') return d.floors ? t('bld.tall_floors', { m: d.m, floors: floors(d.floors) }) : t('bld.tall', { m: d.m });
  if (d.kind === 'floors') return t('bld.floors_only', { floors: floors(d.floors) });
  return t('bld.unknown');
}

const style = (cls) => {
  const dark = isDark();
  return { fillColor: heightColour(cls, dark), fillOpacity: 0.78, color: dark ? 'rgba(255,255,255,.45)' : 'rgba(40,30,20,.5)', weight: 0.6, opacity: 1 };
};

/** The Leaflet layer for the overlay `cfg`. Add it to the map to start loading; remove it to stop. */
export function buildingsLayer(cfg) {
  const renderer = L.canvas({ padding: 0.3 });
  const group = L.featureGroup([], { attribution: esc(SOURCES[cfg.source]?.publisher || '') });
  const shown = new Map(); // cell name -> its polygons
  let ask = 0; // the latest request: an answer to an older one is dropped
  const minZoom = cfg.minZoom || 15;

  const drawCell = ({ name, buildings }) => {
    const polys = L.featureGroup();
    for (const b of buildings) {
      const cls = heightClass(b);
      const p = L.polygon(b.ring, { ...style(cls), renderer, bubblingMouseEvents: false });
      p._building = b; p._cls = cls;
      polys.addLayer(p);
    }
    shown.set(name, polys);
    group.addLayer(polys);
  };

  async function refresh() {
    if (!map.hasLayer(group)) return;
    const mine = ++ask;
    if (map.getZoom() < minZoom) { clear(); return; }
    const b = map.getBounds().pad(0.15);
    let cells;
    try { cells = await savedCells({ s: b.getSouth(), w: b.getWest(), n: b.getNorth(), e: b.getEast() }); } catch { return; }
    if (mine !== ask || !map.hasLayer(group)) return;
    const want = new Set(cells.map((c) => c.name));
    for (const [name, polys] of shown) if (!want.has(name)) { group.removeLayer(polys); shown.delete(name); }
    for (const c of cells) if (!shown.has(c.name)) drawCell(c);
  }
  function clear() {
    for (const polys of shown.values()) group.removeLayer(polys);
    shown.clear();
  }

  group.on('click', async (e) => {
    const b = e.propagatedFrom?._building;
    if (!b) return;
    const src = await buildingSource();
    L.popup({ className: 'bld-popup', autoPanPadding: [20, 20] }).setLatLng(e.latlng)
      .setContent(`<p class="bld-height">${esc(heightWords(b))}</p><p class="bld-src">${esc(t('bld.source', { release: src?.release || '' }))}</p>`)
      .openOn(map);
  });
  const recolour = () => { for (const polys of shown.values()) polys.eachLayer((p) => p.setStyle(style(p._cls))); };
  const unTheme = { off: null };
  group.on('add', () => { map.on('moveend', refresh); unTheme.off = onThemeChange(recolour); refresh(); });
  group.on('remove', () => { map.off('moveend', refresh); unTheme.off?.(); ask++; clear(); });
  return group;
}
