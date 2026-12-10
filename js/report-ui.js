// "Report a mistake" and "Suggest an edit" buttons in popups and cards: each carries its context in a
// small registry, so the button only needs an id. The dialogs themselves are js/report.js and js/suggest.js.

import { state } from './app.js';
import { checkHtml } from './card-format.js';
import { lookupLink } from './config.js';
import { $, esc } from './dom.js';
import { t } from './i18n.js';
import { meToo, openReport, toggleComments, votesHtml } from './report.js';
import { openEdit, openSuggest } from './suggest.js';

// ---------- reporting mistakes ----------
// Popups carry their report context in a small registry, so the button only needs an id.
const reportCtx = new Map();
let reportSeq = 0;
function reportBtn(ctx) {
  const id = String(++reportSeq);
  reportCtx.set(id, ctx);
  // ctx.edit: {target, lat, lon, source, was} lets visitors suggest an edit to this place (openEdit).
  const edit = ctx.edit ? `<button type="button" class="flag flag-pop flag-edit" data-edit-place="${id}">${esc(t('suggest.edit.button'))}</button>` : '';
  return `<div class="pop-report" data-ctx="${id}">${checkHtml(ctx.check)}${votesHtml(ctx.item)}<span class="pop-acts">${edit}<button type="button" class="flag flag-pop" data-report="${id}">🚩 Report a mistake</button></span></div>`;
}
// The item key for a core sample card: the card at this spot, to about 10 m.
const spotItem = (key) => `${key}@${state.point.lat.toFixed(4)},${state.point.lon.toFixed(4)}`;
function cardCtx(cardEl) {
  return {
    item: spotItem(cardEl ? cardEl.dataset.key : 'spot'),
    layer: cardEl ? cardEl.dataset.title : 'The core sample as a whole',
    source: cardEl?.dataset.source || '', osm: cardEl?.dataset.osm === '1',
    check: cardEl ? cardEl._check : [lookupLink('dv', state.point.lat, state.point.lon), lookupLink('dov', state.point.lat, state.point.lon), lookupLink('osm', state.point.lat, state.point.lon)],
    shown: cardEl ? $('.body', cardEl).innerText.replace(/\s+/g, ' ').trim().slice(0, 300) : '',
    lat: state.point.lat, lon: state.point.lon, where: $('#core-place').textContent === 'This spot' ? '' : $('#core-place').textContent,
  };
}
document.addEventListener('click', (e) => {
  const t = e.target.closest('[data-comments]');
  if (t) return toggleComments(t);
  const v = e.target.closest('[data-metoo]');
  if (v) {
    const pop = v.closest('[data-ctx]');
    if (pop) return meToo({ ...reportCtx.get(pop.dataset.ctx), where: '' }, v);
    if (state.point) return meToo(cardCtx(v.closest('.card')), v);
    return;
  }
  const ed = e.target.closest('[data-edit-place]');
  if (ed) return openEdit(reportCtx.get(ed.dataset.editPlace)?.edit);
  if (e.target.closest('[data-suggest]') && state.point) {
    const where = $('#core-place').textContent;
    return openSuggest({ lat: state.point.lat, lon: state.point.lon, where: where === 'This spot' ? '' : where });
  }
  const b = e.target.closest('[data-report], [data-report-card]');
  if (!b) return;
  if (b.dataset.report) return openReport({ ...reportCtx.get(b.dataset.report), where: '' });
  if (state.point) openReport(cardCtx(b.closest('.card')));
});

export { reportBtn, spotItem };
