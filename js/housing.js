// Who publishes the home prices a city can show (the Home stratum, js/home.js), and where.
//
// A city turns prices on with HOUSING = { provider, prices, areas, types, ... } in
// cities/<id>/city.js (section 5 of cities/_template/city.js). Each provider here is a reader the core has: the
// countries it covers, the script that saves its figures into the city's `prices` and `areas`
// files, and the words the cards use for it. What is local (the areas to compare with, the rent
// and safety cards and their links) stays in the city file. Only official figures, never modelled
// ones. A country with no provider here keeps HOUSING = null until someone adds one.
export const HOUSING_PROVIDERS = {
  statbel: {
    name: 'Statbel (Statistics Belgium)',
    short: 'Statbel',
    source: 'statbel', // the SOURCES entry the cards credit
    table: 'be.STAT', // where each figure can be checked: the city's HOUSING.types[].url
    countries: ['BE'],
    script: 'scripts/fetch-housing.mjs', // reads its settings from the city's HOUSING.statbel
    area: 'municipality', // the smallest area it publishes prices for
    about: 'Statbel quarterly medians per municipality, the latest of the last four quarters per property type. Not an estimate for one house.',
    layerNote: 'Median sale price per municipality, most recent quarter Statbel published in the last year. Dashed grey: too few sales.',
    // `shared`: which places share one figure (the city's mergedAreas, or the whole municipality).
    explain: ({ shared, fetched }) => `Median price in registered sales (notarial deeds), not asking prices. Statbel publishes these per municipality, so ${shared}. Grey bars are quarters with too few sales for Statbel to publish a median. Half the homes sold for more, half for less; a single house can be far off. Saved from be.STAT on ${fetched}.`,
  },
};

/** The provider a HOUSING config uses. Older city files name none; they meant Statbel. */
export const housingProviderId = (housing) => housing?.provider ?? 'statbel';

/** The provider of the current city's HOUSING (null without one). */
export const housingProvider = (housing) => (housing ? HOUSING_PROVIDERS[housingProviderId(housing)] || null : null);
