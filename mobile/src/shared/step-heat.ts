// GENERATED from features/recipes/step-heat.ts by mobile/scripts/sync-shared.mjs — do not edit here.
/**
 * How hot the stove should be for a recipe step, read from the step's own
 * cooking word (in English, the language the recipes are written in), so a
 * step that says "simmer" shows "Low heat" without rewriting the recipe.
 *
 * Shared by the website and the app (copied by mobile/scripts/sync-shared.mjs).
 */

export type StepHeat = 'low' | 'medium' | 'medium-high' | 'high';

export const STEP_HEAT_LABEL: Record<StepHeat, string> = {
  low: 'Low heat',
  medium: 'Medium heat',
  'medium-high': 'Medium-high heat',
  high: 'High heat',
};

/** Steps that already say the heat, or don't happen on the stove. */
const SAYS_ALREADY = /\b(low|medium|high|gentle|gently|rolling|steady|lively)\b|°|\b(oven|air[- ]fryer|microwave|grill|broil|barbecue|bbq|slow cooker|pressure cooker|rice cooker|steamer)\b/i;

const RULES: [RegExp, StepHeat][] = [
  // "Bring to the boil, then simmer": the simmer is what lasts.
  [/\b(simmer|simmering|poach|poaching|braise|braising)\b/i, 'low'],
  [/\b(sear|searing|stir[- ]?fry|stir[- ]?frying|deep[- ]?fry|deep[- ]?frying|char)\b|\bbrown (the|it|them|both|on|all|each)\b/i, 'medium-high'],
  [/\b(fry|frying|pan[- ]?fry|saut[eé](ing)?|sweat|toast|toasting)(?![a-zà-ÿ])/i, 'medium'],
  [/\b(boil|to (a|the) boil)\b/i, 'high'],
];

export function stepHeat(englishStep: string | null | undefined): StepHeat | null {
  const text = englishStep ?? '';
  if (!text || SAYS_ALREADY.test(text)) return null;
  for (const [re, heat] of RULES) if (re.test(text)) return heat;
  return null;
}
