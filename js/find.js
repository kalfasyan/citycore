// "What are you looking for?" The search bar understands plain words for everyday places
// ("litter bin", "trash can", "somewhere to pee", "dog park") and shows the nearest ones.
// It also knows the city's street names (js/streets.js, from the saved OpenStreetMap copy), and
// suggests them while typing. Anything else, or an address with a house number, goes to Nominatim.
//
// Matching is a local word list, no AI and no network: each kind of place has the words people
// use for it (English, some Dutch, French and Greek), plus the names the city translates them to
// (TRANSLATIONS), plus the city's own names for local places
// (SEARCH_WORDS in cities/<id>/city.js, such as a hospital's nickname). Kinds from PLACES in config.js reuse the places the
// map already loaded; the EXTRA kinds below are asked from Overpass only when someone searches
// for them, one query at a time, and kept for a day. Suggestions while typing are local too
// (Nominatim forbids autocomplete), so the address search still runs only on Enter.
import { PLACES, ROUTES, OVERLAYS, CITY, SEARCH_WORDS, TRANSLATIONS } from './config.js';
import { parseTripQuery } from '../lib/trip-query.js';
import { searchStopWords } from './stopwords.js';
import { foldText } from './text.js';
import { loadNear, placeSelectors, bundledPoints, distance, loadStreets } from './data.js';
import { streetIndex, matchStreets, hasNumber, shortPlace } from './streets.js';
import { politeFetch } from './net.js';
import { t, tn, lang } from './i18n.js';
import { $, esc } from './dom.js';
import { afterMove, trace } from './reveal.js';

// A place only customers may use (OpenStreetMap access=customers, such as a café's toilet) says so.
const accessNote = (p) => (p.tags?.access === 'customers' ? ` · ${esc(t('find.customers_only'))}` : '');

const L = window.L;
const one = (s) => s.replace(/(ch|sh)es$/, '$1').replace(/ies$/, 'y').replace(/([^s])s$/, '$1');

