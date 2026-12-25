// GENERATED from features/ramadan/ramadan-shopping.ts by mobile/scripts/sync-shared.mjs — do not edit here.
import { amazonToolUrl } from './shop-links';

/**
 * Ramadan shopping: everything families around the world use for the month,
 * by category, each opening an Amazon search in the family's own store (with
 * Firdam's tag where it has one). Items were checked on Amazon.ca before being
 * listed. Partners come first: where a partner sells the same thing (clothing),
 * the Amazon card is left out. Icons are objects only, never faces or figures.
 * Shared by the website and the phone app (mobile/scripts/sync-shared.mjs).
 */

export type RamadanIcon = 'moon' | 'utensils' | 'snowflake' | 'book' | 'mosque' | 'puzzle' | 'sparkles' | 'bowl' | 'gift';

/** 24×24 line drawings (stroke only), the same on the website and in the app. */
export const RAMADAN_ICON_PATHS: Record<RamadanIcon, string[]> = {
  moon: ['M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9', 'M20 3v4', 'M22 5h-4'],
  utensils: [
    'm16 2-2.3 2.3a3 3 0 0 0 0 4.2l1.8 1.8a3 3 0 0 0 4.2 0L22 8',
    'M15 15 3.3 3.3a4.2 4.2 0 0 0 0 6l7.3 7.3c.7.7 2 .7 2.8 0L15 15Zm0 0 7 7',
    'm2.1 21.8 6.4-6.3',
    'm19 5-7 7',
  ],
  snowflake: ['M2 12h20', 'M12 2v20', 'm20 16-4-4 4-4', 'm4 8 4 4-4 4', 'm16 4-4 4-4-4', 'm8 20 4-4 4 4'],
  book: [
    'M12 7v14',
    'M3 18a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1h5a4 4 0 0 1 4 4 4 4 0 0 1 4-4h5a1 1 0 0 1 1 1v13a1 1 0 0 1-1 1h-6a3 3 0 0 0-3 3 3 3 0 0 0-3-3z',
  ],
  mosque: ['M3 21h18', 'M6 21v-8h12v8', 'M6.5 13a5.5 5.5 0 0 1 11 0', 'M12 7.5V5', 'M10.5 21v-3a1.5 1.5 0 0 1 3 0v3', 'M20.5 21V10', 'M19.5 10h2', 'M20.5 10V8'],
  puzzle: [
    'M19.439 7.85c-.049.322.059.648.289.878l1.568 1.568c.47.47.706 1.087.706 1.704s-.235 1.233-.706 1.704l-1.611 1.611a.98.98 0 0 1-.837.276c-.47-.07-.802-.48-.968-.925a2.501 2.501 0 1 0-3.214 3.214c.446.166.855.497.925.968a.979.979 0 0 1-.276.837l-1.61 1.61a2.404 2.404 0 0 1-1.705.707 2.402 2.402 0 0 1-1.704-.706l-1.568-1.568a1.026 1.026 0 0 0-.877-.29c-.493.074-.84.504-1.02.968a2.5 2.5 0 1 1-3.237-3.237c.464-.18.894-.527.967-1.02a1.026 1.026 0 0 0-.289-.877l-1.568-1.568A2.402 2.402 0 0 1 1.998 12c0-.617.236-1.234.706-1.704L4.23 8.77c.24-.24.581-.353.917-.303.515.077.877.528 1.073 1.01a2.5 2.5 0 1 0 3.259-3.259c-.482-.196-.933-.558-1.01-1.073-.05-.336.062-.676.303-.917l1.525-1.525A2.402 2.402 0 0 1 12 1.998c.617 0 1.234.236 1.704.706l1.568 1.568c.23.23.556.338.877.29.493-.074.84-.504 1.02-.968a2.5 2.5 0 1 1 3.237 3.237c-.464.18-.894.527-.967 1.02Z',
  ],
  sparkles: [
    'M9.937 15.5A2 2 0 0 0 8.5 14.063l-6.135-1.582a.5.5 0 0 1 0-.962L8.5 9.936A2 2 0 0 0 9.937 8.5l1.582-6.135a.5.5 0 0 1 .963 0L14.063 8.5A2 2 0 0 0 15.5 9.937l6.135 1.581a.5.5 0 0 1 0 .964L15.5 14.063a2 2 0 0 0-1.437 1.437l-1.582 6.135a.5.5 0 0 1-.963 0z',
    'M20 3v4',
    'M22 5h-4',
    'M4 17v2',
    'M5 18H3',
  ],
  bowl: ['M12 21a9 9 0 0 0 9-9H3a9 9 0 0 0 9 9Z', 'M7 21h10', 'M19.5 12 22 6'],
  gift: [
    'M4 8h16a1 1 0 0 1 1 1v2a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V9a1 1 0 0 1 1-1z',
    'M12 8v13',
    'M19 12v7a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2v-7',
    'M7.5 8a2.5 2.5 0 0 1 0-5A4.8 8 0 0 1 12 8a4.8 8 0 0 1 4.5-5 2.5 2.5 0 0 1 0 5',
  ],
};

