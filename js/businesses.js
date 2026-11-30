// Shops, food and services: every kind of business the map can show, in one place.
//
// This file is plain data with no imports, so the map (js/business.js), the "Add a missing place"
// form (js/suggest.js), the Overture matching (js/found-core.js), the scripts and anything else that
// needs to know "what kind of business is this?" read the same list. js/config.js re-exports it.
//
// Each kind:
//   id        stable id: layer id, saved-copy name (data/osm/<city>/<id>.json), and the `category`
//             stored with visitors' suggestions in Supabase. Never rename one; add a new id instead.
//   section   which group of the layers panel it sits in (BUSINESS_SECTIONS).
//   name      English name. The name shown on screen comes from locales/<lang>.json, key `biz.<id>`.
//   tags      OpenStreetMap tags that make a place this kind: {key: [values]}. A place matching any
//             of them is in. `osm` (the Overpass filters) is built from them below.
//   overture  Overture Maps categories (any step of `taxonomy.hierarchy`) for this kind. The most
//             specific step that some kind claims wins (js/found-core.js kindOf).
//   words     extra search words, English and Dutch (and a little French), for the category search.
//
// The last kind of the Shops section, "Other shops", takes every shop=* value no other kind claims.

const SECTION_COLORS = { eat: '#be123c', food: '#ea580c', shops: '#7c3aed', services: '#0891b2', care: '#059669' };

/** Groups of the layers panel, in order. Their names: locales key `biz.section.<id>`. */
export const BUSINESS_SECTIONS = [
  { id: 'eat', name: 'Eat, drink and stay', icon: '🍽️', color: SECTION_COLORS.eat },
  { id: 'food', name: 'Food shops', icon: '🥖', color: SECTION_COLORS.food },
  { id: 'shops', name: 'Shops', icon: '🛍️', color: SECTION_COLORS.shops },
  { id: 'services', name: 'Services', icon: '🧾', color: SECTION_COLORS.services },
  { id: 'care', name: 'Health and care', icon: '🩺', color: SECTION_COLORS.care },
];