// Words for the kinds the map already has (PLACES and ROUTES ids).
const WORDS = {
  dog_park: ['dog park', 'dog area', 'dog run', 'dog field', 'off leash', 'off lead', 'dog playground', 'place to walk my dog', 'hondenweide', 'losloopweide', 'hondenlosloopweide', 'hondenzone', 'hondenpark', 'πάρκο σκύλων', 'πάρκο για σκύλους', 'χώρος σκύλων', 'σκύλος', 'σκυλιά'],
  playground: ['playground', 'play area', 'play ground', 'swing', 'slide', 'sandpit', 'sandbox', 'climbing frame', 'kids play', 'children play', 'speeltuin', 'speelplein', 'speelplaats', 'aire de jeux', 'παιδική χαρά', 'παιδικές χαρές', 'κούνια', 'τσουλήθρα'],
  park: ['park', 'green space', 'greenery', 'garden', 'public garden', 'stadspark', 'parc', 'πάρκο', 'πάρκα', 'πράσινο', 'κήπος', 'άλσος'],
  drinking_water: ['drinking water', 'drinking fountain', 'water fountain', 'water tap', 'water point', 'tap water', 'fill my bottle', 'refill', 'water', 'drink', 'drinkwater', 'drinkfontein', 'waterpunt', 'kraantjeswater', 'βρύση', 'βρύσες', 'πόσιμο νερό', 'νερό', 'νερό βρύσης', 'κρήνη'],
  toilets: ['toilet', 'public toilet', 'wc', 'loo', 'restroom', 'rest room', 'bathroom', 'washroom', 'lavatory', 'pee', 'urinal', 'plaszuil', 'toiletten', 'openbaar toilet', 'sanitair', 'toilettes', 'τουαλέτα', 'τουαλέτες', 'δημόσια τουαλέτα', 'δημόσιες τουαλέτες', 'wc', 'αποχωρητήριο', 'μπάνιο'],
  waste_basket: ['litter bin', 'bin', 'trash', 'trash can', 'trash bin', 'garbage', 'garbage can', 'garbage bin', 'rubbish', 'rubbish bin', 'waste bin', 'waste basket', 'wastebasket', 'dustbin', 'litter', 'dog poo bin', 'poop bag', 'vuilbak', 'vuilnisbak', 'afvalbak', 'afvalbakje', 'vuilbakje', 'poubelle', 'κάδος', 'κάδοι', 'κάδος απορριμμάτων', 'καλάθι απορριμμάτων', 'σκουπίδια', 'σκουπιδοτενεκές'],
  recycling: ['recycling', 'recycle', 'recycling bin', 'recycling point', 'batteries', 'battery', 'cooking oil', 'sorteerstraat', 'recyclagepunt', 'ανακύκλωση', 'μπλε κάδος', 'κάδος ανακύκλωσης', 'μπαταρίες'],
  recycling_park: ['container park', 'containerpark', 'recycling park', 'recyclagepark', 'recycling centre', 'recycling center', 'dump', 'waste disposal', 'bulky waste', 'grofvuil', 'electronics recycling', 'old furniture', 'mattress', 'paint', 'chemical waste', 'garden waste', 'rubble', 'puin', 'snoeihout', 'parc a conteneurs', 'dechetterie'],
  glass: ['glass', 'bottle bank', 'glass container', 'glass bin', 'glass recycling', 'bottles', 'jars', 'empty bottles', 'glasbol', 'glascontainer', 'glasbak', 'bulle a verre', 'γυαλί', 'μπουκάλια', 'καμπάνα ανακύκλωσης', 'ανακύκλωση γυαλιού'],
  clothes: ['clothes container', 'textile container', 'old clothes', 'clothes', 'donate clothes', 'shoes', 'textiles', 'kledingcontainer', 'textielcontainer', 'kleding', 'oude kleren', 'kledij', 'ρούχα', 'κάδος ρούχων', 'παλιά ρούχα', 'παπούτσια'],
  car_sharing: ['car sharing', 'shared car', 'cambio', 'getaround', 'poppy', 'partago', 'degage', 'autodelen', 'deelauto', 'deelwagen', 'κοινόχρηστο αυτοκίνητο', 'κοινόχρηστα αυτοκίνητα'],
  bike_rental: ['bike rental', 'bicycle rental', 'rent a bike', 'shared bike', 'bike share', 'blue bike', 'blue-bike', 'velo', 'fietsverhuur', 'deelfiets', 'κοινόχρηστο ποδήλατο', 'κοινόχρηστα ποδήλατα', 'ενοικίαση ποδηλάτου'],
  charging: ['ev charging', 'charging station', 'charging point', 'charger', 'electric car', 'laadpaal', 'laadpunt', 'oplaadpunt', 'φόρτιση', 'φορτιστής', 'σταθμός φόρτισης', 'ηλεκτρικό αυτοκίνητο'],
  book_exchange: ['book exchange', 'free books', 'little free library', 'book box', 'bookcase', 'public bookcase', 'give box', 'give away box', 'free stuff', 'minibieb', 'boekenruilkast', 'boekenkast', 'weggeefkast', 'ruilkast', 'ανταλλαγή βιβλίων', 'δωρεάν βιβλία', 'ανταλλακτική βιβλιοθήκη'],
  second_hand: ['second hand', 'second-hand', 'secondhand', 'thrift shop', 'thrift store', 'charity shop', 'kringwinkel', 'de kringwinkel', 'tweedehands', 'vintage', 'repair cafe', 'repair café', 'herstel', 'herstelcafe', 'μεταχειρισμένα', 'παλαιοπωλείο', 'κοινωνικό παντοπωλείο'],
  community_centre: ['community centre', 'community center', 'neighbourhood centre', 'neighborhood center', 'buurtcentrum', 'buurthuis', 'dienstencentrum', 'ontmoetingscentrum', 'wijkcentrum', 'centre communautaire', 'κέντρο γειτονιάς', 'πολιτιστικό κέντρο', 'κέντρο κοινότητας', 'ΚΑΠΗ'],
  pharmacy: ['pharmacy', 'chemist', 'drugstore', 'medicine', 'apotheek', 'apotheek van wacht', 'pharmacy on duty', 'pharmacie', 'φαρμακείο', 'φαρμακεία', 'εφημερεύον φαρμακείο', 'φάρμακα'],
  bench: ['bench', 'seat', 'sit down', 'place to sit', 'somewhere to sit', 'sitting', 'zitbank', 'bankje', 'zitbankje', 'banc', 'παγκάκι', 'παγκάκια', 'πάγκος', 'να κάτσω', 'κάθισμα'],
  picnic_table: ['picnic table', 'picnic', 'picnic spot', 'picknicktafel', 'picknick', 'πικνίκ', 'τραπέζι πικνίκ'],
  fitness_station: ['outdoor fitness', 'outdoor gym', 'fitness', 'calisthenics', 'pull up bar', 'workout', 'exercise', 'fitness toestel', 'buitenfitness', 'υπαίθριο γυμναστήριο', 'όργανα γυμναστικής', 'γυμναστική'],
  viewpoint: ['viewpoint', 'view', 'lookout', 'panorama', 'scenic view', 'uitzichtpunt', 'uitkijkpunt', 'uitzicht', 'θέα', 'σημείο θέας', 'πανοραμική θέα', 'πανόραμα'],
  bicycle_repair: ['bike repair', 'bicycle repair', 'bike repair station', 'bike pump', 'bicycle pump', 'tyre pump', 'tire pump', 'pump', 'fietspomp', 'fietsherstelpunt', 'fietsrepair', 'επισκευή ποδηλάτου', 'τρόμπα'],
  bicycle_parking: ['bike parking', 'bicycle parking', 'bike rack', 'bicycle rack', 'bike stand', 'park my bike', 'fietsenstalling', 'fietsparking', 'fietsrek', 'fietsenrek', 'στάθμευση ποδηλάτων', 'πάρκινγκ ποδηλάτων', 'σταντ ποδηλάτων'],
  supermarket: ['supermarket', 'grocery', 'groceries', 'grocery store', 'food shop', 'supermarkt', 'colruyt', 'delhaize', 'aldi', 'lidl', 'carrefour', 'spar', 'okay', 'σούπερ μάρκετ', 'σουπερμάρκετ', 'μάρκετ', 'μίνι μάρκετ', 'ψώνια', 'σκλαβενίτης', 'μασούτης', 'μαρκετ ιν'],
  hospital: ['hospital', 'emergency', 'emergency room', 'a and e', 'ziekenhuis', 'spoed', 'spoedgevallen', 'hopital', 'νοσοκομείο', 'νοσοκομεία', 'εφημερεύον νοσοκομείο', 'επείγοντα', 'ΤΕΠ'],
  school: ['school', 'primary school', 'secondary school', 'basisschool', 'middelbare school', 'ecole', 'σχολείο', 'σχολεία', 'δημοτικό', 'γυμνάσιο', 'λύκειο'],
  childcare: ['kindergarten', 'nursery', 'daycare', 'day care', 'childcare', 'creche', 'kinderopvang', 'kleuterschool', 'kribbe', 'παιδικός σταθμός', 'παιδικοί σταθμοί', 'νηπιαγωγείο', 'βρεφονηπιακός σταθμός'],
  sports: ['sports centre', 'sports center', 'sport', 'sports', 'football pitch', 'soccer field', 'basketball court', 'tennis court', 'pitch', 'court', 'gym', 'fitness centre', 'sporthal', 'voetbalveld', 'sportcentrum', 'γήπεδο', 'γήπεδα', 'αθλητικό κέντρο', 'κολυμβητήριο', 'γυμναστήριο', 'μπάσκετ', 'ποδόσφαιρο', 'τένις'],
  post_office: ['post office', 'post', 'mail', 'parcel', 'parcel locker', 'bpost', 'postkantoor', 'pakjesautomaat', 'postpunt', 'ταχυδρομείο', 'ΕΛΤΑ', 'δέμα', 'δέματα', 'courier'],
  townhall: ['town hall', 'city hall', 'stadhuis', 'gemeentehuis', 'city services', 'provinciehuis', 'administration', 'δημαρχείο', 'ΚΕΠ'],
  police: ['police', 'police station', 'politie', 'commissariaat', 'politiekantoor', 'αστυνομία', 'αστυνομικό τμήμα'],
  fire_station: ['fire station', 'fire brigade', 'firefighters', 'brandweer', 'brandweerkazerne', 'πυροσβεστική', 'πυροσβεστικός σταθμός', 'πυροσβέστες'],
  bus_stop: ['bus stop', 'bus', 'busstop', 'bus station', 'de lijn', 'bushalte', 'halte', 'public transport', 'arret de bus', 'στάση', 'στάσεις', 'στάση λεωφορείου', 'λεωφορείο', 'ΟΑΣΘ', 'συγκοινωνία'],
  station: ['train station', 'train', 'railway station', 'station', 'rail', 'nmbs', 'sncb', 'treinstation', 'gare', 'σταθμός τρένου', 'σιδηροδρομικός σταθμός', 'τρένο', 'ΟΣΕ', 'Hellenic Train'],
  metro: ['metro', 'metro station', 'subway', 'underground', 'tube', 'premetro', 'metrostation', 'métro', 'μετρό', 'σταθμός μετρό', 'στάση μετρό'],
  library: ['library', 'books', 'book', 'bibliotheek', 'bib', 'bibliotheque', 'βιβλιοθήκη', 'βιβλιοθήκες', 'βιβλία'],
  defibrillator: ['defibrillator', 'aed', 'defib', 'heart attack', 'cardiac', 'defibrillatie', 'hartstilstand', 'defibrillateur', 'απινιδωτής', 'απινιδωτές', 'καρδιακή ανακοπή', 'έμφραγμα'],
  walk_routes: ['walking route', 'walk', 'walking', 'hiking route', 'hike', 'hiking', 'trail', 'footpath route', 'wandelroute', 'wandelen', 'πεζοπορία', 'πεζοπορική διαδρομή', 'περπάτημα', 'μονοπάτι'],
  cycle_routes: ['cycle route', 'cycling route', 'bike route', 'bicycle route', 'cycling', 'bike ride', 'fietsroute', 'fietsen', 'ποδηλατική διαδρομή', 'ποδηλασία', 'ποδήλατο'],
  mtb_routes: ['mountain bike', 'mountain bike trail', 'mtb', 'mtb trail', 'mountainbike', 'mountainbikeroute', 'ορεινή ποδηλασία', 'ορεινό ποδήλατο'],
  cycle_network: ['cycle junction', 'cycle node', 'cycling junction', 'fietsknooppunt', 'knooppunt', 'bike junction', 'junction network', 'knooppuntennetwerk', 'fietsnetwerk'],
  walk_network: ['walking junction', 'walking node', 'hiking junction', 'wandelknooppunt', 'wandelnetwerk'],
};

