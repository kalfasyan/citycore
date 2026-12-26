// Written by npm run brand from cities/*/city.js and regions/*.js. Do not edit.
// The cities on the start map (js/start.js), the layers it can show over a whole country, and each country's region packs.
export const START_CITIES = [
  {"id":"alicante","name":"Alicante","country":"ES","center":[38.344,-0.488],"zoom":13,"bounds":[[38.16,-0.66],[38.54,-0.37]],"layers":["radar","flood100","earthquakes"]},
  {"id":"amsterdam","name":"Amsterdam","country":"NL","center":[52.3731,4.8924],"zoom":13,"bounds":[[52.27,4.72],[52.44,5.11]],"layers":["radar","dtm","geology","natura2000"]},
  {"id":"antwerp","name":"Antwerp","country":"BE","center":[51.2211,4.3997],"zoom":13,"bounds":[[51.14,4.21],[51.38,4.51]],"layers":["radar","airindex","no2","pm25","soot","dtm","soil","gwvuln"]},
  {"id":"athens","name":"Athens","country":"GR","center":[37.976,23.735],"zoom":13,"bounds":[[37.94,23.68],[38.04,23.8]],"layers":["radar"]},
  {"id":"barcelona","name":"Barcelona","country":"ES","center":[41.392,2.166],"zoom":13,"bounds":[[41.31,2.05],[41.47,2.23]],"layers":["radar","flood100","earthquakes"]},
  {"id":"basel","name":"Basel","country":"CH","center":[47.558,7.588],"zoom":13,"bounds":[[47.51,7.55],[47.59,7.64]],"layers":["radar"]},
  {"id":"bruges","name":"Bruges","country":"BE","center":[51.209,3.227],"zoom":13,"bounds":[[51.15,3.13],[51.37,3.31]],"layers":["radar","airindex","no2","pm25","soot","dtm","soil","gwvuln"]},
  {"id":"brussels","name":"Brussels","country":"BE","center":[50.846,4.357],"zoom":12,"bounds":[[50.71,4.13],[51,4.62]],"layers":["radar","airindex","no2","pm25","soot","dtm","soil"]},
  {"id":"bucharest","name":"Bucharest","country":"RO","center":[44.436,26.103],"zoom":12,"bounds":[[44.33,25.96],[44.55,26.23]],"layers":["radar"]},
  {"id":"copenhagen","name":"Copenhagen","country":"DK","center":[55.687,12.57],"zoom":13,"bounds":[[55.61,12.45],[55.74,12.74]],"layers":["radar"]},
  {"id":"dublin","name":"Dublin","country":"IE","center":[53.349,-6.261],"zoom":13,"bounds":[[53.29,-6.39],[53.42,-6.11]],"layers":["radar"]},
  {"id":"ghent","name":"Ghent","country":"BE","center":[51.05464,3.72223],"zoom":13,"bounds":[[50.97,3.57],[51.2,3.86]],"layers":["radar","airindex","no2","pm25","soot","dtm","soil","gwvuln"]},
  {"id":"hasselt","name":"Hasselt","country":"BE","center":[50.9293,5.3378],"zoom":13,"bounds":[[50.8,5.21],[50.99,5.46]],"layers":["radar","airindex","no2","pm25","soot","dtm","soil","gwvuln"]},
  {"id":"leuven","name":"Leuven","country":"BE","center":[50.8798,4.7005],"zoom":13,"bounds":[[50.82,4.59],[50.95,4.81]],"layers":["radar","airindex","no2","pm25","soot","dtm","soil","gwvuln"]},
  {"id":"liege","name":"Liège","country":"BE","center":[50.6447,5.5731],"zoom":13,"bounds":[[50.56,5.52],[50.69,5.68]],"layers":["radar","airindex","no2","pm25","soot","dtm","soil","natura","oldmines"]},
  {"id":"lisbon","name":"Lisbon","country":"PT","center":[38.7078,-9.1366],"zoom":13,"bounds":[[38.69,-9.23],[38.8,-9.08]],"layers":["radar"]},
  {"id":"ljubljana","name":"Ljubljana","country":"SI","center":[46.0514,14.506],"zoom":14,"bounds":[[45.97,14.4],[46.15,14.76]],"layers":["radar"]},
  {"id":"london","name":"London","country":"GB","center":[51.5085,-0.1284],"zoom":14,"bounds":[[51.41,-0.23],[51.58,0.01]],"layers":["radar"]},
  {"id":"munich","name":"Munich","country":"DE","center":[48.137,11.575],"zoom":12,"bounds":[[48.06,11.36],[48.25,11.73]],"layers":["radar"]},
  {"id":"oslo","name":"Oslo","country":"NO","center":[59.9142,10.7375],"zoom":13,"bounds":[[59.8,10.48],[60.14,10.96]],"layers":["radar","reserves"]},
  {"id":"paris","name":"Paris","country":"FR","center":[48.853,2.348],"zoom":13,"bounds":[[48.81,2.22],[48.91,2.47]],"layers":["radar"]},
  {"id":"prague","name":"Prague","country":"CZ","center":[50.087,14.421],"zoom":13,"bounds":[[49.94,14.22],[50.18,14.71]],"layers":["radar"]},
  {"id":"rome","name":"Rome","country":"IT","center":[41.893,12.483],"zoom":11,"bounds":[[41.65,12.23],[42.15,12.86]],"layers":["radar"]},
  {"id":"sofia","name":"Sofia","country":"BG","center":[42.698,23.322],"zoom":12,"bounds":[[42.55,23.16],[42.87,23.63]],"layers":["radar","groundwater"]},
  {"id":"stockholm","name":"Stockholm","country":"SE","center":[59.325,18.071],"zoom":13,"bounds":[[59.22,17.76],[59.45,18.21]],"layers":["radar","reserves"]},
  {"id":"thessaloniki","name":"Thessaloniki","country":"GR","center":[40.6264,22.9483],"zoom":14,"bounds":[[40.55,22.89],[40.66,23]],"layers":["radar"]},
  {"id":"vienna","name":"Vienna","country":"AT","center":[48.208,16.373],"zoom":12,"bounds":[[48.11,16.18],[48.33,16.58]],"layers":["radar"]},
  {"id":"zagreb","name":"Zagreb","country":"HR","center":[45.813,15.977],"zoom":12,"bounds":[[45.61,15.77],[45.97,16.24]],"layers":["radar"]},
];
export const START_LAYERS = {"BE":[{"id":"be-flanders","name":"Flanders","country":["airindex","no2","pm25","soot"],"region":["dtm","soil","gwvuln"]},{"id":"be-wallonia","name":"Wallonia","country":[],"region":["natura","oldmines"]}],"BG":[{"id":"bg","name":"Bulgaria","country":["groundwater"],"region":[]}],"ES":[{"id":"es","name":"Spain","country":["flood100","earthquakes"],"region":[]}],"NL":[{"id":"nl","name":"the Netherlands","country":["dtm","geology","natura2000"],"region":[]}],"NO":[{"id":"no","name":"Norway","country":["reserves"],"region":[]}],"SE":[{"id":"se","name":"Sweden","country":["reserves"],"region":[]}]};
export const START_PACKS = {"AT":["at"],"BE":["be-flanders","be-wallonia"],"BG":["bg"],"CH":["ch"],"CZ":["cz"],"DE":["de-bavaria"],"ES":["es","es-catalonia"],"FR":["fr"],"GB":["gb-england"],"HR":["hr"],"IT":["it-lazio"],"NL":["nl"],"NO":["no"],"PT":["pt"],"RO":["ro"],"SE":["se"],"SI":["si"]};