export interface RamadanItem {
  name: string;
  /** Who uses it or what for, so families from every country find theirs. */
  note?: string;
  /** Amazon search words (English works in every Amazon store). */
  query: string;
  /** Left out when a partner in this department sells the same thing. */
  partner?: 'clothing';
  /** What the photo shows, when the name alone would bring a brand or be unclear. */
  scene?: string;
  /** Bump when this item's photo is remade, so phones and browsers load the new one. */
  photoVersion?: number;
  /** Food (photographed in a bowl) or an object; defaults to the category's. */
  food?: boolean;
}

export interface RamadanCategory {
  id: string;
  title: string;
  /** Three examples shown on the tile. */
  examples: string;
  icon: RamadanIcon;
  /** Light background and dark text, from the same colour family. */
  tint: { bg: string; fg: string; soft: string };
  /** Partner department shown first in this category. */
  partners?: 'clothing' | 'learning';
  /** Its items are food (photographed in a bowl, not as objects). */
  food?: boolean;
  items: RamadanItem[];
}

export const RAMADAN_CATEGORIES: RamadanCategory[] = [
  {
    id: 'pantry',
    title: 'Ramadan pantry',
    examples: 'Dates, drinks, staples',
    icon: 'utensils',
    tint: { bg: '#FAEEDA', fg: '#633806', soft: '#854F0B' },
    food: true,
    items: [
      { name: 'Medjool dates', query: 'medjool dates' },
      { name: 'Ajwa dates', note: 'From Madinah', query: 'ajwa dates' },
      { name: 'Sukkari dates', note: 'Soft and sweet', query: 'sukkari dates' },
      { name: 'Rose syrup', note: 'Rooh Afza, loved in South Asia', query: 'rooh afza', scene: 'a glass jug and a glass of bright pink-red rose milk drink with ice and a few rose petals beside it' },
      { name: 'Vimto', note: 'An iftar favourite in the Gulf and the UK', query: 'vimto cordial', scene: 'a glass jug and two glasses of deep purple berry fruit drink with ice and mint leaves' },
      { name: 'Qamar al-din', note: 'Apricot drink from the Levant and Egypt', query: 'qamar al din apricot', scene: 'an orange apricot drink in glasses next to sheets of dried apricot paste' },
      { name: 'Dried hibiscus', note: 'For karkadeh, bissap and zobo', query: 'dried hibiscus flowers' },
      { name: 'Tamarind concentrate', note: 'For tamarind drinks', query: 'tamarind concentrate' },
      { name: 'Basil seeds', note: 'For falooda and sweet drinks', query: 'sabja basil seeds edible' },
      { name: 'Rose water', query: 'rose water food grade', scene: 'a plain clear glass kitchen bottle of rose water beside a small bowl of creamy white milk pudding topped with chopped pistachios and a few pink rose petals', photoVersion: 4 },
      { name: 'Orange blossom water', query: 'orange blossom water' },
      { name: 'Coconut milk', note: 'For kolak and sweet soups', query: 'coconut milk' },
      { name: 'Palm sugar', note: 'Gula melaka, for kolak and cendol', query: 'palm sugar gula melaka' },
      { name: 'Sago pearls', note: 'For bubur and sweet drinks', query: 'sago pearls' },
      { name: 'Gram flour', note: 'For pakoras and bhajis', query: 'besan gram flour' },
      { name: 'Chaat masala', note: 'For fruit chaat and chana chaat', query: 'chaat masala' },
      { name: 'Red lentils', note: 'For lentil soup', query: 'red lentils' },
      { name: 'Chickpeas', query: 'dried chickpeas' },
      { name: 'Freekeh', note: 'For freekeh soup', query: 'freekeh' },
      { name: 'Couscous', query: 'couscous', scene: 'dry uncooked golden couscous grains with a wooden scoop' },
      { name: 'Basmati rice', query: 'basmati rice', scene: 'dry uncooked long-grain white basmati rice' },
      { name: 'Vermicelli for soup', query: 'vermicelli pasta', scene: 'dry uncooked short thin pale-yellow wheat vermicelli pasta pieces' },
      { name: 'Brick pastry sheets', note: 'Malsouka, warqa: for brik, briouats and pastilla', query: 'brick pastry sheets malsouka', scene: 'a stack of raw, uncooked, paper-thin round translucent brick pastry sheets, the top one slightly lifted' },
      { name: 'Spring roll pastry', note: 'For samosas and spring rolls', query: 'spring roll pastry sheets', scene: 'a neat stack of raw, uncooked, thin white square pastry wrappers, the corner of the top one peeled up' },
      { name: 'Güllaç sheets', note: 'For the Turkish Ramadan dessert', query: 'gullac sheets' },
      { name: 'Rolled oats', note: 'For a filling suhoor', query: 'rolled oats' },
      { name: 'Honey', query: 'pure honey' },
      { name: 'Mixed nuts', query: 'mixed nuts unsalted' },
      { name: 'Dried apricots', query: 'dried apricots' },
      { name: 'Saffron', query: 'saffron threads' },
      { name: 'Cardamom', query: 'green cardamom pods' },
      { name: 'Arabic coffee', note: 'With cardamom', query: 'arabic coffee cardamom', scene: 'small cups of Arabic coffee next to a bowl of ground coffee and cardamom pods' },
      { name: 'Black tea', query: 'loose black tea' },
      { name: 'Mint tea', query: 'dried mint tea' },
      { name: 'Thermos for tea', query: 'thermos flask', food: false },
      { name: 'Large water bottle', query: 'large reusable water bottle', food: false },
    ],
  },
  {
    id: 'cook-ahead',
    title: 'Cook ahead',
    examples: 'Freezer boxes, labels',
    icon: 'snowflake',
    tint: { bg: '#E1F5EE', fg: '#085041', soft: '#0F6E56' },
    items: [
      { name: 'Freezer containers', query: 'freezer containers with lids' },
      { name: 'Freezer bags', query: 'freezer bags' },
      { name: 'Freezer labels', query: 'freezer labels' },
      { name: 'Glass meal prep boxes', query: 'glass meal prep containers' },
      { name: 'Baking paper', query: 'parchment baking paper' },
      { name: 'Foil trays with lids', query: 'aluminum foil pans with lids' },
      { name: 'Slow cooker', query: 'slow cooker' },
      { name: 'Rice cooker', query: 'rice cooker' },
      { name: 'Pressure cooker', query: 'pressure cooker' },
      { name: 'Air fryer', note: 'Pakoras and samosas with less oil', query: 'air fryer' },
      { name: 'Food processor', query: 'food processor' },
      { name: 'Hand blender', note: 'For smooth soups', query: 'immersion hand blender' },
      { name: 'Large frying pan', query: 'large non stick frying pan' },
      { name: 'Samosa folding tool', query: 'samosa maker mould' },
    ],
  },
  {
    id: 'quran',
    title: 'Quran and duas',
    examples: 'Quran, dua books',
    icon: 'book',
    tint: { bg: '#EAF3DE', fg: '#27500A', soft: '#3B6D11' },
    partners: 'learning',
    items: [
      { name: 'Quran with English translation', query: 'quran english translation', scene: 'a closed hardcover book with a plain navy-blue cover and silver geometric corners' },
      { name: 'Quran with French translation', query: 'coran traduction francais', scene: 'a closed hardcover book with a plain burgundy cover and a thin gold border' },
      { name: 'Quran in Arabic', query: 'mushaf quran arabic', scene: 'a closed hardcover book with a plain deep-brown leather-look cover and an embossed geometric star' },
      { name: 'Colour-coded tajweed Quran', query: 'tajweed quran colour coded' },
      { name: 'Juz Amma for children', query: 'juz amma kids', scene: "a small closed children's Quran book with a soft pastel cover decorated with simple geometric patterns" },
      { name: 'Quran stand', query: 'quran rehal stand', scene: 'an empty light-coloured carved wooden folding book stand (rehal), opened in an X shape' },
      { name: 'Quran reading pen', query: 'quran reading pen', scene: 'a white reading pen with a small speaker, next to its charging cable and a closed white book' },
      { name: 'Fortress of the Muslim', note: 'Daily duas (Hisnul Muslim)', query: 'fortress of the muslim hisnul muslim', scene: 'a small closed pocket-size dua book with a plain teal cover and a gold border' },
      { name: 'Ramadan journal', query: 'ramadan journal planner', scene: 'a closed spiral-bound planner notebook with a terracotta cover and a small crescent stamp' },
      { name: 'Quran cover', query: 'quran cover', scene: 'a quilted velvet zip book cover in dusty rose' },
      { name: 'Quran bookmarks', query: 'islamic bookmarks' },
      { name: 'Prophets stories book', query: 'stories of the prophets book' },
    ],
  },
  {
    id: 'prayer',
    title: 'Prayer',
    examples: 'Prayer mats, tasbih',
    icon: 'mosque',
    tint: { bg: '#EEEDFE', fg: '#3C3489', soft: '#534AB7' },
    partners: 'clothing',
    items: [
      { name: 'Prayer mat', query: 'prayer mat' },
      { name: 'Thick prayer mat', note: 'Soft for long taraweeh', query: 'thick padded prayer mat', scene: 'thick padded burgundy-red prayer mat with a cream border, folded in thirds to show its cushioned thickness' },
      { name: 'Travel prayer mat', query: 'travel prayer mat', scene: 'slim light-grey travel prayer mat rolled up next to its small zipped navy pouch' },
      { name: 'Prayer dress', query: 'prayer dress women', partner: 'clothing', scene: "a neatly folded two-piece women's prayer outfit in plain soft sky-blue cotton" },
      { name: 'Prayer clothes for girls', query: 'prayer dress girls', partner: 'clothing', scene: "a small folded girls' prayer set in pale yellow cotton with tiny white flower print" },
      { name: 'Thobe', query: 'thobe men', partner: 'clothing', scene: "a folded men's thobe in light sand-beige fabric" },
      { name: 'Kufi prayer cap', query: 'kufi prayer cap' },
      { name: 'Tasbih', query: 'tasbih prayer beads', scene: 'a tasbih of 33 round olive-wood beads with a silk tassel, laid in a loose circle' },
      { name: 'Digital tasbih counter', query: 'digital tasbih counter', scene: 'a matte black palm-size handheld digital counter shaped like a smooth pebble, with a blank screen, one button and a short wrist strap' },
      { name: 'Tasbih ring counter', query: 'tasbih ring counter', scene: 'a small silver finger-ring tasbih counter with a tiny round screen' },
      { name: 'Miswak', query: 'miswak sticks' },
      { name: 'Alcohol-free attar', query: 'alcohol free attar' },
      { name: 'Prayer chair', note: 'For elders who pray seated', query: 'prayer chair muslim' },
      { name: 'Qibla compass', query: 'qibla compass' },
    ],
  },
  {
    id: 'kids',
    title: 'For the kids',
    examples: 'Calendars, books',
    icon: 'puzzle',
    tint: { bg: '#FBEAF0', fg: '#72243E', soft: '#993556' },
    items: [
      { name: 'Ramadan countdown calendar', query: 'ramadan countdown calendar' },
      { name: 'Ramadan activity book', query: 'ramadan activity book kids' },
      { name: 'Islamic story books', query: 'islamic story books for kids' },
      { name: 'Arabic alphabet puzzle', query: 'arabic alphabet puzzle' },
      { name: 'Good deeds chart', query: 'ramadan good deeds chart kids' },
      { name: "Kids' prayer mat", query: 'kids prayer mat', scene: "a small children's prayer mat in soft pastel pink and lilac with a simple arch outline" },
      { name: 'Lantern craft kit', query: 'ramadan lantern craft kit' },
      { name: 'Ramadan colouring book', query: 'ramadan coloring book' },
      { name: 'Arabic letter magnets', query: 'arabic alphabet magnets' },
      { name: "Kids' tasbih counter", query: 'kids tasbih counter', scene: "a bright mint-green and white children's finger tasbih counter" },
      { name: 'Islamic board game', query: 'islamic board game' },
      { name: 'Ramadan sticker book', query: 'ramadan stickers kids' },
    ],
  },
  {
    id: 'decor',
    title: 'Decorations',
    examples: 'Lanterns, lights',
    icon: 'sparkles',
    tint: { bg: '#FAECE7', fg: '#712B13', soft: '#993C1D' },
    items: [
      { name: 'Ramadan lanterns', query: 'ramadan lantern', scene: 'three metal lanterns in copper, silver and colourful stained glass, lit with candles' },
      { name: 'Moon and star lights', query: 'ramadan string lights moon star' },
      { name: 'Ramadan Mubarak banner', query: 'ramadan mubarak banner' },
      { name: 'Crescent moon lamp', query: 'crescent moon lamp' },
      { name: 'Ramadan table runner', query: 'ramadan table runner', scene: 'a navy-blue table runner with a simple gold crescent pattern on a long table' },
      { name: 'LED candles', query: 'led candles flameless', scene: 'a cluster of white flameless LED pillar candles of different heights, glowing softly' },
      { name: 'Eid Mubarak balloons', query: 'eid mubarak balloons' },
      { name: 'Calligraphy wall art', query: 'islamic calligraphy wall art' },
      { name: 'Ramadan door sign', query: 'ramadan door hanger sign' },
      { name: 'Ramadan cushion covers', query: 'ramadan cushion covers', scene: 'two cushions with sage-green and mustard covers printed with simple crescent and star shapes, on a sofa' },
      { name: 'Window stickers', query: 'ramadan window stickers' },
      { name: 'Ramadan wreath', query: 'ramadan wreath' },
    ],
  },
  {
    id: 'hosting',
    title: 'Hosting iftar',
    examples: 'Platters, tea glasses',
    icon: 'bowl',
    tint: { bg: '#E6F1FB', fg: '#0C447C', soft: '#185FA5' },
    items: [
      { name: 'Serving platters', query: 'serving platters' },
      { name: 'Date bowl', query: 'date serving bowl' },
      { name: 'Tea glasses', query: 'tea glasses set' },
      { name: 'Teapot', query: 'teapot' },
      { name: 'Arabic coffee pot', note: 'Dallah', query: 'arabic coffee dallah' },
      { name: 'Finjan coffee cups', query: 'arabic coffee cups finjan' },
      { name: 'Samovar', note: 'Tea for a crowd', query: 'electric samovar' },
      { name: 'Large cooking pot', query: 'large stock pot' },
      { name: 'Soup bowls', query: 'soup bowls set' },
      { name: 'Soup ladle', query: 'soup ladle' },
      { name: 'Disposable plates', note: 'For big gatherings', query: 'disposable plates heavy duty' },
      { name: 'Drink dispenser', query: 'beverage dispenser' },
      { name: 'Food warmers', query: 'chafing dish set' },
      { name: 'Tablecloth', query: 'tablecloth' },
      { name: 'Floor dining mat', note: 'Sufra, dastarkhan', query: 'dastarkhan floor dining mat', scene: 'a long rectangular floor dining cloth in terracotta and cream geometric print, spread on a rug with a few serving dishes' },
      { name: 'Serving trays', query: 'serving trays with handles' },
    ],
  },
  {
    id: 'eid',
    title: 'Eid gifts',
    examples: 'For family and kids',
    icon: 'gift',
    tint: { bg: '#FBEAF0', fg: '#72243E', soft: '#993556' },
    items: [
      { name: 'Eid money envelopes', query: 'eid money envelopes', scene: 'a fan of small pastel envelopes in peach, mint and lavender with simple star patterns' },
      { name: 'Eid gift bags', query: 'eid mubarak gift bags', scene: 'small white paper gift bags with gold star patterns and ribbon handles' },
      { name: 'Eid cards', query: 'eid mubarak cards', scene: 'a few blank greeting cards in coral and cream with simple geometric patterns, next to envelopes' },
      { name: 'Chocolate-covered dates', query: 'chocolate covered dates', food: true },
      { name: 'Baklava box', query: 'baklava gift box', food: true },
      { name: 'Turkish delight', query: 'turkish delight lokum', food: true },
      { name: 'Roasted vermicelli', note: 'For sheer khurma and seviyan', query: 'roasted vermicelli', food: true, scene: 'long, very thin, dry, golden-brown roasted wheat vermicelli folded in loose nests' },
      { name: 'Henna cones', query: 'natural henna cones' },
      { name: 'Attar gift set', query: 'attar gift set alcohol free', scene: 'a wooden box holding four small cut-glass perfume oil bottles' },
      { name: 'Bakhoor and burner', query: 'bakhoor incense burner' },
      { name: 'Prayer mat gift set', query: 'prayer mat gift set', scene: 'an open cream gift box holding a folded navy prayer mat, white prayer beads and a small book' },
      { name: 'Islamic gift box', query: 'islamic gift box', scene: 'an open kraft-paper gift box with dates, a small bottle of perfume oil and prayer beads' },
    ],
  },
];