// More kinds of place, looked up on OpenStreetMap only when someone asks for them.
const EXTRA = [
  { id: 'bakery', name: 'Bakeries', icon: '🥖', color: '#b45309', osm: ['["shop"="bakery"]'], words: ['bakery', 'bread', 'baker', 'bakker', 'bakkerij', 'boulangerie'] },
  { id: 'cafe', name: 'Cafés', icon: '☕', color: '#92400e', osm: ['["amenity"="cafe"]'], words: ['cafe', 'coffee', 'coffee shop', 'koffie', 'koffiebar', 'tea room'] },
  { id: 'bar', name: 'Bars and pubs', icon: '🍺', color: '#a16207', osm: ['["amenity"="bar"]', '["amenity"="pub"]'], words: ['bar', 'pub', 'beer', 'drinks', 'kroeg', 'cafe bar', 'bier', 'biere'] },
  { id: 'restaurant', name: 'Restaurants', icon: '🍽️', color: '#be123c', osm: ['["amenity"="restaurant"]'], words: ['restaurant', 'eat', 'dinner', 'lunch', 'food', 'eten', 'eethuis'] },
  { id: 'fast_food', name: 'Fast food and fries', icon: '🍟', color: '#d97706', osm: ['["amenity"="fast_food"]'], words: ['fast food', 'fries', 'chips', 'frituur', 'frietkot', 'snack', 'takeaway', 'take away', 'kebab', 'pizza'] },
  { id: 'ice_cream', name: 'Ice cream', icon: '🍦', color: '#db2777', osm: ['["amenity"="ice_cream"]', '["shop"="ice_cream"]'], words: ['ice cream', 'gelato', 'ijs', 'ijsje', 'ijssalon', 'glace'] },
  { id: 'atm', name: 'Cash machines', icon: '🏧', color: '#0f766e', osm: ['["amenity"="atm"]', '["atm"="yes"]'], words: ['atm', 'cash', 'cash machine', 'cashpoint', 'money', 'geldautomaat', 'bancontact', 'geld', 'batopin'] },
  { id: 'bank', name: 'Banks', icon: '🏦', color: '#1e40af', osm: ['["amenity"="bank"]'], words: ['bank', 'banks', 'kbc', 'belfius', 'ing', 'bnp'] },
  { id: 'post_box', name: 'Post boxes', icon: '📮', color: '#dc2626', osm: ['["amenity"="post_box"]'], words: ['post box', 'postbox', 'mailbox', 'letter box', 'send a letter', 'brievenbus'] },
  { id: 'doctor', name: 'Doctors and health centres', icon: '🩺', color: '#0891b2', osm: ['["amenity"="doctors"]', '["amenity"="clinic"]', '["healthcare"="doctor"]'], words: ['doctor', 'gp', 'general practitioner', 'clinic', 'health centre', 'health center', 'medical', 'huisarts', 'dokter', 'medecin'] },
  { id: 'dentist', name: 'Dentists', icon: '🦷', color: '#0e7490', osm: ['["amenity"="dentist"]'], words: ['dentist', 'tandarts', 'dentiste', 'teeth'] },
  { id: 'vet', name: 'Vets', icon: '🐾', color: '#7c3aed', osm: ['["amenity"="veterinary"]'], words: ['vet', 'veterinary', 'veterinarian', 'dierenarts', 'veterinaire'] },
  { id: 'parking', name: 'Car parks', icon: '🚗', color: '#2563eb', osm: ['["amenity"="parking"]["access"!~"private|customers|no"]'], words: ['car park', 'parking', 'parking lot', 'park my car', 'parking garage', 'parkeergarage', 'parkeerplaats', 'parkeren'] },
  { id: 'fuel', name: 'Petrol stations', icon: '⛽', color: '#ca8a04', osm: ['["amenity"="fuel"]'], words: ['petrol', 'petrol station', 'gas station', 'fuel', 'tankstation', 'benzine', 'diesel'] },
  { id: 'taxi', name: 'Taxi ranks', icon: '🚕', color: '#eab308', osm: ['["amenity"="taxi"]'], words: ['taxi', 'cab', 'taxi rank', 'taxistandplaats'] },
  { id: 'university', name: 'University buildings', icon: '🎓', color: '#1e3a8a', osm: ['["amenity"="university"]', '["amenity"="college"]'], words: ['university', 'campus', 'college', 'hogeschool', 'universiteit', 'faculty'] },
  { id: 'church', name: 'Places of worship', icon: '⛪', color: '#78716c', osm: ['["amenity"="place_of_worship"]'], words: ['church', 'place of worship', 'mosque', 'synagogue', 'temple', 'chapel', 'kerk', 'kapel', 'moskee', 'eglise', 'pray'] },
  { id: 'museum', name: 'Museums and galleries', icon: '🖼️', color: '#7c2d12', osm: ['["tourism"="museum"]', '["tourism"="gallery"]'], words: ['museum', 'gallery', 'art gallery', 'exhibition', 'musee'] },
  { id: 'culture', name: 'Cinemas and theatres', icon: '🎭', color: '#6d28d9', osm: ['["amenity"="cinema"]', '["amenity"="theatre"]', '["amenity"="arts_centre"]'], words: ['cinema', 'movie', 'movies', 'film', 'theatre', 'theater', 'concert hall', 'arts centre', 'bioscoop', 'schouwburg', 'cultuurcentrum'] },
  { id: 'hotel', name: 'Hotels and hostels', icon: '🏨', color: '#0f766e', osm: ['["tourism"="hotel"]', '["tourism"="hostel"]', '["tourism"="guest_house"]'], words: ['hotel', 'hostel', 'guest house', 'bed and breakfast', 'b and b', 'bnb', 'place to stay', 'sleep', 'accommodation', 'jeugdherberg'] },
  { id: 'swimming', name: 'Swimming pools', icon: '🏊', color: '#0284c7', osm: ['["leisure"="sports_centre"]["sport"~"swimming"]', '["leisure"="swimming_pool"]["access"!~"private|no|customers"]'], words: ['swimming pool', 'swimming', 'swim', 'pool', 'zwembad', 'zwemmen', 'piscine'] },
  { id: 'shelter', name: 'Shelters', icon: '⛱️', color: '#64748b', osm: ['["amenity"="shelter"]'], words: ['shelter', 'cover from rain', 'rain shelter', 'schuilhut', 'afdak'] },
  { id: 'tourist_info', name: 'Tourist information', icon: 'ℹ️', color: '#2563eb', osm: ['["tourism"="information"]["information"="office"]'], words: ['tourist information', 'tourist info', 'tourism office', 'visitor centre', 'information', 'info', 'toerisme'] },
];

