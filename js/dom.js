// Small helpers for building HTML strings, shared by every module that draws part of the page.
// No browser globals here, so Node tests can import it.

/** Text made safe to put inside HTML, including attribute values. null and undefined become ''. */
export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

/** The first element in `el` (default: the page) that matches the selector, or null. */
export const $ = (s, el = document) => el.querySelector(s);