/** Where the item's photo is stored (made once, the same for everyone). */
export const RAMADAN_PHOTO_BASE = 'https://psxwslmsjdtfzneoujea.supabase.co/storage/v1/object/public/recipe-images/ramadan/';

export function ramadanSlug(name: string): string {
  return name.toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
}

export function ramadanPhoto(item: RamadanItem): string {
  // Bump the version when photos are remade, so phones don't keep the old ones.
  return `${RAMADAN_PHOTO_BASE}${ramadanSlug(item.name)}.webp?v=${item.photoVersion ?? 3}`;
}

/**
 * Photo styles, taken in turn down each category so items next to each other
 * never share a background, a bowl or a colour.
 */
const OBJECT_SETTINGS = [
  'on a pale oak table against a plain warm-white wall',
  'on a white marble surface with a soft grey background',
  'on a light linen cloth over a pale wooden floor',
  'on terracotta tiles in soft morning light',
  'on a sage-green painted surface with a plain background',
  'on a cream stone surface with a plain beige wall',
  'on a dusty-blue painted surface with a plain background',
];
const OBJECT_ACCENTS = ['soft blue', 'terracotta', 'sage green', 'mustard yellow', 'blush pink', 'teal', 'warm grey', 'lavender'];
const FOOD_STYLES = [
  'in a clear glass jar on a white marble counter',
  'in a white porcelain bowl on a light oak board',
  'in a cobalt-blue glazed bowl on a cream linen cloth',
  'in a small olive-wood bowl on dark grey slate',
  'in a terracotta dish on pale cream tiles',
  'in a speckled green enamel bowl on a light wooden table',
  'on a round brass tray on a dusty-pink surface',
  'in a black matte stoneware bowl on light grey concrete',
];