// The map's own layers: asking for one turns it on.
const LAYER_WORDS = {
  flood: ['flood', 'flooding', 'flood risk', 'flood zone', 'flood map', 'overstroming', 'overstromingsgebied', 'watertoets'],
  floodrain: ['heavy rain flooding', 'rain flooding', 'pluvial flooding', 'water on the street', 'wateroverlast'],
  noise: ['noise', 'traffic noise', 'road noise', 'loud', 'quiet', 'quiet street', 'geluid', 'lawaai'],
  zoning: ['zoning', 'land use plan', 'gewestplan', 'bestemming', 'building rules', 'χρήσεις γης', 'πολεοδομικό σχέδιο', 'ΓΠΣ', 'όροι δόμησης'],
  plans: ['rup', 'bpa', 'ruimtelijk uitvoeringsplan', 'bestemmingsplan', 'zoning plan', 'newer zoning', 'dsi'],
  heritage: ['monument', 'monuments', 'heritage', 'protected building', 'historic building', 'erfgoed', 'beschermd monument', 'μνημείο', 'μνημεία', 'διατηρητέο'],
  soil: ['soil', 'soil type', 'soil map', 'bodem', 'bodemkaart', 'clay', 'sand', 'loam'],
  gwlevel: ['groundwater', 'groundwater level', 'water table', 'grondwater', 'grondwaterstand'],
  gwvuln: ['groundwater vulnerability', 'pollution risk'],
  radar: ['rain', 'rain radar', 'radar', 'weather', 'is it raining', 'regen', 'buienradar', 'βροχή', 'βρέχει', 'ραντάρ βροχής', 'καιρός'],
  airindex: ['air quality', 'air quality map', 'air pollution', 'pollution', 'smog', 'luchtkwaliteit', 'luchtvervuiling', 'qualite de l air', 'pollution de l air', 'ποιότητα αέρα', 'ρύπανση', 'ατμοσφαιρική ρύπανση', 'νέφος'],
  no2: ['no2', 'nitrogen dioxide', 'exhaust', 'traffic pollution', 'stikstofdioxide', 'uitlaatgas', 'dioxyde d azote', 'καυσαέρια', 'διοξείδιο του αζώτου'],
  pm25: ['fine dust', 'pm2.5', 'pm25', 'particulate matter', 'fijn stof', 'fijnstof', 'particules fines', 'σωματίδια', 'αιωρούμενα σωματίδια', 'σκόνη'],
  soot: ['soot', 'black carbon', 'roet', 'suie'],
  vehicles: ['live buses', 'live trains', 'where is my bus', 'where is my train', 'bus tracker', 'train tracker', 'moving buses', 'moving trains', 'live public transport', 'live tracking', 'πού είναι το λεωφορείο', 'λεωφορεία ζωντανά', 'ζωντανά λεωφορεία'],
  forests: ['forest', 'woods', 'wood', 'nature reserve', 'nature', 'bos', 'natuur', 'foret'],
  playzones: ['play zone', 'play in the woods', 'build a hut', 'free roam', 'speelzone', 'speelbos'],
  buildings: ['building footprint', 'buildings', 'gebouwen'],
  buildingage: ['building age', 'age of buildings', 'house age', 'how old are the houses', 'old houses', 'old buildings', 'construction year', 'year built', 'when was it built', 'built when',
    'bouwjaar', 'ouderdom', 'oude huizen', 'leeftijd gebouwen', 'annee de construction', 'age des batiments'],
  dtm: ['height', 'elevation', 'altitude', 'hill', 'hilly', 'terrain', 'hoogte'],
  worldcover: ['land cover', 'trees', 'tree cover', 'κάλυψη γης', 'δέντρα'],
  satellite: ['satellite', 'satellite image', 'satellite photo', 'satellite picture', 'latest satellite image', 'sentinel', 'sentinel 2', 'from space', 'satellietbeeld', 'satellietfoto', 'image satellite', 'δορυφόρος', 'δορυφορική εικόνα', 'δορυφορική φωτογραφία'],
};

// ---------- matching ----------
// Little words such as "the", "nearest" and the city's name, in the city's languages (js/stopwords.js).
const FILLER = searchStopWords(CITY);
const norm = (s) => foldText(String(s).replace(/&/g, ' and '));
const stem = (w) => (w.length > 4 ? w.replace(/(ch|sh|x)es$/, '$1').replace(/ies$/, 'y').replace(/([^su])s$/, '$1') : w.replace(/([^su])s$/, '$1'));
const words = (s) => norm(s).split(' ').filter(Boolean).map(stem);

function lev(a, b) {
  if (Math.abs(a.length - b.length) > 2) return 9;
  let prev = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    const cur = [i];
    for (let j = 1; j <= b.length; j++) cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    prev = cur;
  }
  return prev[b.length];
}

// The kind's name in each language the city translates it to ("Δημόσιες τουαλέτες" for "Public toilets").
const localNames = (name) => Object.values(TRANSLATIONS).map((names) => names?.[name]).filter(Boolean);

// Every kind with its words, prepared once.
const KINDS = [
  ...PLACES.map((p) => ({ kind: 'place', id: p.id, name: p.name, icon: p.icon, color: p.color, words: WORDS[p.id] || [] })),
  ...ROUTES.map((r) => ({ kind: 'route', id: r.id, name: r.name, icon: r.icon, color: r.color, words: WORDS[r.id] || [] })),
  ...EXTRA.map((x) => ({ kind: 'extra', ...x })),
  ...OVERLAYS.filter((o) => LAYER_WORDS[o.id] || SEARCH_WORDS[o.id]).map((o) => ({ kind: 'layer', id: o.id, name: o.name, icon: '🗺️', words: LAYER_WORDS[o.id] || [] })),
].map((k) => ({ ...k, words: [...k.words, ...(SEARCH_WORDS[k.id] || []), ...localNames(k.name)] })).map((k) => ({ ...k, terms: [...new Set([k.name, one(k.name), ...k.words].map((w) => words(w).filter((x) => !FILLER.has(x)).join(' ')))].filter(Boolean) }));

// How well a query matches a kind: 0 (not at all) to about 100.
function score(k, qw, q) {
  let best = 0;
  for (const t of k.terms) {
    if (!t) continue;
    if (t === q) return 100;
    const tw = t.split(' ');
    // The term appears as whole words inside the query ("where is a bin" contains "bin").
    for (let i = 0; i + tw.length <= qw.length; i++) {
      if (tw.every((w, j) => w === qw[i + j])) best = Math.max(best, 70 + 4 * tw.length - (qw.length - tw.length));
    }
    // A small typo in a word of five letters or more ("toillet", "playgroud").
    if (q.length >= 5 && t.length >= 5) {
      const d = lev(q, t);
      if (d <= (q.length >= 9 ? 2 : 1)) best = Math.max(best, 68 - 4 * d);
    }
  }
  return best;
}

