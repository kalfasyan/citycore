// Searches that ask for a way somewhere (lib/trip-query.js), in the city's languages.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseTripQuery as p } from '../lib/trip-query.js';

test('"bus to <address>" and its cousins', () => {
  const cases = {
    'bus to Grote Markt 1': ['bus', 'Grote Markt 1'],
    'take the bus to Naamsestraat 20': ['bus', 'Naamsestraat 20'],
    'Bus naar Brusselsestraat 5': ['bus', 'Brusselsestraat 5'],
    'met de bus naar Arenbergkasteel': ['bus', 'Arenbergkasteel'],
    'naar Naamsestraat 20 met de bus': ['bus', 'Naamsestraat 20'],
    'Grote Markt by bus': ['bus', 'Grote Markt'],
    'how do I get to the station?': ['any', 'station'],
    'directions to Kessel-Lo': ['any', 'Kessel-Lo'],
    'hoe geraak ik naar Gasthuisberg met de bus': ['bus', 'Gasthuisberg'],
    'comment aller à la gare en tram': ['tram', 'la gare'],
    'train to De Panne': ['train', 'De Panne'],
    'tram vers Heverlee': ['tram', 'Heverlee'],
    'go to Leuven station by train': ['train', 'Leuven station'],
    'public transport to Heverlee': ['any', 'Heverlee'],
  };
  for (const [q, [mode, place]] of Object.entries(cases)) {
    const r = p(q);
    assert.ok(r, q);
    assert.deepEqual([r.mode, r.place], [mode, place], q);
  }
  assert.deepEqual(p('bus to X 1').modes, ['BUS', 'COACH']);
  assert.deepEqual(p('train to Gent').modes, ['RAIL']);
});

test('ordinary searches are left alone', () => {
  for (const q of ['bus stop', 'bus', 'toilet near me', 'train station', 'Naamsestraat 20', 'bus stops near the station', '']) assert.equal(p(q), null, q);
});
