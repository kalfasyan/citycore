// "bus to Grote Markt 1", "how do I get to the station", "met de bus naar Naamsestraat 20", "tram vers
// la gare": a search that asks for a way to get somewhere rather than for a place. No browser globals;
// tested in Node (test/trip-query.test.js). js/find.js asks it first and hands a match to js/get-there.js.

// What the visitor said they want to travel on, as Transitous transit modes (MOTIS `transitModes`).
export const TRIP_MODES = {
  bus: ['BUS', 'COACH'],
  tram: ['TRAM'],
  train: ['RAIL'],
  metro: ['SUBWAY'],
  any: ['TRANSIT'],
};
const WORD = {
  bus: 'bus', busses: 'bus', buses: 'bus', 'de lijn': 'bus', coach: 'bus', autobus: 'bus', 'la bus': 'bus',
  tram: 'tram', trams: 'tram',
  train: 'train', trains: 'train', trein: 'train', treinen: 'train', rail: 'train', nmbs: 'train', sncb: 'train',
  metro: 'metro', subway: 'metro', underground: 'metro',
  'public transport': 'any', transit: 'any', ov: 'any', 'openbaar vervoer': 'any', 'transport en commun': 'any', 'transports en commun': 'any',
};
const MODE = Object.keys(WORD).sort((a, b) => b.length - a.length).map((w) => w.replace(/ /g, '\\s+')).join('|');
const TO = '(?:to|towards|naar|richting|vers|pour|a|à|jusqu\'?a|jusqu\'à)';
const THE = '(?:the|de|het|le|la|les|een|a)?';

// Patterns, most specific first: [regex, where the mode word is: 1 = before the place, 2 = after it].
const PATTERNS = [
  // "bus to X", "take the bus to X", "met de bus naar X", "prendre le bus pour X"
  [new RegExp(`^(?:take\\s+${THE}\\s*|by\\s+|met\\s+de\\s+|met\\s+|per\\s+|neem\\s+de\\s+|prendre\\s+(?:le|la)\\s+|en\\s+)?(${MODE})\\s+${TO}\\s+(.+)$`, 'i'), 1],
  // "how do I get to X", "how to get to X by bus", "get to X", "go to X"
  [new RegExp(`^(?:how\\s+(?:do\\s+i|can\\s+i|to|would\\s+i)\\s+)?(?:get|go|travel)\\s+to\\s+(.+?)(?:\\s+by\\s+(${MODE}))?\\??$`, 'i'), 2],
  // "directions to X"
  [new RegExp(`^(?:directions|route|trip|journey|way)\\s+to\\s+(.+?)(?:\\s+by\\s+(${MODE}))?$`, 'i'), 2],
  // "hoe geraak ik naar X", "hoe kom ik in X", "hoe ga ik naar X (met de bus)"
  [new RegExp(`^hoe\\s+(?:geraak|kom|ga|reis)\\s+ik\\s+(?:naar|in|bij|tot\\s+aan)\\s+(.+?)(?:\\s+met\\s+de\\s+(${MODE}))?\\??$`, 'i'), 2],
  // "comment aller à X", "aller à X en bus"
  [new RegExp(`^(?:comment\\s+)?(?:aller|me\\s+rendre|se\\s+rendre)\\s+(?:a|à|au|aux|jusqu'?a|jusqu'à)\\s+(.+?)(?:\\s+en\\s+(${MODE}))?\\??$`, 'i'), 2],
  // Last, as it is the loosest: "X by bus", "naar X met de bus", "to X by bus"
  [new RegExp(`^(?:${TO}\\s+)?(.+?)\\s+(?:by|met\\s+de|met|per|en)\\s+(${MODE})$`, 'i'), 2],
];

/**
 * { mode: 'bus' | 'tram' | 'train' | 'metro' | 'any', place, modes } for a search that asks how to get
 * somewhere, or null. `place` is the rest of the text as typed (an address, a street, a place's name).
 */
export function parseTripQuery(text) {
  const q = String(text || '').trim().replace(/\s+/g, ' ');
  if (q.length < 6) return null;
  for (const [re, modeFirst] of PATTERNS) {
    const m = q.match(re);
    if (!m) continue;
    const [word, place] = modeFirst === 1 ? [m[1], m[2]] : [m[2], m[1]];
    // "the" says nothing to an address search; other languages' articles are part of names ("De Panne").
    const clean = String(place || '').replace(/^the\s+/i, '').replace(/[?.!]+$/, '').trim();
    if (clean.length < 2) continue;
    const mode = word ? WORD[word.toLowerCase().replace(/\s+/g, ' ')] || 'any' : 'any';
    return { mode, place: clean, modes: TRIP_MODES[mode] };
  }
  return null;
}
