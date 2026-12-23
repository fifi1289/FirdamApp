// GENERATED from features/recipes/kitchen-tools.ts by mobile/scripts/sync-shared.mjs — do not edit here.
import { amazonToolUrl } from './shop-links';

/**
 * Kitchen tools a recipe calls for ("Helps to have" on the recipe page). The
 * names match recipe_equipment.equipment (English); each one says what works
 * instead, so nobody has to buy anything, and opens an Amazon search in the
 * family's own store (with Firdam's tag where it has one). Shared by the
 * website and the phone app (copied by mobile/scripts/sync-shared.mjs).
 */
const TOOLS: Record<string, { alt: string; query: string }> = {
  Tagine: { alt: 'A heavy pot works too', query: 'tagine cooking pot' },
  'Pressure cooker': { alt: 'A pot works too, it just takes longer', query: 'pressure cooker' },
  'Slow cooker': { alt: 'A heavy pot on low heat works too', query: 'slow cooker' },
  'Air fryer': { alt: 'The oven works too', query: 'air fryer' },
  Wok: { alt: 'A large frying pan works too', query: 'wok pan' },
  Steamer: { alt: 'A colander over a pot with a lid works too', query: 'steamer basket' },
  'Food processor': { alt: 'A blender or a sharp knife works too', query: 'food processor' },
  Blender: { alt: 'A hand blender works too', query: 'blender' },
  Skewers: { alt: 'Wooden or metal ones both work', query: 'metal skewers' },
  'Rolling pin': { alt: 'A clean glass bottle works too', query: 'rolling pin' },
  'Spice grinder': { alt: 'A mortar and pestle works too', query: 'spice grinder' },
  'Mortar and pestle': { alt: 'A spice grinder works too', query: 'mortar and pestle' },
  'Cast-iron skillet': { alt: 'A heavy frying pan works too', query: 'cast iron skillet' },
  'Springform pan': { alt: 'A cake tin lined with baking paper works too', query: 'springform pan' },
  'Muffin tin': { alt: 'Paper cases on a baking tray work too', query: 'muffin tin' },
  'Loaf pan': { alt: 'Any deep baking dish works too', query: 'loaf pan' },
};

export interface RecipeTool {
  name: string;
  alt: string;
  url: string;
  affiliate: boolean;
}

/** The recipe's tools that Firdam knows, in order, each with its Amazon search. */
export function recipeTools(equipment: string[], currency: string | null | undefined): RecipeTool[] {
  return equipment
    .filter((name, i) => TOOLS[name] && equipment.indexOf(name) === i)
    .map((name) => ({ name, alt: TOOLS[name].alt, ...amazonToolUrl(TOOLS[name].query, currency) }));
}
