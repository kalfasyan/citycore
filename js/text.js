// Turning names and search text into plain words, for any script (Latin, Greek, Cyrillic, ...).
// Lowercase, accents and other marks off, the Greek final sigma written as a normal sigma, and
// everything that is not a letter or a digit turned into a space:
//   "Rue de l'Église" -> "rue de l eglise", "Φαρμακείο Τσιμισκή 50" -> "φαρμακειο τσιμισκη 50".
// One place for this rule, so search, street suggestions and name matching agree.
// No browser globals here, so the tests and the scripts can use it in Node.

/** Lowercase, no accents or marks, only letters and digits between single spaces. */
export const foldText = (s) => String(s ?? '').toLowerCase().normalize('NFD')
  .replace(/\p{M}+/gu, '').replace(/ς/g, 'σ').replace(/ß/g, 'ss')
  .replace(/[^\p{L}\p{N}]+/gu, ' ').trim();

/** The words of a text, folded: "Den Haag" -> ['den', 'haag']. */
export const foldWords = (s) => foldText(s).split(' ').filter(Boolean);