// The kind a query asks for, or null when it reads like an address or a place name.
function interpret(text) {
  const all = words(text);
  const qw = all.filter((w) => !FILLER.has(w));
  if (!qw.length) return null;
  const q = qw.join(' ');
  let top = null;
  for (const k of KINDS) {
    const s = score(k, qw, q);
    if (s >= 60 && (!top || s > top.s)) top = { k, s };
  }
  // Street names with a place word inside ("Parkstraat", "Stationsstraat") never match, since only
  // whole words count. A house number means an address: "Bus 2" or "Parkstraat 10" go to the address search.
  if (top && top.s < 100 && /\d/.test(text)) return null;
  return top?.k || null;
}

// A single word of four letters or more that starts a kind's word ("toil", "playg"), for Enter
// pressed before the word is finished.
function prefixKind(text) {
  const q = words(text).filter((w) => !FILLER.has(w)).join(' ');
  if (q.length < 4 || q.includes(' ')) return null;
  return KINDS.find((k) => k.kind !== 'layer' && k.terms.some((t) => t.startsWith(q))) || null;
}

// Up to `n` kinds whose words start like what the visitor is typing (all local, no network).
function suggest(text, n = 5) {
  const qw = words(text).filter((w) => !FILLER.has(w));
  const q = qw.join(' ');
  if (q.length < 2) return [];
  const hits = [];
  for (const k of KINDS) {
    let s = score(k, qw, q);
    for (const t of k.terms) {
      if (t.startsWith(q)) s = Math.max(s, 60 + q.length - t.length / 10);
      else if (t.split(' ').some((w) => w.startsWith(q))) s = Math.max(s, 50);
    }
    if (s >= 50) hits.push({ k, s });
  }
  return hits.sort((a, b) => b.s - a.s).slice(0, n).map((h) => h.k);
}