/** What the photo should show, for the photo maker (no brands, no people). */
export function ramadanPhotoPrompt(item: RamadanItem, category: RamadanCategory): string {
  const food = item.food ?? category.food ?? false;
  const n = Math.max(0, category.items.indexOf(item));
  if (food) {
    const subject = item.scene ?? item.name.toLowerCase();
    const style = FOOD_STYLES[n % FOOD_STYLES.length];
    // Drinks, bottles and stacks of sheets stand on their own: keep only the surface.
    const where = /\b(jug|cups|glasses|bottle|stack)\b/.test(subject) ? style.slice(style.indexOf(' on ') + 1) : style;
    return `Professional food photograph of ${subject}, ${where}; soft natural daylight, gentle shadows, realistic textures. Do not add lanterns or crescent decorations.`;
  }
  const subject = item.scene ?? `${item.name.toLowerCase()}, with touches of ${OBJECT_ACCENTS[n % OBJECT_ACCENTS.length]}`;
  return `Professional product photograph of ${subject}, the only subject, ${OBJECT_SETTINGS[n % OBJECT_SETTINGS.length]}; soft natural daylight, gentle shadows, realistic materials. Do not add lanterns, crescent decorations, dates or other props unless they are the item itself.`;
}

export function ramadanCategory(id: string | null | undefined): RamadanCategory | null {
  return RAMADAN_CATEGORIES.find((c) => c.id === id) ?? null;
}

/** The category's items with their Amazon links; clothing is left to partners when there are any. */
export function ramadanItems(
  category: RamadanCategory,
  currency: string | null | undefined,
  hasPartners: { clothing: boolean }
): (RamadanItem & { url: string; affiliate: boolean; image: string })[] {
  return category.items
    .filter((i) => !(i.partner === 'clothing' && hasPartners.clothing))
    .map((i) => ({ ...i, ...amazonToolUrl(i.query, currency), image: ramadanPhoto(i) }));
}
