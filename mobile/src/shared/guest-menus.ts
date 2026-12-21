// GENERATED from features/kitchen-setup/guest-menus.ts by mobile/scripts/sync-shared.mjs — do not edit here.
/**
 * Menus that go together: how families of each cuisine actually serve these dishes side by
 * side. Each course lists dishes that all suit the rest of the menu, matched to recipes by
 * name (case ignored). Guests first looks for one of these, and only fills a course it lacks
 * by the rules in guests-core (same cuisine or region, never fish with meat or chicken).
 * Shared by firdam.com and the app.
 */
import type { Course, Occasion } from './guests-core';

export type GuestMenu = {
  id: string;
  /** What the menu is; {0} becomes the main dish's cuisine: "A {0} family dinner" → "A Moroccan family dinner". */
  title: string;
  /** Cuisines its dishes may come from. */
  cuisines: string[];
  occasions: Occasion[];
  courses: Partial<Record<Course, string[]>>;
};

const MAGHREB = ['Moroccan', 'Algerian', 'Tunisian', 'Libyan'];
const LEVANT = ['Lebanese', 'Syrian', 'Palestinian', 'Jordanian', 'Levantine'];
const GULF = ['Saudi', 'Emirati', 'Kuwaiti', 'Qatari', 'Bahraini', 'Omani', 'Yemeni'];
const SOUTH_ASIA = ['Pakistani', 'Indian'];
const MEAL: Occasion[] = ['dinner', 'lunch'];
const ALL: Occasion[] = ['dinner', 'lunch', 'iftar'];

