import "jsr:@supabase/functions-js/edge-runtime.d.ts";
// recipe-enrich: prepares storage, make-ahead and Ramadan (suhoor / iftar) facts for library
// recipes into recipe_enrichment, a review table. Nothing here changes a recipe: an admin
// checks a sample and copies the facts over in a separate step.
// Admin only (x-lunchbox-token, checked against the token kept in Vault).

const env = (n: string) => {
  const v = Deno.env.get(n);
  return v && v.trim() ? v.trim() : undefined;
};

async function rest<T>(path: string, init: RequestInit = {}): Promise<T> {
  const url = env("SUPABASE_URL")!, key = env("SUPABASE_SERVICE_ROLE_KEY")!;
  const res = await fetch(`${url}/rest/v1/${path}`, {
    ...init,
    headers: { apikey: key, Authorization: `Bearer ${key}`, "Content-Type": "application/json", ...(init.headers ?? {}) },
  });
  if (!res.ok) throw new Error(`Database ${res.status}: ${(await res.text()).slice(0, 300)}`);
  const text = await res.text();
  return (text ? JSON.parse(text) : null) as T;
}

async function fetchOpenAI(apiKey: string, body: unknown): Promise<Response> {
  for (let attempt = 0; ; attempt++) {
    const res = await fetch("https://api.openai.com/v1/chat/completions", {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${apiKey}` },
      body: JSON.stringify(body),
    });
    if (res.status !== 429 || attempt >= 3) return res;
    const text = await res.clone().text();
    if (/insufficient_quota|billing/i.test(text)) return res;
    await new Promise((r) => setTimeout(r, 1500 * (attempt + 1)));
  }
}

interface Recipe {
  id: string;
  name: string;
  short_description: string | null;
  storage_instructions: string | null;
  meal_types: { name: string } | null;
  cuisines: { name: string } | null;
  recipe_ingredients: { quantity: number | null; unit: string | null; ingredients: { name: string } | null }[];
  recipe_steps: { step_number: number; instruction: string }[];
}

const SEAFOOD = /\b(fish|salmon|tuna|cod|sardine|shrimp|prawn|mussel|clam|squid|calamari|crab|lobster|anchov|mackerel|tilapia|seafood)/i;
const RAW_EGG = /\b(mayonnaise|raw egg|tiramisu)\b/i;

const SYSTEM = [
  "You are a careful food-safety and home-cooking editor for a halal family recipe app. Be strict: most answers should be false unless clearly true.",
  "For the recipe given, answer ONLY with a JSON object with these keys:",
  '"fridge_days": whole number of days the cooked dish keeps in the fridge, following conservative home food-safety guidance (USDA-style: most cooked leftovers 3 to 4 days; fish and seafood dishes 2; dishes with fresh dairy, cream or eggs not cooked through at most 2; drinks and things best fresh 0 or 1).',
  '"reheat": one short sentence on how to reheat or serve leftovers, or null if served cold or best fresh.',
  '"freezer_ok": true only if the finished dish (or its dough) freezes and reheats well: soups, stews, tagines, curries, sauces, breads, doughs, msemen, bourek, many baked goods. False for salads, fried crispy foods, noodles, rice-only dishes, eggs, creamy or yogurt sauces, drinks.',
  '"freezer_months": whole number 1 to 3 if freezer_ok, else null.',
  '"make_ahead": true ONLY if the whole dish is still good after a day or more in the fridge or freezer and is commonly batch-cooked (soups, stews, tagines, curries, sauces, breads, doughs, energy balls, overnight oats, baked goods that keep). False for stir-fries, noodles, fried or crispy foods, grilled dishes, soft eggs, salads, drinks and anything best fresh. Marinating alone does not count.',
  '"make_ahead_note": if make_ahead, one short practical sentence (e.g. "Cook a big pot on Sunday and reheat portions for 3 days."); else null.',
  '"suhoor": true only for dishes people commonly eat at suhoor or that are clearly suitable: breakfast-type dishes, breads, eggs, oats, dairy, beans, dates, light filling dishes. False for heavy fried mains, very salty or very spicy food, drinks with caffeine, desserts.',
  '"iftar": true only for dishes suited to the iftar table: soups, dates and date-based dishes, main dishes, traditional Ramadan foods (harira, chorba, lentil soup, sambousek, bourek, briouats, chebakia, qatayef, kunafa), salads and starters served at iftar. False for breakfast-only foods, plain drinks and teas, snacks for kids lunchboxes.',
  '"cuisine_guess": only if the cuisine given is "International": the single most likely real cuisine of the dish in English (e.g. "Moroccan", "Levantine", "Indian"), or null if it is truly generic.',
  "Never invent facts beyond normal home-cooking knowledge. When unsure about storage, choose the safer, shorter time; when unsure about a tag, answer false.",
].join("\n");

function storageText(fridge: number | null, freezerOk: boolean, months: number | null, reheat: string | null): string | null {
  if (fridge === null) return null;
  const parts: string[] = [];
  if (fridge <= 1) parts.push(fridge === 0 ? "Best eaten fresh." : "Best fresh; keep leftovers in the fridge and use within 1 day.");
  else parts.push(`Keep in a covered container in the fridge for up to ${fridge} days.`);
  if (freezerOk && months) parts.push(`Freezes well for up to ${months} month${months > 1 ? "s" : ""}.`);
  if (reheat && fridge > 0) parts.push(reheat.trim().replace(/\.?$/, "."));
  return parts.join(" ");
}

function clampInt(v: unknown, lo: number, hi: number): number | null {
  const n = typeof v === "number" ? v : Number(v);
  if (v === null || v === undefined || !Number.isFinite(n)) return null;
  return Math.max(lo, Math.min(hi, Math.round(n)));
}

async function enrich(apiKey: string, r: Recipe) {
  const ingredients = r.recipe_ingredients.map((i) => [i.quantity, i.unit, i.ingredients?.name].filter(Boolean).join(" ")).filter(Boolean);
  const steps = [...r.recipe_steps].sort((a, b) => a.step_number - b.step_number).map((s) => `${s.step_number}. ${s.instruction}`);
  const user = [
    `Recipe: ${r.name}`,
    `Cuisine: ${r.cuisines?.name ?? "unknown"}`,
    `Meal: ${r.meal_types?.name ?? "unknown"}`,
    r.short_description ? `Description: ${r.short_description}` : "",
    `Ingredients: ${ingredients.join("; ")}`,
    `Steps:\n${steps.join("\n").slice(0, 2500)}`,
  ].filter(Boolean).join("\n");
  const res = await fetchOpenAI(apiKey, {
    model: "gpt-4o-mini",
    temperature: 0,
    max_tokens: 400,
    response_format: { type: "json_object" },
    messages: [{ role: "system", content: SYSTEM }, { role: "user", content: user }],
  });
  if (!res.ok) throw new Error(`OpenAI ${res.status}: ${(await res.text()).slice(0, 200)}`);
  const json = (await res.json()) as { choices?: { message?: { content?: string } }[] };
  const out = JSON.parse(json.choices?.[0]?.message?.content ?? "{}") as Record<string, unknown>;

  // Safety caps on top of the model's answer.
  const text = `${r.name} ${ingredients.join(" ")}`;
  let fridge = clampInt(out.fridge_days, 0, 4);
  if (fridge !== null && SEAFOOD.test(text)) fridge = Math.min(fridge, 2);
  if (fridge !== null && RAW_EGG.test(text)) fridge = Math.min(fridge, 2);
  const freezerOk = out.freezer_ok === true;
  return {
    recipe_id: r.id,
    storage_instructions: storageText(fridge, freezerOk, freezerOk ? clampInt(out.freezer_months, 1, 3) : null, typeof out.reheat === "string" ? out.reheat.slice(0, 200) : null),
    fridge_days: fridge,
    freezer_ok: freezerOk,
    freezer_months: freezerOk ? clampInt(out.freezer_months, 1, 3) : null,
    make_ahead: out.make_ahead === true,
    make_ahead_note: out.make_ahead === true && typeof out.make_ahead_note === "string" ? out.make_ahead_note.slice(0, 200) : null,
    suhoor: out.suhoor === true,
    iftar: out.iftar === true,
    cuisine_guess: r.cuisines?.name === "International" && typeof out.cuisine_guess === "string" ? out.cuisine_guess.slice(0, 40) : null,
    model: "gpt-4o-mini",
    raw: out,
  };
}

Deno.serve(async (req) => {
  if (req.method !== "POST") return new Response("POST only", { status: 405 });
  try {
    const token = req.headers.get("x-lunchbox-token");
    const allowed = token
      ? (await rest<boolean>("rpc/check_lunchbox_admin_token", { method: "POST", body: JSON.stringify({ p_token: token }) })) === true
      : false;
    if (!allowed) return new Response("Forbidden", { status: 403 });
    const apiKey = env("OPENAI_API_KEY");
    if (!apiKey) return new Response("No AI key", { status: 500 });

    const body = (await req.json().catch(() => ({}))) as { limit?: number; part?: number; parts?: number };
    const ids = await rest<string[]>("rpc/recipes_to_enrich", {
      method: "POST",
      body: JSON.stringify({ p_limit: body.limit ?? 20, p_part: body.part ?? 0, p_parts: body.parts ?? 1 }),
    });
    if (!ids.length) return Response.json({ done: 0, remaining: false });

    const recipes = await rest<Recipe[]>(
      `recipes?id=in.(${ids.join(",")})&select=id,name,short_description,storage_instructions,meal_types(name),cuisines(name),recipe_ingredients(quantity,unit,ingredients(name)),recipe_steps(step_number,instruction)`
    );
    const results: unknown[] = [];
    const errors: string[] = [];
    // A few at a time, to stay friendly with the AI rate limit.
    for (let i = 0; i < recipes.length; i += 5) {
      const batch = await Promise.allSettled(recipes.slice(i, i + 5).map((r) => enrich(apiKey, r)));
      for (const b of batch) b.status === "fulfilled" ? results.push(b.value) : errors.push(String(b.reason).slice(0, 200));
    }
    if (results.length) {
      await rest("recipe_enrichment?on_conflict=recipe_id", {
        method: "POST",
        headers: { Prefer: "resolution=merge-duplicates,return=minimal" },
        body: JSON.stringify(results),
      });
    }
    return Response.json({ done: results.length, errors: errors.slice(0, 3), remaining: true });
  } catch (e) {
    return Response.json({ error: String(e).slice(0, 300) }, { status: 500 });
  }
});