const KINDS = [
  // ---------- eat, drink and stay ----------
  { id: 'biz_food', section: 'eat', name: 'Restaurants and takeaway', icon: '🍽️', color: '#be123c',
    tags: { amenity: ['restaurant', 'fast_food', 'food_court'] },
    overture: ['restaurant', 'casual_eatery', 'fast_food_restaurant', 'food_court', 'food_truck_stand', 'sandwich_shop', 'friterie', 'bistro', 'cafeteria', 'gastropub'],
    words: ['restaurant', 'takeaway', 'eat', 'dinner', 'lunch', 'fast food', 'fries', 'frituur', 'frietkot', 'pizza', 'eten', 'afhaal'] },
  { id: 'biz_drink', section: 'eat', name: 'Cafés, bars and ice cream', icon: '☕', color: '#92400e',
    tags: { amenity: ['cafe', 'bar', 'pub', 'biergarten', 'ice_cream'], shop: ['ice_cream'] },
    overture: ['cafe', 'coffee_shop', 'bar', 'lounge', 'brewery', 'non_alcoholic_beverage_venue', 'smoothie_juice_bar', 'alcoholic_beverage_venue', 'ice_cream_shop'],
    words: ['cafe', 'coffee', 'bar', 'pub', 'beer', 'ice cream', 'koffie', 'kroeg', 'ijs', 'ijssalon'] },
  { id: 'biz_stay', section: 'eat', name: 'Hotels and places to stay', icon: '🏨', color: '#0f766e',
    tags: { tourism: ['hotel', 'hostel', 'guest_house', 'apartment'] },
    overture: ['hotel', 'bed_and_breakfast', 'lodging', 'private_lodging', 'resort', 'hostel'],
    words: ['hotel', 'hostel', 'b and b', 'bed and breakfast', 'guest house', 'jeugdherberg', 'overnachten', 'logies'] },

  // ---------- food shops ----------
  { id: 'biz_groceries', section: 'food', name: 'Supermarkets and corner shops', icon: '🛒',
    tags: { shop: ['supermarket', 'convenience', 'frozen_food', 'organic', 'health_food'] },
    overture: ['food_and_beverage_store', 'grocery_store', 'convenience_store', 'health_food_store', 'organic_grocery_store'],
    words: ['supermarket', 'grocery', 'groceries', 'convenience store', 'night shop', 'organic', 'supermarkt', 'buurtwinkel', 'nachtwinkel', 'bio', 'kruidenier'] },
  { id: 'biz_bakery', section: 'food', name: 'Bakeries and pastry shops', icon: '🥖',
    tags: { shop: ['bakery', 'pastry'] },
    overture: ['bakery'],
    words: ['bakery', 'baker', 'bread', 'pastry', 'cake', 'bakker', 'bakkerij', 'brood', 'patisserie', 'banketbakker', 'boulangerie'] },
  { id: 'biz_sweets', section: 'food', name: 'Chocolate and sweets', icon: '🍫',
    tags: { shop: ['chocolate', 'confectionery'] },
    overture: ['chocolatier', 'candy_store'],
    words: ['chocolate', 'chocolatier', 'sweets', 'candy', 'pralines', 'chocolade', 'snoep', 'snoepwinkel', 'pralines'] },
  { id: 'biz_butcher', section: 'food', name: 'Butchers', icon: '🥩',
    tags: { shop: ['butcher'] },
    overture: ['butcher_shop'],
    words: ['butcher', 'meat', 'slager', 'slagerij', 'beenhouwer', 'beenhouwerij', 'vlees', 'boucherie'] },
  { id: 'biz_fish', section: 'food', name: 'Fishmongers', icon: '🐟',
    tags: { shop: ['seafood', 'fish'] },
    overture: ['fishmonger'],
    words: ['fish', 'fishmonger', 'seafood', 'vis', 'viswinkel', 'vishandel', 'visboer', 'poissonnerie'] },
  { id: 'biz_greengrocer', section: 'food', name: 'Greengrocers and farm shops', icon: '🥕',
    tags: { shop: ['greengrocer', 'farm'] },
    overture: ['produce_store', 'farmers_market'],
    words: ['greengrocer', 'vegetables', 'fruit', 'farm shop', 'groenten', 'groentewinkel', 'fruitwinkel', 'hoevewinkel', 'boerderijwinkel'] },
  { id: 'biz_deli', section: 'food', name: 'Delis and cheese shops', icon: '🧀',
    tags: { shop: ['deli', 'cheese', 'spices', 'pasta'] },
    overture: ['delicatessen', 'specialty_foods_store'],
    words: ['deli', 'delicatessen', 'cheese', 'spices', 'traiteur', 'kaas', 'kaaswinkel', 'kruiden', 'fijnproeverij'] },
  { id: 'biz_drinks_shop', section: 'food', name: 'Wine, beer and drinks shops', icon: '🍷',
    tags: { shop: ['alcohol', 'wine', 'beverages', 'brewing_supplies'] },
    overture: ['liquor_store', 'beer_wine_spirits_store'],
    words: ['wine', 'beer', 'liquor', 'off licence', 'drinks', 'wijn', 'wijnhandel', 'bier', 'drankenhandel', 'dranken', 'slijterij'] },
  { id: 'biz_coffee_tea', section: 'food', name: 'Coffee and tea shops', icon: '🫖',
    tags: { shop: ['coffee', 'tea', 'coffee_roaster'] },
    words: ['coffee beans', 'coffee roaster', 'tea', 'koffiebranderij', 'thee', 'theewinkel', 'koffiewinkel'] },

  // ---------- shops ----------
  { id: 'biz_clothes', section: 'shops', name: 'Clothes', icon: '👗',
    tags: { shop: ['clothes', 'boutique', 'fashion', 'fashion_accessories'] },
    overture: ['fashion_and_apparel_store', 'clothing_store', 'fashion_boutique', 'lingerie_store', 'fashion_accessories_store'],
    words: ['clothes', 'clothing', 'fashion', 'boutique', 'dress', 'kleding', 'kleren', 'kledingwinkel', 'mode', 'vetements'] },
  { id: 'biz_shoes', section: 'shops', name: 'Shoes and bags', icon: '👞',
    tags: { shop: ['shoes', 'bag', 'leather'] },
    overture: ['shoe_store'],
    words: ['shoes', 'shoe shop', 'bags', 'leather', 'schoenen', 'schoenwinkel', 'tassen', 'lederwaren', 'chaussures'] },
  { id: 'biz_jewelry', section: 'shops', name: 'Jewellers and watches', icon: '💍',
    tags: { shop: ['jewelry', 'watches'] },
    overture: ['jewelry_store'],
    words: ['jeweller', 'jewelry', 'jewellery', 'watch', 'watches', 'ring', 'juwelier', 'juwelen', 'horloges', 'bijoux'] },
  { id: 'biz_books', section: 'shops', name: 'Bookshops', icon: '📚',
    tags: { shop: ['books'] },
    overture: ['bookstore', 'books_music_and_video_store', 'comic_books_store'],
    words: ['books', 'bookshop', 'bookstore', 'comics', 'boeken', 'boekhandel', 'boekenwinkel', 'strips', 'librairie'] },
  { id: 'biz_newsagent', section: 'shops', name: 'Newsagents and stationery', icon: '📰',
    tags: { shop: ['newsagent', 'kiosk', 'stationery', 'tobacco', 'e-cigarette', 'lottery'] },
    overture: ['newspaper_and_magazines_store', 'kiosk', 'office_supply_store'],
    words: ['newsagent', 'newspaper', 'magazines', 'stationery', 'tobacco', 'lottery', 'krantenwinkel', 'dagbladhandel', 'krant', 'papierwinkel', 'schrijfwaren', 'tabak', 'lotto'] },
  { id: 'biz_florist', section: 'shops', name: 'Florists', icon: '💐',
    tags: { shop: ['florist'] },
    overture: ['florist', 'flowers_and_gifts_store'],
    words: ['florist', 'flowers', 'flower shop', 'bouquet', 'bloemist', 'bloemen', 'bloemenwinkel', 'bloemenzaak', 'fleuriste'] },
  { id: 'biz_gifts', section: 'shops', name: 'Gifts and party supplies', icon: '🎁',
    tags: { shop: ['gift', 'souvenir', 'party'] },
    overture: ['gift_shop', 'party_supply_store'],
    words: ['gift', 'gifts', 'present', 'souvenir', 'party', 'cadeau', 'cadeaus', 'geschenken', 'feestartikelen'] },
  { id: 'biz_toys', section: 'shops', name: 'Toys, games and baby goods', icon: '🧸',
    tags: { shop: ['toys', 'games', 'video_games', 'model', 'baby_goods'] },
    overture: ['toys_and_games_store', 'toy_store'],
    words: ['toys', 'toy shop', 'games', 'board games', 'video games', 'baby', 'speelgoed', 'speelgoedwinkel', 'spellen', 'babywinkel'] },
  { id: 'biz_art', section: 'shops', name: 'Art, crafts and hobbies', icon: '🎨',
    tags: { shop: ['art', 'craft', 'hobby', 'frame', 'fabric', 'sewing', 'collector', 'antiques'] },
    overture: ['arts_crafts_and_hobby_store', 'hobby_shop'],
    words: ['art', 'crafts', 'hobby', 'picture frames', 'fabric', 'wool', 'sewing', 'antiques', 'kunst', 'knutselen', 'hobbywinkel', 'stoffen', 'wol', 'naaien', 'antiek', 'kaders'] },
  { id: 'biz_music', section: 'shops', name: 'Music and instruments', icon: '🎸',
    tags: { shop: ['musical_instrument', 'music'] },
    overture: ['musical_instrument_and_pro_audio_store', 'musical_instrument_store', 'music_and_dvd_store'],
    words: ['music', 'instruments', 'guitar', 'piano', 'records', 'vinyl', 'muziek', 'muziekwinkel', 'instrumenten', 'platen'] },
  { id: 'biz_electronics', section: 'shops', name: 'Electronics, phones and computers', icon: '📱',
    tags: { shop: ['electronics', 'mobile_phone', 'telecommunication', 'computer', 'hifi', 'appliance'] },
    overture: ['electronics_store', 'computer_store', 'mobile_phone_store'],
    words: ['electronics', 'phone', 'mobile phone', 'computer', 'laptop', 'appliances', 'telecom', 'elektronica', 'gsm', 'gsm winkel', 'computerwinkel', 'huishoudtoestellen', 'elektro'] },
  { id: 'biz_furniture', section: 'shops', name: 'Furniture and home decor', icon: '🛋️',
    tags: { shop: ['furniture', 'interior_decoration', 'bed', 'curtain', 'lighting', 'kitchen', 'bathroom_furnishing', 'houseware', 'household_linen', 'home_decoration', 'household', 'carpet', 'flooring', 'tiles', 'window_blind'] },
    overture: ['furniture_store', 'home_goods_store'],
    words: ['furniture', 'interior', 'home decor', 'beds', 'mattress', 'lamps', 'kitchen', 'bathroom', 'curtains', 'meubels', 'meubelwinkel', 'interieur', 'woondecoratie', 'keukens', 'badkamer', 'gordijnen', 'verlichting'] },
  { id: 'biz_diy', section: 'shops', name: 'DIY, hardware and garden', icon: '🔨',
    tags: { shop: ['doityourself', 'hardware', 'paint', 'electrical', 'glaziery', 'garden_centre', 'trade', 'building_materials', 'tool_hire'] },
    overture: ['hardware_home_and_garden_store', 'hardware_store', 'building_supply_store', 'home_improvement_store', 'nursery_and_gardening_store'],
    words: ['diy', 'hardware', 'tools', 'paint', 'garden centre', 'plants', 'building materials', 'doe het zelf', 'brico', 'ijzerwaren', 'gereedschap', 'verf', 'tuincentrum', 'planten', 'bouwmaterialen'] },
  { id: 'biz_chemist', section: 'shops', name: 'Chemists, cosmetics and perfume', icon: '🧴',
    tags: { shop: ['chemist', 'cosmetics', 'perfumery'] },
    overture: ['personal_care_and_beauty_store', 'beauty_supply_store', 'cosmetics_and_fragrance_store'],
    words: ['chemist', 'drugstore', 'cosmetics', 'make up', 'perfume', 'toiletries', 'drogisterij', 'drogist', 'parfum', 'parfumerie', 'cosmetica'] },
  { id: 'biz_bikes', section: 'shops', name: 'Bike shops', icon: '🚲',
    tags: { shop: ['bicycle', 'bicycle_repair'] },
    overture: ['bike_store', 'bike_repair_maintenance'],
    words: ['bike shop', 'bicycle', 'bike repair', 'cycle shop', 'e bike', 'fietswinkel', 'fietsenwinkel', 'fietsherstelling', 'fietsenmaker', 'velo'] },
  { id: 'biz_sports', section: 'shops', name: 'Sports and outdoor', icon: '⚽',
    tags: { shop: ['sports', 'outdoor', 'ski', 'scuba_diving', 'fishing'] },
    overture: ['sporting_goods_store'],
    words: ['sports shop', 'sportswear', 'outdoor', 'camping', 'hiking gear', 'running shoes', 'sportwinkel', 'sportkleding', 'kampeer'] },
  { id: 'biz_pets', section: 'shops', name: 'Pet shops and grooming', icon: '🐾',
    tags: { shop: ['pet', 'pet_grooming', 'animals'] },
    overture: ['animal_and_pet_store', 'pet_store', 'pet_groomer'],
    words: ['pet shop', 'pets', 'pet food', 'dog grooming', 'dierenwinkel', 'dierenspeciaalzaak', 'dierenvoeding', 'hondentrimsalon', 'trimsalon'] },
  { id: 'biz_department', section: 'shops', name: 'Department and discount stores', icon: '🏬',
    tags: { shop: ['department_store', 'variety_store', 'general', 'discount', 'mall'] },
    overture: ['department_store', 'discount_store', 'warehouse_club_store'],
    words: ['department store', 'variety store', 'discount store', 'pound shop', 'warenhuis', 'grootwarenhuis', 'budgetwinkel', 'solden'] },
  { id: 'biz_shops', section: 'shops', name: 'Other shops', icon: '🛍️', other: true,
    overture: ['shopping', 'specialty_store'],
    words: ['shop', 'store', 'winkel', 'winkels'] },

  // ---------- services ----------
  { id: 'biz_hair', section: 'services', name: 'Hairdressers and barbers', icon: '💇', color: '#0e7490',
    tags: { shop: ['hairdresser'] },
    overture: ['hair_salon', 'barber'],
    words: ['hairdresser', 'hair salon', 'haircut', 'barber', 'kapper', 'kapsalon', 'kapster', 'haarkapper', 'barbier', 'coiffeur', 'coiffure'] },
  { id: 'biz_beauty', section: 'services', name: 'Beauty, nails, massage and tattoo', icon: '💅', color: '#db2777',
    tags: { shop: ['beauty', 'massage', 'tattoo', 'piercing'] },
    overture: ['personal_or_beauty_service', 'beauty_salon', 'nail_salon', 'massage_therapy', 'spa', 'body_modification', 'tattoo_and_piercing', 'tanning_salon', 'skin_care_and_makeup', 'esthetician', 'foot_care'],
    words: ['beauty salon', 'beautician', 'nails', 'manicure', 'pedicure', 'massage', 'spa', 'tattoo', 'piercing', 'tanning', 'schoonheidssalon', 'schoonheidsspecialiste', 'nagels', 'nagelstudio', 'zonnecentrum', 'esthetiek'] },
  { id: 'biz_lawyer', section: 'services', name: 'Lawyers', icon: '⚖️', color: '#1e3a8a',
    tags: { office: ['lawyer'] },
    overture: ['attorney_or_law_firm', 'legal_service', 'mediator'],
    words: ['lawyer', 'attorney', 'solicitor', 'law firm', 'legal advice', 'mediator', 'advocaat', 'advocaten', 'advocatenkantoor', 'bemiddelaar', 'avocat'] },
  { id: 'biz_notary', section: 'services', name: 'Notaries', icon: '📜', color: '#4338ca',
    tags: { office: ['notary'] },
    overture: ['notary_public'],
    words: ['notary', 'notary public', 'deed', 'will', 'notaris', 'notariskantoor', 'notaire'] },
  { id: 'biz_accountant', section: 'services', name: 'Accountants and tax advisers', icon: '🧮', color: '#0369a1',
    tags: { office: ['accountant', 'tax_advisor'] },
    overture: ['accountant', 'bookkeeper'],
    words: ['accountant', 'bookkeeper', 'tax adviser', 'tax return', 'taxes', 'boekhouder', 'boekhouding', 'accountantskantoor', 'belastingadviseur', 'belastingen', 'fiscalist', 'comptable'] },
  { id: 'biz_bank', section: 'services', name: 'Banks', icon: '🏦', color: '#1e40af',
    tags: { amenity: ['bank', 'bureau_de_change'] },
    overture: ['bank_or_credit_union', 'bank'],
    words: ['bank', 'banks', 'currency exchange', 'wisselkantoor', 'banken', 'banque'] },
  { id: 'biz_insurance', section: 'services', name: 'Insurance agents', icon: '🛡️', color: '#475569',
    tags: { office: ['insurance'], shop: ['insurance'] },
    overture: ['insurance_agency'],
    words: ['insurance', 'insurance agent', 'broker', 'verzekering', 'verzekeringen', 'verzekeraar', 'verzekeringsmakelaar', 'makelaar', 'assurance'] },
  { id: 'biz_estate', section: 'services', name: 'Estate agents', icon: '🏠', color: '#b45309',
    tags: { shop: ['estate_agent'], office: ['estate_agent'] },
    overture: ['real_estate_agent', 'real_estate_service'],
    words: ['estate agent', 'real estate', 'realtor', 'rent', 'house for sale', 'vastgoed', 'immo', 'immokantoor', 'vastgoedmakelaar', 'te koop', 'te huur', 'immobilier'] },
  { id: 'biz_post', section: 'services', name: 'Post offices', icon: '📮', color: '#dc2626',
    tags: { amenity: ['post_office'] },
    overture: ['post_office'],
    words: ['post office', 'post', 'parcel', 'stamps', 'bpost', 'postkantoor', 'postpunt', 'pakje', 'postzegels', 'poste'] },
  { id: 'biz_laundry', section: 'services', name: 'Laundries and dry cleaners', icon: '🧺', color: '#0284c7',
    tags: { shop: ['laundry', 'dry_cleaning'] },
    overture: ['laundry_service', 'laundromat', 'dry_cleaning'],
    words: ['laundry', 'laundrette', 'laundromat', 'dry cleaner', 'ironing', 'wassalon', 'wasserette', 'droogkuis', 'stomerij', 'strijkatelier', 'strijkdienst'] },
  { id: 'biz_repair', section: 'services', name: 'Tailors, shoe repair and keys', icon: '🧵', color: '#7c2d12',
    tags: { shop: ['tailor', 'shoe_repair', 'locksmith', 'keys', 'repair'], craft: ['tailor', 'shoemaker', 'key_cutter', 'locksmith'] },
    overture: ['sewing_and_alterations'],
    words: ['tailor', 'alterations', 'shoe repair', 'cobbler', 'key cutting', 'locksmith', 'repair', 'kleermaker', 'retouche', 'naaiatelier', 'schoenmaker', 'schoenherstelling', 'sleutels', 'slotenmaker', 'herstelling'] },
  { id: 'biz_photo', section: 'services', name: 'Photographers and photo shops', icon: '📷', color: '#9333ea',
    tags: { shop: ['photo', 'photo_studio', 'camera'], craft: ['photographer'] },
    overture: ['photography_service', 'camera_and_photography_store'],
    words: ['photographer', 'photo studio', 'passport photo', 'photo print', 'camera', 'fotograaf', 'fotostudio', 'pasfoto', 'fotowinkel', 'foto afdrukken', 'photographe'] },
  { id: 'biz_print', section: 'services', name: 'Print and copy shops', icon: '🖨️', color: '#334155',
    tags: { shop: ['copyshop', 'printing', '3d_printing'], craft: ['printer'] },
    overture: ['printing_service', 'commercial_printer'],
    words: ['print shop', 'printing', 'copy shop', 'photocopy', 'print', 'printer', 'thesis printing', 'drukkerij', 'kopiecentrum', 'kopieren', 'afdrukken', 'printshop', 'copy center'] },
  { id: 'biz_travel', section: 'services', name: 'Travel agencies', icon: '✈️', color: '#0d9488',
    tags: { shop: ['travel_agency'], office: ['travel_agent'] },
    overture: ['travel_agent', 'travel_service'],
    words: ['travel agency', 'travel agent', 'holiday', 'trip', 'reisbureau', 'reizen', 'vakantie', 'agence de voyage'] },
  { id: 'biz_funeral', section: 'services', name: 'Funeral directors', icon: '🕊️', color: '#57534e',
    tags: { shop: ['funeral_directors'] },
    overture: ['funeral_service'],
    words: ['funeral', 'funeral director', 'undertaker', 'begrafenis', 'begrafenisondernemer', 'uitvaart', 'uitvaartcentrum', 'pompes funebres'] },
  { id: 'biz_vehicles', section: 'services', name: 'Car garages and dealers', icon: '🚗', color: '#2563eb',
    tags: { shop: ['car', 'car_repair', 'car_parts', 'tyres', 'motorcycle', 'motorcycle_repair', 'caravan'], amenity: ['car_wash'] },
    overture: ['auto_dealer', 'vehicle_dealer', 'motorcycle_dealer', 'automotive_service', 'automotive_repair', 'car_wash', 'tire_dealer_and_repair', 'vehicle_parts_store', 'auto_detailing'],
    words: ['garage', 'car repair', 'mechanic', 'car dealer', 'tyres', 'car wash', 'motorbike', 'autogarage', 'garagist', 'autohandelaar', 'banden', 'carwash', 'moto', 'autoherstelling'] },

  // ---------- health and care ----------
  { id: 'biz_health', section: 'care', name: 'Doctors (GPs) and clinics', icon: '🩺',
    tags: { amenity: ['doctors', 'clinic'], healthcare: ['doctor', 'clinic', 'centre'] },
    overture: ['health_care', 'outpatient_care_facility', 'primary_care_or_general_clinic', 'family_practice', 'doctors_office', 'public_health_clinic', 'pediatric_clinic', 'medical_service'],
    words: ['doctor', 'gp', 'general practitioner', 'clinic', 'health centre', 'huisarts', 'dokter', 'huisartsenpraktijk', 'wijkgezondheidscentrum', 'medecin'] },
  { id: 'biz_dentist', section: 'care', name: 'Dentists', icon: '🦷', color: '#0e7490',
    tags: { amenity: ['dentist'], healthcare: ['dentist'] },
    overture: ['dental_clinic'],
    words: ['dentist', 'teeth', 'orthodontist', 'tandarts', 'tandartsen', 'orthodontist', 'dentiste'] },
  { id: 'biz_physio', section: 'care', name: 'Physiotherapists', icon: '🦵', color: '#16a34a',
    tags: { healthcare: ['physiotherapist', 'osteopath'] },
    overture: ['physical_medicine_and_rehabilitation', 'physical_therapy', 'osteopathic_medicine'],
    words: ['physiotherapist', 'physio', 'physical therapy', 'osteopath', 'kine', 'kinesist', 'kinesitherapeut', 'kinesitherapie', 'kinesitherapeuten', 'osteopaat', 'fysiotherapeut'] },
  { id: 'biz_therapy', section: 'care', name: 'Psychologists and therapists', icon: '🧠', color: '#7c3aed',
    tags: { healthcare: ['psychotherapist', 'psychologist', 'counselling', 'speech_therapist', 'occupational_therapist'] },
    overture: ['behavioral_or_mental_health_clinic', 'counseling', 'psychiatry_or_psychology_service', 'psychology', 'psychotherapy', 'psychiatry', 'speech_therapy'],
    words: ['psychologist', 'therapist', 'psychotherapist', 'counselling', 'mental health', 'speech therapist', 'occupational therapist', 'psycholoog', 'therapeut', 'psychotherapeut', 'logopedist', 'logopedie', 'ergotherapeut'] },
  { id: 'biz_optician', section: 'care', name: 'Opticians and hearing aids', icon: '👓', color: '#0891b2',
    tags: { shop: ['optician', 'hearing_aids', 'medical_supply'], healthcare: ['optometrist', 'audiologist'] },
    overture: ['eyewear_store', 'optometry', 'medical_supply_store', 'hearing_aid_store'],
    words: ['optician', 'glasses', 'contact lenses', 'eye test', 'hearing aid', 'medical supplies', 'opticien', 'brillen', 'bril', 'lenzen', 'hoorapparaat', 'hoorapparaten', 'thuiszorgwinkel'] },
  { id: 'biz_care_other', section: 'care', name: 'Midwives, podiatrists and other care', icon: '🤱', color: '#be185d',
    tags: { healthcare: ['midwife', 'podiatrist', 'nurse', 'dietitian', 'nutrition_counselling', 'alternative'] },
    overture: ['reproductive_perinatal_and_womens_care', 'midwifery', 'home_health_care', 'complementary_and_alternative_medicine', 'naturopathic_medicine', 'nutrition_service'],
    words: ['midwife', 'podiatrist', 'chiropodist', 'nurse', 'home nursing', 'dietitian', 'vroedvrouw', 'podoloog', 'pedicure medisch', 'verpleegkundige', 'thuisverpleging', 'dietist', 'sage femme'] },
  { id: 'biz_vet', section: 'care', name: 'Vets', icon: '🐶', color: '#65a30d',
    tags: { amenity: ['veterinary'] },
    overture: ['veterinary_care', 'veterinarian'],
    words: ['vet', 'veterinary', 'veterinarian', 'animal doctor', 'dierenarts', 'dierenartsen', 'dierenkliniek', 'veterinaire'] },
];

