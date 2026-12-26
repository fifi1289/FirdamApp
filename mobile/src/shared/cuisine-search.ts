// GENERATED from features/kitchen-setup/cuisine-search.ts by mobile/scripts/sync-shared.mjs — do not edit here.
/**
 * Finding a cuisine by typing: people search their country ("Morocco", "Maroc",
 * "المغرب") or the cuisine ("Moroccan", "marocaine", "مغربي"), in any of the
 * three languages, with or without accents. Shared by the website and the app.
 */

/** Country names for each cuisine (English, French, Arabic, and common spellings). */
export const CUISINE_PLACES: Record<string, string[]> = {
  Moroccan: ['Morocco', 'Maroc', 'المغرب'],
  Algerian: ['Algeria', 'Algérie', 'الجزائر'],
  Tunisian: ['Tunisia', 'Tunisie', 'تونس'],
  Libyan: ['Libya', 'Libye', 'ليبيا'],
  Egyptian: ['Egypt', 'Égypte', 'مصر'],
  Lebanese: ['Lebanon', 'Liban', 'لبنان'],
  Syrian: ['Syria', 'Syrie', 'سوريا', 'سورية'],
  Palestinian: ['Palestine', 'فلسطين'],
  Jordanian: ['Jordan', 'Jordanie', 'الأردن'],
  Iraqi: ['Iraq', 'Irak', 'العراق'],
  Saudi: ['Saudi Arabia', 'KSA', 'Arabie saoudite', 'السعودية'],
  Emirati: ['UAE', 'United Arab Emirates', 'Emirates', 'Dubai', 'Émirats arabes unis', 'الإمارات'],
  Kuwaiti: ['Kuwait', 'Koweït', 'الكويت'],
  Qatari: ['Qatar', 'قطر'],
  Bahraini: ['Bahrain', 'Bahreïn', 'البحرين'],
  Omani: ['Oman', 'عمان', 'عُمان'],
  Yemeni: ['Yemen', 'Yémen', 'اليمن'],
  Turkish: ['Turkey', 'Türkiye', 'Turquie', 'تركيا'],
  Iranian: ['Iran', 'Persian', 'Perse', 'إيران'],
  Pakistani: ['Pakistan', 'باكستان'],
  Indian: ['India', 'Inde', 'الهند'],
  Bangladeshi: ['Bangladesh', 'بنغلاديش'],
  Afghan: ['Afghanistan', 'أفغانستان'],
  Somali: ['Somalia', 'Somalie', 'الصومال'],
  Sudanese: ['Sudan', 'Soudan', 'السودان'],
  Ethiopian: ['Ethiopia', 'Éthiopie', 'إثيوبيا'],
  Senegalese: ['Senegal', 'Sénégal', 'السنغال'],
  Nigerian: ['Nigeria', 'نيجيريا'],
  Malaysian: ['Malaysia', 'Malaisie', 'ماليزيا'],
  Indonesian: ['Indonesia', 'Indonésie', 'إندونيسيا'],
  Italian: ['Italy', 'Italie', 'إيطاليا'],
  French: ['France', 'فرنسا'],
  Spanish: ['Spain', 'Espagne', 'إسبانيا'],
  Greek: ['Greece', 'Grèce', 'اليونان'],
  Mexican: ['Mexico', 'Mexique', 'المكسيك'],
  American: ['USA', 'United States', 'États-Unis', 'أمريكا', 'الولايات المتحدة'],
  British: ['UK', 'United Kingdom', 'England', 'Royaume-Uni', 'Angleterre', 'بريطانيا'],
  Chinese: ['China', 'Chine', 'الصين'],
  Japanese: ['Japan', 'Japon', 'اليابان'],
  Korean: ['Korea', 'Corée', 'كوريا'],
  Thai: ['Thailand', 'Thaïlande', 'تايلاند'],
  Filipino: ['Philippines', 'الفلبين'],
  Uzbek: ['Uzbekistan', 'Ouzbékistan', 'أوزبكستان'],
  Bosnian: ['Bosnia', 'Bosnie', 'البوسنة'],
  Kenyan: ['Kenya', 'كينيا'],
  Ghanaian: ['Ghana', 'غانا'],
};

/** Lower case, no accents, no Arabic short vowels or "al-" difference. */
export function foldText(s: string): string {
  return s
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[\u064B-\u065F\u0670]/g, '')
    .replace(/[أإآ]/g, 'ا')
    .replace(/ة/g, 'ه')
    .replace(/ى/g, 'ي')
    .replace(/^ال/, '')
    .replace(/\s+/g, ' ')
    .trim();
}

/** Does this cuisine match what was typed? `label` is its name in the person's language. */
export function cuisineMatches(key: string, label: string, query: string): boolean {
  const q = foldText(query);
  if (!q) return true;
  const words = [key, label, ...(CUISINE_PLACES[key] ?? [])].map(foldText);
  return words.some((w) => w.includes(q) || w.split(' ').some((part) => part.startsWith(q)));
}
