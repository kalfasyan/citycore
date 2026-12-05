// Who publishes the home prices a city can show (the Home stratum, js/home.js), and where.
//
// A city turns prices on with HOUSING = { provider, ... } in cities/<id>/city.js. Each provider
// here is a reader the core has: its country, the script that saves its figures, and the file the
// map reads. Only official figures, never modelled ones. A country with no provider here keeps
// HOUSING = null until someone adds one (issue #78, step 5).
export const HOUSING_PROVIDERS = {
  statbel: {
    name: 'Statbel (Statistics Belgium)',
    countries: ['BE'],
    script: 'scripts/fetch-housing.mjs',
    file: 'data/housing.json',
  },
};

/** The provider a HOUSING config uses. Older city files name none; they meant Statbel. */
export const housingProviderId = (housing) => housing?.provider ?? 'statbel';