// Shop values that never make a place worth a pin, or that an everyday place kind (js/config.js PLACES) already shows.
const NOT_SHOPS = ['vacant', 'no', 'yes', 'second_hand', 'charity'];

const re = (values) => `^(${values.join('|')})$`;
const claimedShops = KINDS.flatMap((k) => k.tags?.shop || []);

/**
 * Every kind of business, in panel order: {id, section, name, icon, color, tags, overture, words, osm}.
 * `osm` are the Overpass element filters (a place matching any of them is in).
 */
export const BUSINESSES = KINDS.map((k) => ({
  ...k,
  color: k.color || SECTION_COLORS[k.section],
  tags: k.tags || {},
  overture: k.overture || [],
  words: k.words || [],
  osm: k.other
    ? [`["shop"]["shop"!~"${re([...claimedShops, ...NOT_SHOPS])}"]`]
    : Object.entries(k.tags).map(([key, values]) => `["${key}"~"${re(values)}"]`),
}));

/**
 * The business kind of a place, by its OpenStreetMap tags ({shop: 'butcher', ...}), or null.
 * Tags are tried in the order a place is usually described: shop, amenity, office, craft, healthcare, tourism.
 */
export function businessOf(tags = {}) {
  for (const key of ['shop', 'amenity', 'office', 'craft', 'healthcare', 'tourism']) {
    const v = tags[key];
    if (!v) continue;
    const hit = BUSINESSES.find((b) => b.tags[key]?.includes(v));
    if (hit) return hit.id;
    if (key === 'shop' && !NOT_SHOPS.includes(v)) return 'biz_shops';
  }
  return null;
}

/**
 * Ids that earlier versions used and that visitors' saved suggestions may still carry, with the
 * kind that now stands in for them (null: no single kind; such a place shows only in the
 * "Places added by visitors" layer, under the name it was sent with).
 */
export const OLD_BUSINESS_IDS = { biz_services: null };