// ---------- the search box ----------
// `ctx` comes from main.js: { map, placesReady, routesReady, getPlaces, getRoutes, getPoint,
// showLayer(id), drill(lat, lon, opts), walkLabel(d), travelMode() }. walkLabel follows the travel
// profile the visitor picked on the Nearby section (walking, bike, ...).
export function initFind(ctx) {
  const { map } = ctx;
  const input = $('#q');
  const msg = $('#search-msg');
  const box = $('#find');
  const found = L.layerGroup().addTo(map);
  let here = null; // last known position of the visitor, when they shared it
  let last = null; // the kind on screen, to redo the search from another origin
  let lastWant;
  let seq = 0;

  input.placeholder = t('find.placeholder');
  input.setAttribute('aria-label', t('search.aria'));

  const say = (t, ms) => { msg.textContent = t; clearTimeout(say.t); if (ms) say.t = setTimeout(() => { msg.textContent = ''; }, ms); };
  const open = (html) => { box.innerHTML = html; box.hidden = false; document.body.classList.add('find-open'); };
  const close = () => { box.hidden = true; box.innerHTML = ''; document.body.classList.remove('find-open'); };
  const clear = () => { found.clearLayers(); last = null; close(); ctx.changed?.(); };

  const inCity = (p) => distance(p, { lat: CITY.center[0], lon: CITY.center[1] }) < (CITY.searchRadius || 12000);

  // The street names, read the first time the visitor puts the cursor in the box.
  let streets = [];
  let streetsAsked = false;
  const wantStreets = () => {
    if (streetsAsked) return;
    streetsAsked = true;
    loadStreets().then((list) => {
      streets = streetIndex(list);
      if (streets.length && document.activeElement === input && input.value.trim()) showSuggestions();
    }).catch(() => { /* no street list: suggestions are kinds only */ });
  };
  const STREET = { kind: 'street', icon: '🛣️', color: '#475569' };

  // A street picked from the suggestions: its line on the map, and the core sample at its middle.
  function showStreet(st) {
    ++seq;
    found.clearLayers();
    close();
    say('');
    input.value = st.name;
    input.blur();
    last = { ...STREET, id: st.osm, name: st.name, street: st };
    ctx.changed?.();
    document.body.classList.add('welcome-hidden');
    const lines = (st.lines || []).filter((l) => l.length > 1);
    // The street is drawn once the map has flown to it, then traces itself (js/reveal.js).
    const my = seq;
    const drawStreet = () => {
      if (my !== seq) return;
      const drawn = lines.map((l) => L.polyline(l, { color: '#fff', weight: 9, opacity: 0.9, interactive: false }).addTo(found));
      for (const l of lines) {
        drawn.push(L.polyline(l, { color: '#ea580c', weight: 5, opacity: 0.95 })
          .bindTooltip(esc(st.name) + (st.area ? ` · ${esc(st.area)}` : ''), { sticky: true }).addTo(found));
      }
      trace(drawn);
    };
    ctx.drill(st.lat, st.lon, { pan: !lines.length });
    if (askFor) { drawStreet(); return askDone(); }
    if (lines.length) {
      const phone = matchMedia('(max-width: 760px)').matches;
      const top = $('#top').getBoundingClientRect().bottom + 30;
      const core = $('#core');
      const right = core && !phone ? core.offsetWidth + 40 : 50;
      const bottom = core && phone ? core.offsetHeight + 30 : 50;
      setTimeout(() => {
        if (my !== seq) return;
        map.flyToBounds(lines.flat(), { paddingTopLeft: [50, top], paddingBottomRight: [right, bottom], maxZoom: 18, duration: 0.8 });
        afterMove(map, drawStreet);
      }, 50);
    }
  }

  // Where "nearest" is measured from. By default the visitor: the browser asks them once for
  // their location. If they say no, are outside the city or the browser cannot tell, the spot they
  // drilled stands in; with no spot either, the panel asks them for one (an address or a map
  // click) instead of measuring from somewhere arbitrary. `want` forces one.
  let denied = false;
  async function origin(want) {
    const spot = ctx.getPoint();
    const centre = () => { const c = map.getCenter(); return { lat: c.lat, lon: c.lng, label: t('find.from.centre'), key: 'centre' }; };
    if (want === 'centre') return centre();
    if (want === 'spot' && spot) return { ...spot, label: t('find.from.spot'), key: 'spot' };
    let note = '';
    if (want === 'me' || !denied) {
      say(t('find.locating'));
      const p = await locate();
      if (p.pos && inCity(p.pos)) return { ...p.pos, label: t('find.from.me'), key: 'me' };
      if (p.pos) note = t('find.where_outside', { city: CITY.name });
      else if (p.denied) { denied = true; note = t('find.where_denied'); }
      else note = t('find.where_unknown');
    } else {
      note = t('find.where_denied_short');
    }
    if (spot) return { ...spot, label: t('find.from.spot'), key: 'spot', note };
    return { ...centre(), note, ask: true };
  }

  // No location and no drilled spot: instead of guessing, ask where to measure from. The kind
  // waits in `askFor` (for an address search) or `picking` (for the next map click) until the
  // visitor gives a place, then the search runs again from there.
  let askFor = null;
  let picking = null;
  // main.js calls this after it drills the visitor's single tap on the map, so the spot exists by
  // the time the search runs again from it.
  const mapPicked = () => {
    const k = picking;
    picking = null;
    if (k) findKind(k, 'spot');
  };
  const stopAsking = () => { askFor = null; picking = null; };
  function askWhere(k, note) {
    say('');
    const ref = `${k.kind}:${k.id}`;
    open(`<div class="find-head"><span class="find-emo" style="--c:${k.color || '#ea580c'}">${k.icon}</span>
        <div><b>${esc(t('find.where_title'))}</b><small>${esc(note)}</small></div>
        <button type="button" class="x find-x" aria-label="Close results">×</button></div>
      <p class="find-note">${esc(t('find.where_ask', { what: tn(k.name).toLowerCase() }))}</p>
      <div class="find-foot"><button type="button" class="find-me" data-ask-address="${esc(ref)}">🔍 ${esc(t('find.where_address'))}</button>
        <button type="button" class="find-me" data-ask-map="${esc(ref)}">🗺️ ${esc(t('find.where_map'))}</button></div>`);
    box.dataset.mode = 'results';
  }
  const askDone = () => { const k = askFor; askFor = null; if (k) findKind(k, 'spot'); };

  // Ask the browser for the visitor's position. Resolves {pos} or {denied} or {} (unavailable).
  // A fresh fix from the my-location button is used as is; a new one is shared with it, so the
  // blue dot shows where the distances are measured from.
  function locate() {
    const fix = ctx.myFix?.();
    if (fix && Date.now() - fix.time < 60000) { here = { lat: fix.lat, lon: fix.lon }; return Promise.resolve({ pos: here }); }
    if (!navigator.geolocation) return Promise.resolve({});
    return new Promise((res) => navigator.geolocation.getCurrentPosition(
      (p) => { here = { lat: p.coords.latitude, lon: p.coords.longitude }; ctx.sawFix?.(p.coords); res({ pos: here }); },
      (e) => res(e.code === 1 ? { denied: true } : {}),
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 60000 },
    ));
  }


  // The points of a kind, as [{lat, lon, name, tags, osm}]. Kinds the map already loaded for all
  // of the city come from there; if that load failed or came back empty, and for the extra kinds,
  // a small query around the starting point asks OpenStreetMap directly.
  async function pointsOf(k, from) {
    if (k.kind === 'place') {
      await ctx.placesReady();
      const all = ctx.getPlaces()?.[k.id];
      if (all?.length) return all;
      const p = PLACES.find((x) => x.id === k.id);
      if (p.points) return bundledPoints(p);
      const pts = await loadNear(k.id, placeSelectors(p), from.lat, from.lon);
      pts.own = true; // not on the map layer: draw them here
      return pts;
    }
    if (k.kind === 'extra') {
      const pts = await loadNear(k.id, k.osm.map((f) => `nwr${f}`), from.lat, from.lon);
      pts.own = true;
      return pts;
    }
    if (k.kind === 'route') {
      await ctx.routesReady();
      const rs = ctx.getRoutes()?.[k.id];
      if (!rs) return null;
      // The nearest point of each route.
      return rs.map((rt) => {
        let best = null;
        for (const line of rt.lines) for (const [lat, lon] of line) {
          const d = distance(from, { lat, lon });
          if (!best || d < best.d) best = { lat, lon, d };
        }
        return best && { lat: best.lat, lon: best.lon, name: rt.name || rt.ref, tags: rt.ref && rt.ref !== rt.name ? { ref: rt.ref } : {}, osm: rt.osm };
      }).filter(Boolean);
    }
    return null;
  }

  async function findKind(k, want) {
    const my = ++seq;
    stopAsking();
    last = k;
    lastWant = want;
    ctx.changed?.();
    if (k.kind === 'layer') {
      ctx.showLayer(k.id);
      close();
      found.clearLayers();
      say(k.id === 'satellite' ? t('find.satellite') : t('find.layer_on', { name: tn(k.name) }), 5000);
      return;
    }
    close();
    document.body.classList.add('welcome-hidden'); // the visitor has found their way in
    say(`${k.icon} ${t('find.looking', { name: tn(k.name).toLowerCase() })}`);
    const from = await origin(want);
    if (my !== seq) return;
    if (from.ask) return askWhere(k, from.note);
    say(`${k.icon} ${t('find.looking', { name: tn(k.name).toLowerCase() })}`);
    let pts;
    try { pts = await pointsOf(k, from); } catch { pts = null; }
    if (my !== seq) return;
    if (!pts) {
      say('');
      open(`<div class="find-head"><span class="find-emo" style="--c:${k.color || '#ea580c'}">${k.icon}</span>
        <div><b>${esc(t('find.busy'))}</b><small>${esc(t('find.busy_text', { name: tn(k.name).toLowerCase() }))}</small></div>
        <button type="button" class="x find-x" aria-label="${esc(t('sky.close'))}">×</button></div>
        <div class="find-foot"><button type="button" class="find-me" data-retry="1">↻ ${esc(t('ab.retry'))}</button><span>${esc(t('find.data'))}</span></div>`);
      box.dataset.mode = 'results';
      return;
    }
    say('');
    const near = pts.map((p) => ({ ...p, d: distance(from, p) })).sort((a, b) => a.d - b.d);
    near.own = pts.own;
    if (k.kind === 'place' && !pts.own) ctx.showLayer(k.id); // the whole layer, so the rest are on the map too
    list(k, near, from);
    draw(k, near, from);
  }

  const ENGINE = { bike: 'fossgis_osrm_bike', car: 'fossgis_osrm_car' };
  const dirUrl = (from, p) => `https://www.openstreetmap.org/directions?engine=${ENGINE[ctx.travelMode?.()] || 'fossgis_osrm_foot'}&route=${from.lat.toFixed(5)},${from.lon.toFixed(5)};${p.lat.toFixed(5)},${p.lon.toFixed(5)}`;
  const popup = (k, p, from) => `<b>${esc(p.name || one(tn(k.name)))}</b><br><small>${esc(t('find.dist_from', { d: ctx.walkLabel(p.d), from: from.label }))}${accessNote(p)}</small>` +
    Object.entries(p.tags || {}).slice(0, k.kind === 'place' && PLACES.find((x) => x.id === k.id)?.points ? 3 : 4).map(([t, v]) => `<br><small>${esc(t.replace(/_/g, ' '))}: ${esc(v)}</small>`).join('') +
    [p.link, PLACES.find((x) => x.id === k.id)?.link].filter(Boolean).map((l) => `<br><small><a href="${esc(l.href)}" target="_blank" rel="noopener">${esc(l.text)} ↗</a></small>`).join('') +
    `<br><small><a href="${esc(dirUrl(from, p))}" target="_blank" rel="noopener">${esc(t('find.directions'))} ↗</a>` +
    (p.osm ? ` · <a href="https://www.openstreetmap.org/${esc(p.osm)}" target="_blank" rel="noopener">OpenStreetMap ↗</a>` : '') + '</small>';

  const TOP = 5;
  function draw(k, near, from) {
    found.clearLayers();
    // Mark where distances are measured from (the drilled spot already has its own pin).
    if (from.key === 'me') {
      L.circleMarker([from.lat, from.lon], { radius: 7, color: '#fff', weight: 3, fillColor: '#2563eb', fillOpacity: 1 }).bindTooltip(t('find.you')).addTo(found);
    } else if (from.key === 'centre') {
      L.circleMarker([from.lat, from.lon], { radius: 6, color: '#ea580c', weight: 3, fillColor: '#fff', fillOpacity: 1 }).bindTooltip(t('find.measured')).addTo(found);
    }
    // Kinds that are not a map layer of their own get all their markers here.
    if (near.own) {
      for (const p of near.slice(TOP)) {
        L.marker([p.lat, p.lon], { icon: L.divIcon({ className: 'poi', html: `<span style="--c:${k.color}"><b>${k.icon}</b></span>`, iconSize: [30, 30], iconAnchor: [15, 30], popupAnchor: [0, -28] }), title: p.name || one(tn(k.name)) })
          .bindPopup(() => popup(k, p, from)).addTo(found);
      }
    }
    near.slice(0, TOP).forEach((p, i) => {
      p.marker = L.marker([p.lat, p.lon], {
        zIndexOffset: 1000 - i,
        icon: L.divIcon({ className: 'poi find-hit', html: `<span style="--c:${k.color || '#ea580c'}"><b>${k.icon}</b></span><i>${i + 1}</i>`, iconSize: [36, 36], iconAnchor: [18, 36], popupAnchor: [0, -34] }),
        title: p.name || one(tn(k.name)),
      }).bindPopup(() => popup(k, p, from)).addTo(found);
    });
    // Fit the start and the three nearest, clear of the header, this list and the core sample panel.
    const pts = [[from.lat, from.lon], ...near.slice(0, 3).filter((p) => p.d < 3000).map((p) => [p.lat, p.lon])];
    if (pts.length < 2) return;
    const phone = matchMedia('(max-width: 760px)').matches;
    const top = Math.max($('#top').getBoundingClientRect().bottom, box.hidden ? 0 : box.getBoundingClientRect().bottom) + 30;
    const core = document.body.classList.contains('has-core') ? $('#core') : null;
    const right = core && !phone ? core.offsetWidth + 40 : 50;
    const bottom = core && phone ? core.offsetHeight + 30 : 50;
    map.flyToBounds(pts, { paddingTopLeft: [50, top], paddingBottomRight: [right, bottom], maxZoom: 18, duration: 0.9 });
  }

  function list(k, near, from) {
    const rows = near.slice(0, TOP).map((p, i) => `<li><button type="button" data-i="${i}"><i>${i + 1}</i>
        <span><b>${esc(p.name || one(tn(k.name)))}</b><small>${esc(ctx.walkLabel(p.d))}${accessNote(p)}</small></span></button></li>`).join('');
    const spot = ctx.getPoint();
    const btns = [
      from.key !== 'me' && `<button type="button" class="find-me" data-from="me">📍 ${esc(t('find.near.me'))}</button>`,
      spot && from.key !== 'spot' && `<button type="button" class="find-me" data-from="spot">⛏️ ${esc(t('find.near.spot'))}</button>`,
      from.key !== 'centre' && `<button type="button" class="find-me" data-from="centre">${esc(t('find.near.centre'))}</button>`,
    ].filter(Boolean).join('');
    open(`<div class="find-head"><span class="find-emo" style="--c:${k.color || '#ea580c'}">${k.icon}</span>
        <div><b>${esc(t(near.length ? 'find.nearest' : 'find.none_found', { name: tn(k.name).toLowerCase() }))}</b>
        <small>${esc(t('find.from', { from: from.label }))}${near.length > TOP ? ` · ${esc(t('find.found_all', { n: near.length }))}` : ''}</small></div>
        <button type="button" class="x find-x" aria-label="${esc(t('find.close_results'))}">×</button></div>
      ${from.note ? `<p class="find-note">${esc(from.note)}</p>` : ''}
      ${rows ? `<ol class="find-list">${rows}</ol>` : `<p class="muted find-none">${esc(t('find.none_5km'))}</p>`}
      <div class="find-foot">${btns}<span>${esc(t('find.data'))}</span></div>`);
    box._near = near;
    box.dataset.mode = 'results';
  }

  // "bus to <address>": the door-to-door panel takes it from here (js/get-there.js).
  function goThere(trip) {
    ++seq;
    stopAsking();
    clear();
    say('');
    input.blur();
    ctx.getThere(trip);
  }

  // Address or place-name search (OpenStreetMap Nominatim, only on Enter or a click, never while
  // typing). One answer: straight there. Several (two "Kerkstraat"s, a name in two villages): a
  // short list to pick from.
  async function findAddress(q) {
    const my = ++seq;
    clear();
    say(t('search.searching'));
    try {
      const r = await politeFetch(`https://nominatim.openstreetmap.org/search?${new URLSearchParams({ format: 'jsonv2', limit: '5', addressdetails: '1', countrycodes: CITY.geocoder.countrycodes, viewbox: CITY.geocoder.viewbox.join(','), bounded: '1', q })}`);
      const j = await r.json();
      if (my !== seq) return;
      if (!j.length) { say(t('search.not_found', { city: CITY.name }), 5000); return; }
      say('');
      // The same spot twice (a building and its address) counts once.
      const hits = j.filter((h, i) => !j.slice(0, i).some((o) => distance({ lat: +o.lat, lon: +o.lon }, { lat: +h.lat, lon: +h.lon }) < 30));
      if (hits.length === 1) { input.blur(); ctx.drill(+hits[0].lat, +hits[0].lon, { pan: true }); if (askFor) askDone(); return; }
      const rows = hits.map((h, i) => { const p = shortPlace(h); return `<li><button type="button" data-hit="${i}"><i>${i + 1}</i>
        <span><b>${esc(p.title)}</b><small>${esc(p.sub)}</small></span></button></li>`; }).join('');
      open(`<div class="find-head"><span class="find-emo">🔎</span>
          <div><b>${esc(t('search.results_title', { q }))}</b><small>${esc(t('search.results_hint'))}</small></div>
          <button type="button" class="x find-x" aria-label="Close results">×</button></div>
        <ol class="find-list">${rows}</ol>
        <div class="find-foot"><span>${esc(t('search.results_source'))}</span></div>`);
      box._hits = hits;
      box.dataset.mode = 'results';
    } catch { say(t('search.unavailable'), 4000); }
  }

  // What the box offers for the text so far: kinds of place and streets, all local. Streets come
  // first when the text reads like a street name (it starts one) and no kind matches outright.
  function suggestions(text) {
    const strong = interpret(text);
    const ks = suggest(text);
    const ss = matchStreets(streets, text, ks.length ? 3 : 5);
    const number = hasNumber(text);
    // What Enter does, and so which row comes first: a kind named outright, an address with a
    // number, a street the text starts, a kind word half typed, any street, else Nominatim.
    const first = strong ? 'kind' : number ? 'address' : ss[0]?.score >= 75 ? 'street'
      : prefixKind(text) ? 'kind' : ss.length ? 'street' : ks.length ? 'kind' : 'address';
    return { strong, ks, ss, first, number };
  }

  function showSuggestions() {
    const text = input.value.trim();
    const { ks, ss, first, number } = suggestions(text);
    if (!ks.length && !ss.length && !(ctx.getThere && parseTripQuery(text))) { if (box.dataset.mode === 'suggest') close(); return; }
    box.dataset.mode = 'suggest';
    box._streets = ss;
    const kRows = ks.map((k) => `<li><button type="button" role="option" data-kind="${esc(k.kind)}:${esc(k.id)}">
        <span class="find-emo" style="--c:${k.color || '#ea580c'}">${k.icon}</span><span>${esc(t(k.kind === 'layer' ? 'find.show_layer' : 'find.nearest', { name: k.kind === 'layer' ? tn(k.name) : tn(k.name).toLowerCase() }))}</span></button></li>`);
    const sRows = ss.map((st, i) => `<li><button type="button" role="option" data-street="${i}">
        <span class="find-emo" style="--c:${STREET.color}">${STREET.icon}</span><span>${esc(st.name)}<small>${esc(st.area ? t('search.street_in', { area: st.area }) : t('search.street'))}</small></span></button></li>`);
    // "bus to <address>": the way there comes first (js/get-there.js).
    const trip = ctx.getThere && parseTripQuery(text);
    const tRow = trip ? `<li><button type="button" data-trip="1"><span class="find-emo">${{ bus: '🚌', tram: '🚋', train: '🚆', metro: '🚇' }[trip.mode] || '🚏'}</span><span>${esc(t(`gt.sugg.${trip.mode}`, { place: trip.place }))}<small>${esc(t('gt.sugg.hint'))}</small></span></button></li>` : '';
    const aRow = `<li><button type="button" data-address="1"><span class="find-emo">${number ? '📍' : '🔎'}</span><span>${esc(t('search.address_row', { q: text }))}</span></button></li>`;
    // With a house number the address itself is what the visitor wants: offer it first.
    let rows = first === 'address' ? [aRow, ...sRows, ...kRows] : first === 'street' ? [...sRows, ...kRows, aRow] : [...kRows, ...sRows, aRow];
    if (tRow) rows = [tRow, ...rows];
    open(`<ul class="find-sugg" role="listbox">${rows.join('')}</ul>`);
    box.querySelector('.find-sugg button')?.classList.add('on');
  }
  const kindOf = (ref) => KINDS.find((k) => `${k.kind}:${k.id}` === ref);

  input.addEventListener('focus', wantStreets);
  input.addEventListener('input', () => { wantStreets(); say(''); showSuggestions(); });
  input.addEventListener('keydown', (e) => {
    if (box.hidden || box.dataset.mode !== 'suggest') return;
    const btns = [...box.querySelectorAll('.find-sugg button')];
    const i = btns.findIndex((b) => b.classList.contains('on'));
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      btns[i]?.classList.remove('on');
      btns[(i + (e.key === 'ArrowDown' ? 1 : -1) + btns.length) % btns.length].classList.add('on');
    } else if (e.key === 'Escape') { close(); }
  });

  $('#search').addEventListener('submit', (e) => {
    e.preventDefault();
    const q = input.value.trim();
    if (!q) return;
    // A highlighted suggestion the visitor moved to with the arrow keys wins.
    const on = box.dataset.mode === 'suggest' && !box.hidden ? box.querySelector('.find-sugg button.on') : null;
    box.dataset.mode = '';
    const trip = ctx.getThere && parseTripQuery(q);
    if (trip && (!on || on.dataset.trip || on === box.querySelector('.find-sugg button'))) return goThere(trip);
    if (on && on !== box.querySelector('.find-sugg button')) {
      if (on.dataset.address) return findAddress(q);
      if (on.dataset.street) return showStreet(box._streets[+on.dataset.street]);
      return findKind(kindOf(on.dataset.kind));
    }
    // The first row of the suggestions (see suggestions()), also when the list was closed.
    const { strong, ss, first } = suggestions(q);
    if (first === 'street') return showStreet(ss[0]);
    const k = first === 'kind' && (strong || prefixKind(q));
    if (k) { input.blur(); return findKind(k); }
    return findAddress(q);
  });

  box.addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    if (b.classList.contains('find-x')) { stopAsking(); return clear(); }
    if (b.dataset.askAddress) {
      const k = kindOf(b.dataset.askAddress);
      if (!k) return;
      askFor = k;
      close();
      say('');
      input.focus();
      return;
    }
    if (b.dataset.askMap) {
      const k = kindOf(b.dataset.askMap);
      if (!k) return;
      close();
      picking = k;
      say(`🗺️ ${t('find.where_map_hint')}`, 8000);
      return;
    }
    if (b.dataset.kind) { box.dataset.mode = ''; const k = kindOf(b.dataset.kind); input.value = lang === 'en' ? k.words[0] || k.name : one(tn(k.name)); return findKind(k); }
    if (b.dataset.address) { box.dataset.mode = ''; return findAddress(input.value.trim()); }
    if (b.dataset.trip) { box.dataset.mode = ''; const trip = parseTripQuery(input.value.trim()); if (trip) goThere(trip); return; }
    if (b.dataset.street) {
      const st = box._streets?.[+b.dataset.street];
      box.dataset.mode = '';
      if (st) showStreet(st);
      return;
    }
    if (b.dataset.hit) {
      const h = box._hits?.[+b.dataset.hit];
      if (!h) return;
      close();
      input.blur();
      ctx.drill(+h.lat, +h.lon, { pan: true });
      if (askFor) askDone();
      return;
    }
    if (b.dataset.from && last) return findKind(last, b.dataset.from);
    if (b.dataset.retry && last) return findKind(last, lastWant);
    if (b.dataset.i) {
      const p = box._near?.[+b.dataset.i];
      if (!p) return;
      // On phones the list makes way; on wider screens the point lands in the free part below it.
      const phone = matchMedia('(max-width: 760px)').matches;
      if (phone) close();
      const z = Math.max(map.getZoom(), 17);
      const size = map.getSize();
      const top = Math.max($('#top').getBoundingClientRect().bottom, box.hidden ? 0 : box.getBoundingClientRect().bottom);
      const core = document.body.classList.contains('has-core') && !phone ? $('#core').offsetWidth + 12 : 0;
      const at = L.point((size.x - core) / 2, (top + size.y) / 2 + 20);
      const c = map.unproject(map.project([p.lat, p.lon], z).add(size.divideBy(2).subtract(at)), z);
      map.flyTo(c, z, { duration: 0.8 });
      setTimeout(() => p.marker?.openPopup(), 900);
    }
  });
  document.addEventListener('click', (e) => { if (box.dataset.mode === 'suggest' && !e.target.closest('#search, #find')) close(); });
  input.addEventListener('search', () => { if (!input.value) { stopAsking(); clear(); } }); // the clear (×) of a search field

  // For the map's "Clear" button (js/clear-map.js): what the search has on the map, and a way to take it
  // off and put it back. A layer asked for by name is not counted here: it is a layer like any other.
  const shown = () => (last && last.kind !== 'layer' ? last : null);
  return {
    mapPicked,
    active: () => shown() && { icon: shown().icon, name: tn(shown().name) },
    snapshot: () => shown() && { k: shown(), want: lastWant, q: input.value },
    restore: (s) => { input.value = s.q; if (s.k.street) showStreet(s.k.street); else findKind(s.k, s.want); },
    clear: () => { seq++; stopAsking(); input.value = ''; say(''); clear(); },
  };
}