export const GUEST_MENUS: GuestMenu[] = [
  // ── Moroccan ──
  {
    id: 'ma-tagine-citron',
    title: '{0} family dinner',
    cuisines: MAGHREB,
    occasions: ALL,
    courses: {
      starter: ['^harira', 'harira soup', 'lentil soup', 'spiced carrot soup'],
      main: ['chicken tagine with olives and lemon', 'chicken mchermel', 'chicken tagine with potatoes and carrots', '^chicken tagine$'],
      side: ['^zaalouk', 'zaalouk and taktouka', 'tomato and cucumber salad', 'moroccan carrot salad'],
      dessert: ['orange and cinnamon salad', 'ghriba', 'chebakia'],
      drinks: ['^mint tea'],
    },
  },
  {
    id: 'ma-celebration',
    title: '{0} celebration',
    cuisines: MAGHREB,
    occasions: MEAL,
    courses: {
      starter: ['chicken pastilla'],
      main: ['lamb tagine with prunes', 'beef tagine with sweet potatoes and prunes', 'lamb mechoui', 'chicken tagine with quince'],
      side: ['zaalouk and taktouka', '^zaalouk', 'moroccan carrot salad', 'tomato and cucumber salad'],
      dessert: ['orange and cinnamon salad', 'ghriba', 'seffa'],
      drinks: ['^mint tea'],
    },
  },
  {
    id: 'ma-couscous',
    title: 'Friday couscous',
    cuisines: MAGHREB,
    occasions: MEAL,
    courses: {
      main: ['couscous with seven vegetables', 'beef couscous with seven vegetables', 'vegetable couscous with chickpeas'],
      side: ['tomato and cucumber salad', 'moroccan carrot salad', '^zaalouk'],
      dessert: ['orange and cinnamon salad', 'ghriba'],
      drinks: ['^mint tea'],
    },
  },
  {
    id: 'ma-kefta',
    title: '{0} home dinner',
    cuisines: MAGHREB,
    occasions: MEAL,
    courses: {
      starter: ['lentil soup', 'spiced carrot soup', 'bissara'],
      main: ['kefta mkaouara', 'beef kefta and egg tagine', 'beef tagine with artichokes and peas', 'lamb and turnip tagine'],
      side: ['^zaalouk', 'tomato and cucumber salad', 'moroccan carrot salad'],
      dessert: ['ghriba', 'orange and cinnamon salad'],
      drinks: ['^mint tea'],
    },
  },
  {
    id: 'ma-fish',
    title: '{0} fish dinner',
    cuisines: MAGHREB,
    occasions: MEAL,
    courses: {
      starter: ['bissara', 'lentil soup', 'spiced carrot soup'],
      main: ['fish tagine with chermoula', 'baked fish with spices', 'spiced grilled shrimp'],
      side: ['tomato and cucumber salad', 'moroccan carrot salad', '^zaalouk'],
      dessert: ['orange and cinnamon salad', 'ghriba'],
      drinks: ['^mint tea'],
    },
  },
  {
    id: 'ma-iftar',
    title: '{0} iftar',
    cuisines: MAGHREB,
    occasions: ['iftar'],
    courses: {
      starter: ['^harira', 'harira soup', 'bissara'],
      main: ['chicken tagine with olives and lemon', 'kefta mkaouara', 'chicken rfissa'],
      side: ['msemen', 'batbout', 'harsha', 'harcha'],
      dessert: ['chebakia', 'sellou', 'ghriba'],
      drinks: ['^mint tea', 'date smoothie'],
    },
  },
  // ── Algerian ──
  {
    id: 'dz-chtitha',
    title: '{0} family dinner',
    cuisines: MAGHREB,
    occasions: ALL,
    courses: {
      starter: ['chorba frik', 'chorba khodar', 'bourek'],
      main: ['chtitha djej', 'chicken and olive tagine', 'mthawem', 'mderbel', 'kefta meatball tagine'],
      side: ['tomato and cucumber salad', 'moroccan carrot salad', 'slata'],
      dessert: ['makrout', 'ghriba'],
      drinks: ['^mint tea'],
    },
  },
  {
    id: 'dz-feast',
    title: '{0} feast',
    cuisines: MAGHREB,
    occasions: ALL,
    courses: {
      starter: ['chorba frik', 'bourek', 'dolma kourchef'],
      main: ['couscous with lamb and seven vegetables', 'rechta', 'mrouzia', 'lham la', 'tlitli', 'chakhchoukha'],
      side: ['tomato and cucumber salad', 'slata'],
      dessert: ['makrout', 'ghriba'],
      drinks: ['^mint tea'],
    },
  },
  // ── Tunisian ──
  {
    id: 'tn-couscous',
    title: '{0} dinner',
    cuisines: MAGHREB,
    occasions: ALL,
    courses: {
      starter: ['brik', 'shorba zite', 'chorba'],
      main: ['lamb couscous with harissa', 'kamounia', 'mloukhia', 'mrouzia with lamb', 'malfouf'],
      side: ['slata mechou', 'tomato and cucumber salad'],
      dessert: ['makroudh', 'makrout'],
      drinks: ['^mint tea'],
    },
  },
  {
    id: 'tn-fish',
    title: '{0} fish dinner',
    cuisines: MAGHREB,
    occasions: MEAL,
    courses: {
      starter: ['brik bil-rebii', 'brik', 'shorba zite'],
      main: ['fish couscous', 'mchermela', 'chmenni'],
      side: ['slata mechou', 'tomato and cucumber salad'],
      dessert: ['makroudh'],
      drinks: ['^mint tea'],
    },
  },
  // ── Lebanese / Levant ──
  {
    id: 'lb-grill',
    title: '{0} mezze and grill',
    cuisines: LEVANT,
    occasions: MEAL,
    courses: {
      starter: ['warak enab', 'spinach fatayer', 'baba gh?anoush', 'msabbaha', 'muhammara', 'kibbeh'],
      main: ['shish ta[wo]', 'mixed grill', 'kafta skewers', 'beef kofta skewers', 'kebab halabi'],
      side: ['tabbouleh', 'fattoush'],
      dessert: ['knafeh', 'maamoul', 'mahalabiya', 'mhalabiya'],
      drinks: ['jallab', 'lemonade', 'arabic coffee', 'kahwe'],
    },
  },
  {
    id: 'lb-home',
    title: '{0} home dinner',
    cuisines: LEVANT,
    occasions: ALL,
    courses: {
      starter: ['adas bi hamod', 'lentil soup', 'shorbat adas', 'freekeh soup'],
      main: ['daoud basha', 'kousa mahshi', 'sheikh el mahshi', 'sheikh al-mahshi', 'yakhnit', 'bamia', 'fasolia', 'malfouf'],
      side: ['fattoush', 'tabbouleh'],
      dessert: ['maamoul', 'mahalabiya', 'mhalabiya'],
      drinks: ['arabic coffee', 'mint'],
    },
  },
  {
    id: 'lb-feast',
    title: '{0} feast',
    cuisines: LEVANT,
    occasions: ALL,
    courses: {
      starter: ['kibbeh bil sanieh', 'kibbeh', 'warak enab', 'muhammara'],
      main: ['ouzi', 'moughrabieh', 'moghrabieh', 'makloubeh', 'maqlub', 'maqluba', 'mansaf', 'qidreh'],
      side: ['fattoush', 'tabbouleh'],
      dessert: ['knafeh', 'maamoul', 'qatayef'],
      drinks: ['arabic coffee', 'jallab'],
    },
  },
  {
    id: 'lb-fish',
    title: '{0} fish dinner',
    cuisines: LEVANT,
    occasions: MEAL,
    courses: {
      starter: ['msabbaha', 'baba gh?anoush', 'spinach fatayer', 'mtabbal', 'muhammara'],
      main: ['sayadieh'],
      side: ['tabbouleh', 'fattoush'],
      dessert: ['maamoul', 'mahalabiya'],
      drinks: ['lemonade', 'arabic coffee'],
    },
  },
  {
    id: 'ps-musakhan',
    title: '{0} dinner with musakhan or maqluba',
    cuisines: LEVANT,
    occasions: ALL,
    courses: {
      starter: ['freekeh soup', 'falafel with tahini', 'mulukhiyah'],
      main: ['musakhan', 'maqluba', 'freekeh with chicken', 'chicken freekeh'],
      side: ['fattoush', 'mtabbal', 'baba ganoush', 'mujadara'],
      dessert: ['knafeh', 'mhalabiya'],
      drinks: ['arabic coffee', 'sage tea', 'maramiya'],
    },
  },
  {
    id: 'sy-yogurt',
    title: '{0} dinner with yogurt dishes',
    cuisines: LEVANT,
    occasions: ALL,
    courses: {
      starter: ['yalanji', 'muhammara', 'sfeeha', 'kibbeh'],
      main: ['shakriyeh', 'kibbeh labanieh', 'sheikh al-mahshi', 'kousa mahshi', 'freekeh pilaf with roasted chicken'],
      side: ['fattoush', 'tabbouleh', 'mtabbal'],
      dessert: ['mahalabiya', 'qatayef', 'halawet'],
      drinks: ['kahwe', 'arabic coffee'],
    },
  },
  // ── Egyptian ──
  {
    id: 'eg-molokhia',
    title: '{0} family dinner',
    cuisines: ['Egyptian', ...LEVANT],
    occasions: ALL,
    courses: {
      starter: ['shorbet ads', 'egyptian lentil soup', 'lentil soup'],
      main: ['molokhia with chicken', 'mulukhiyah', 'mahshi', 'lamb stew'],
      side: ['salata baladi', 'baba gh?anoush', 'tahini'],
      dessert: ['om ali', 'basbousa', 'roz bel laban', 'rice pudding with cinnamon'],
      drinks: ['karkade', 'hibiscus', 'mint tea'],
    },
  },
  {
    id: 'eg-grill',
    title: '{0} grill night',
    cuisines: ['Egyptian', ...LEVANT],
    occasions: MEAL,
    courses: {
      starter: ['ta.ameya', 'shorbet ads', 'lentil soup'],
      main: ['^beef kofta', 'chicken kebabs', 'grilled chicken', 'hawawshi'],
      side: ['salata baladi', 'tahini', 'baba gh?anoush'],
      dessert: ['basbousa', 'om ali'],
      drinks: ['karkade', 'hibiscus', 'mint tea'],
    },
  },
  // ── Turkish ──
  {
    id: 'tr-kebab',
    title: '{0} kebab dinner',
    cuisines: ['Turkish'],
    occasions: MEAL,
    courses: {
      starter: ['mercimek', 'ezogelin', 'sigara', 'su böreği'],
      main: ['adana kebab', 'iskender', 'izgara köfte', 'tavuk şiş', 'beyti', 'ali nazik'],
      side: ['çoban', 'piyaz', 'kısır'],
      dessert: ['baklava', 'künefe', 'sütlaç', 'revani'],
      drinks: ['^çay', 'ayran'],
    },
  },
  {
    id: 'tr-home',
    title: '{0} home dinner',
    cuisines: ['Turkish'],
    occasions: ALL,
    courses: {
      starter: ['mercimek', 'yayla', 'ezogelin'],
      main: ['karnıyarık', 'etli taze fasulye', 'tas kebap', 'hünkar', 'güveç', 'kuzu tandır', 'mantı'],
      side: ['çoban', 'cacık', 'kısır', 'piyaz'],
      dessert: ['sütlaç', 'irmik helvası', 'revani'],
      drinks: ['^çay', 'ayran'],
    },
  },
  // ── Gulf / Iraq / Yemen ──
  {
    id: 'gulf-kabsa',
    title: '{0} rice feast',
    cuisines: [...GULF, 'Iraqi'],
    occasions: ALL,
    courses: {
      starter: ['shorbat adas', 'lentil soup', 'harees', 'sambus', 'mutabbaq'],
      main: ['kabsa', 'mandi', 'majboos', 'bukhari', 'mukhabbara', 'ghuzi', 'quzi'],
      side: ['daqus', 'salata', 'tabbouleh', 'jajeek'],
      dessert: ['luqaimat', 'lgeimat', 'kleicha', 'mahalabiya'],
      drinks: ['arabic coffee', 'qahwa', 'karak', 'laban'],
    },
  },
  {
    id: 'ye-saltah',
    title: '{0} lunch',
    cuisines: ['Yemeni', ...GULF],
    occasions: MEAL,
    courses: {
      starter: ['shorbat adas', 'sambusa'],
      main: ['saltah', 'fahsa', 'zurbian', 'chicken mandi'],
      side: ['moutabal', 'salata'],
      dessert: ['bint al sahn', 'luqaimat'],
      drinks: ['qishr', 'adeni tea', 'arabic coffee'],
    },
  },
  {
    id: 'iq-dolma',
    title: '{0} family dinner',
    cuisines: ['Iraqi', ...GULF],
    occasions: ALL,
    courses: {
      starter: ['kibbeh', 'sambousek', 'shorbat adas'],
      main: ['dolma', 'maqlooba', 'masgouf', 'tashreeb', 'quzi'],
      side: ['jajeek', 'salata'],
      dessert: ['kleicha', 'zardah'],
      drinks: ['chai', 'tea', 'laban'],
    },
  },
  // ── Iranian ──
  {
    id: 'ir-khoresh',
    title: '{0} dinner',
    cuisines: ['Iranian'],
    occasions: ALL,
    courses: {
      starter: ['ash reshteh', 'mirza gh?asemi', 'kashk'],
      main: ['ghormeh sabzi', 'fesenjan', 'joojeh kabab', 'khoresht'],
      side: ['zereshk polow', 'jeweled rice', 'shirazi'],
      dessert: ['sholeh zard', 'faloodeh'],
      drinks: ['doogh', 'tea'],
    },
  },
  // ── Pakistani / Indian ──
  {
    id: 'pk-biryani',
    title: '{0} biryani dinner',
    cuisines: SOUTH_ASIA,
    occasions: ALL,
    courses: {
      starter: ['samosa', 'pakora', 'chana chaat', 'chicken corn soup'],
      main: ['biryani'],
      side: ['raita', 'kachumber'],
      dessert: ['kheer', 'gulab jamun', 'sheer khurma', 'gajar ka halwa'],
      drinks: ['lassi', 'chai'],
    },
  },
  {
    id: 'pk-karahi',
    title: '{0} curry night',
    cuisines: SOUTH_ASIA,
    occasions: ALL,
    courses: {
      starter: ['samosa', 'pakora', 'chana chaat', 'aloo tikki'],
      main: ['karahi', 'korma', 'nihari', 'rogan josh', 'butter chicken', 'chicken tikka masala', 'bhuna gosht', 'haleem'],
      side: ['naan', 'jeera rice', 'daal', 'dal', 'raita', 'kachumber'],
      dessert: ['kheer', 'gulab jamun', 'firni', 'gajar ka halwa'],
      drinks: ['lassi', 'chai'],
    },
  },
  {
    id: 'in-veg',
    title: '{0} vegetarian dinner',
    cuisines: SOUTH_ASIA,
    occasions: ALL,
    courses: {
      starter: ['samosa', 'pakora', 'onion bhaji', 'aloo tikki'],
      main: ['palak paneer', 'paneer tikka masala', 'chana masala', 'dal makhani', 'malai kofta', 'aloo gobi'],
      side: ['naan', 'jeera rice', 'raita', 'kachumber'],
      dessert: ['kheer', 'gulab jamun', 'rasgulla', 'ras malai'],
      drinks: ['mango lassi', 'masala chai'],
    },
  },
  // ── West Africa ──
  {
    id: 'sn-yassa',
    title: '{0} dinner',
    cuisines: ['Senegalese', 'Nigerian', 'Ghanaian'],
    occasions: ALL,
    courses: {
      starter: ['fataya', 'akara'],
      main: ['chicken yassa', 'mafe', 'thieboudienne', 'yassa'],
      dessert: ['thiakry', 'ngalakh'],
      drinks: ['bissap', 'bouye', 'ginger'],
    },
  },
  {
    id: 'ng-jollof',
    title: '{0} party',
    cuisines: ['Nigerian', 'Ghanaian'],
    occasions: MEAL,
    courses: {
      starter: ['suya', 'puff-puff', 'akara', 'pepper soup'],
      main: ['jollof', 'egusi', 'fried rice'],
      dessert: ['chin chin', 'puff-puff'],
      drinks: ['zobo', 'chapman'],
    },
  },
  // ── Southeast Asia ──
  {
    id: 'my-rendang',
    title: '{0} feast',
    cuisines: ['Malaysian', 'Indonesian', 'Bruneian', 'Singaporean'],
    occasions: ALL,
    courses: {
      starter: ['satay', 'epok-epok', 'curry puff', 'soto', 'perkedel'],
      main: ['rendang', 'nasi lemak', 'ayam masak merah', 'nasi goreng', 'gulai'],
      side: ['acar', 'urap', 'kerabu', 'rojak'],
      dessert: ['kuih', 'klepon', 'pulut', 'cendol'],
      drinks: ['teh tarik', 'bandung'],
    },
  },
  // ── Italian ──
  {
    id: 'it-dinner',
    title: '{0} dinner',
    cuisines: ['Italian'],
    occasions: MEAL,
    courses: {
      starter: ['minestrone', 'arancini', 'bruschetta', 'melanzane'],
      main: ['lasagna', 'lasagne', 'chicken parmigiana', 'chicken milanese', 'risotto', 'penne', 'spaghetti'],
      side: ['caprese', 'panzanella', 'rocket', 'insalata', 'orzo salad'],
      dessert: ['tiramisu', 'panna cotta', 'bomboloni', 'cannoli'],
      drinks: ['lemonade', 'espresso'],
    },
  },
  // ── Tea & sweets ──
  {
    id: 'tea-maghreb',
    title: '{0} tea time',
    cuisines: MAGHREB,
    occasions: ['tea'],
    courses: {
      dessert: ['ghriba', 'chebakia', 'makrout', 'kaab el ghzal', 'gazelle', 'briouats with almonds', 'sellou'],
      drinks: ['^mint tea'],
      kids: ['msemen', 'baghrir', 'harcha'],
    },
  },
  {
    id: 'tea-levant',
    title: '{0} coffee and sweets',
    cuisines: LEVANT,
    occasions: ['tea'],
    courses: {
      dessert: ['maamoul', 'knafeh', 'baklava', 'qatayef', 'mahalabiya'],
      drinks: ['arabic coffee', 'kahwe', 'mint tea'],
    },
  },
];
