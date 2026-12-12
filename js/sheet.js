// The core sample as a bottom sheet on phones, the way map apps do it: drag its handle (or its
// title) up or down and it settles at one of three heights, a peek with just the title, half the
// screen, or nearly the whole screen. A tap on the handle switches between peek and half, a tap
// on the title opens it a step further, and a swipe down from the peek puts the sheet away
// (`onDismiss`), as closing it with × does.
//
// The heights live in CSS (--sheet-peek, --sheet-half, --sheet-full) and the current one in
// --sheet on <body>, which the map controls and the map key use to stay above the sheet.
const STATES = ['min', 'half', 'full'];

export function initSheet({ panel, handles, isPhone, onSettle, onDismiss }) {
  const body = document.body;
  const state = () => (body.classList.contains('core-min') ? 'min' : body.classList.contains('core-full') ? 'full' : 'half');
  const set = (s) => {
    body.classList.toggle('core-min', s === 'min');
    body.classList.toggle('core-full', s === 'full');
    onSettle?.(s);
  };
  const px = (name) => {
    const probe = document.createElement('div');
    probe.style.cssText = `position:absolute;visibility:hidden;height:var(${name})`;
    body.appendChild(probe);
    const h = probe.offsetHeight;
    probe.remove();
    return h;
  };

  let drag = null;
  const down = (e) => {
    if (!isPhone() || e.button > 0 || e.target.closest('button:not(.grip), a, input, select')) return;
    drag = { from: state(), y: e.clientY, h: panel.offsetHeight, t: performance.now(), moved: false, id: e.pointerId, el: e.currentTarget };
  };
  const move = (e) => {
    if (!drag || e.pointerId !== drag.id) return;
    const dy = e.clientY - drag.y;
    if (!drag.moved && Math.abs(dy) < 6) return;
    if (!drag.moved) {
      drag.moved = true;
      drag.min = px('--sheet-peek');
      drag.max = px('--sheet-full');
      body.classList.add('sheet-dragging');
    }
    const h = Math.min(drag.max, Math.max(drag.min * (onDismiss ? 0.3 : 0.8), drag.h - dy));
    body.style.setProperty('--sheet', `${h}px`);
    drag.v = (e.clientY - (drag.lastY ?? drag.y)) / Math.max(1, performance.now() - (drag.lastT ?? drag.t));
    drag.lastY = e.clientY; drag.lastT = performance.now();
  };
  const up = (e) => {
    if (!drag || e.pointerId !== drag.id) return;
    const d = drag;
    drag = null;
    if (!d.moved) {
      // A tap on the handle: peek <-> half, and back down from full. A tap on the title opens
      // the sheet one step further (peek -> half -> full), the way map apps do; from full it
      // goes back to half.
      if (d.el.classList.contains('grip')) set(state() === 'half' ? 'min' : 'half');
      else set(state() === 'min' ? 'half' : state() === 'half' ? 'full' : 'half');
      return;
    }
    const h = panel.offsetHeight;
    // Pulled well below the peek, or flicked down from it: put the sheet away.
    if (onDismiss && (h < px('--sheet-peek') * 0.7 || (d.from === 'min' && (d.v || 0) > 0.5))) {
      body.classList.remove('sheet-dragging');
      body.style.removeProperty('--sheet');
      onDismiss();
      return;
    }
    const heights = { min: px('--sheet-peek'), half: px('--sheet-half'), full: px('--sheet-full') };
    let to;
    // A quick flick goes one step in its direction; a slow drag settles on the nearest height.
    if (Math.abs(d.v || 0) > 0.5) {
      const i = STATES.findIndex((s) => heights[s] >= h - 1);
      const below = [...STATES].reverse().find((s) => heights[s] < h) || 'min';
      const above = STATES.find((s) => heights[s] > h) || 'full';
      to = d.v < 0 ? above : below;
      if (i === -1 && d.v < 0) to = 'full';
    } else {
      to = STATES.reduce((a, s) => (Math.abs(heights[s] - h) < Math.abs(heights[a] - h) ? s : a), 'half');
    }
    body.classList.remove('sheet-dragging');
    body.style.removeProperty('--sheet');
    set(to);
  };
  for (const el of handles) {
    el.addEventListener('pointerdown', down);
    el.style.touchAction = 'none';
  }
  // On the window, so a fast drag that leaves the handle is still followed.
  addEventListener('pointermove', move);
  addEventListener('pointerup', up);
  addEventListener('pointercancel', up);
  return { state, set };
}
