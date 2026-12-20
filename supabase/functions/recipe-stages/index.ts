import "jsr:@supabase/functions-js/edge-runtime.d.ts";
// recipe-stages: splits each library recipe into the parts a family can do at different
// times (a dough in the morning, the cooking after taraweeh) and how long each part can
// safely wait, into recipe_stages. Rows stay unapproved until a sample is checked; the
// Today plan only uses approved rows.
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
  prep_time_minutes: number | null;
  cook_time_minutes: number | null;
  meal_types: { name: string } | null;
  recipe_ingredients: { quantity: number | null; unit: string | null; ingredients: { name: string } | null }[];
  recipe_steps: { step_number: number; instruction: string }[];
}

const RAW_MEAT = /\b(chicken|beef|lamb|mutton|veal|turkey|duck|meat|kefta|kofta|mince|minced|liver|merguez|sausage)\b/i;
const SEAFOOD = /\b(fish|salmon|tuna|cod|sardine|shrimp|prawn|mussel|clam|squid|calamari|crab|lobster|anchov|mackerel|tilapia|seafood)/i;

const SYSTEM = [
  "You plan home cooking for busy families in a halal recipe app. Split the recipe into the real parts of its method, in order, so a parent can do some parts earlier (in the morning before work, or the evening before) and finish just before eating.",
  "Answer ONLY with JSON: {\"stages\": [ ... ]} with 1 to 4 stages. Each stage is work the cook actually does. Waiting (rising, resting, chilling, marinating, soaking time) is never a stage of its own: put it in rest_hours of the part before it.",
  '"en": short imperative label in English, at most 6 words, naming the real step (e.g. "Make the dough", "Marinate the chicken", "Shape and cook the msemen", "Simmer the soup"). Never generic words like "Prep" or "Step 1".',
  '"fr": the same label in correct, natural French cooking language (e.g. "Faire revenir" for sauté, "Faire mijoter" for simmer).',
  '"ar": the same label in correct Modern Standard Arabic cooking language, with no English or Latin letters, using the usual Arabic names of foods (e.g. vermicelli = الشعيرية, chickpeas = الحمص, lentils = العدس, dough = العجين).',
  '"minutes": hands-on and cooking minutes for this part (whole number), not waiting time.',
  '"rest_hours": the least waiting needed after this part before the next one can start (e.g. dough rising 1, overnight oats 8, marinade 0.5), 0 if none.',
  '"ahead_hours": the longest this part can be done before eating while staying safe and good, kept covered in the fridge; 0 if it must be done just before eating. Typical: bread or msemen dough 12; pastry or bourek filling 24; raw meat or chicken marinade 12 (never more than 24); soaking dried beans or chickpeas 12; soaking rice 2; chopped vegetables 12; a soup, stew or tagine base that reheats well 24; frying, grilling, assembling, dressing a salad, cooking eggs, cooking rice or pasta, cooking fish 0.',
  "Only split when the method really has separate parts that can be done at different times. Simple or quick dishes (salads, eggs, drinks, quick stir-fries, anything under 25 minutes) get one stage with ahead_hours 0.",
  "The minutes of all stages together should match the recipe's hands-on and cooking time.",
].join("\n");

function clampInt(v: unknown, lo: number, hi: number): number | null {
  const n = typeof v === "number" ? v : Number(v);
  if (v === null || v === undefined || !Number.isFinite(n)) return null;
  return Math.max(lo, Math.min(hi, Math.round(n)));
}

const clean = (v: unknown, max = 60) => (typeof v === "string" ? v.replace(/\s+/g, " ").trim().slice(0, max) : "");

async function split(apiKey: string, r: Recipe) {
  const ingredients = r.recipe_ingredients.map((i) => [i.quantity, i.unit, i.ingredients?.name].filter(Boolean).join(" ")).filter(Boolean);
  const steps = [...r.recipe_steps].sort((a, b) => a.step_number - b.step_number).map((s) => `${s.step_number}. ${s.instruction}`);
  const totalTime = (r.prep_time_minutes ?? 0) + (r.cook_time_minutes ?? 0);
  const user = [
    `Recipe: ${r.name}`,
    `Meal: ${r.meal_types?.name ?? "unknown"}`,
    `Total time: ${totalTime} minutes (prep ${r.prep_time_minutes ?? 0}, cook ${r.cook_time_minutes ?? 0})`,
    `Ingredients: ${ingredients.join("; ")}`,
    `Steps:\n${steps.join("\n").slice(0, 3000)}`,
  ].join("\n");
  const res = await fetchOpenAI(apiKey, {
    model: "gpt-4o",
    temperature: 0,
    max_tokens: 600,
    response_format: { type: "json_object" },
    messages: [{ role: "system", content: SYSTEM }, { role: "user", content: user }],
  });
  if (!res.ok) throw new Error(`OpenAI ${res.status}: ${(await res.text()).slice(0, 200)}`);
  const json = (await res.json()) as { choices?: { message?: { content?: string } }[] };
  const out = JSON.parse(json.choices?.[0]?.message?.content ?? "{}") as { stages?: Record<string, unknown>[] };
  const text = `${r.name} ${ingredients.join(" ")}`;
  // Safety caps on top of the model's answer: raw meat and seafood never wait long.
  const cap = SEAFOOD.test(text) ? 12 : RAW_MEAT.test(text) ? 24 : 24;
  let stages = (out.stages ?? []).slice(0, 4).map((s) => ({
    en: clean(s.en),
    fr: clean(s.fr),
    ar: clean(s.ar),
    minutes: clampInt(s.minutes, 1, 600) ?? 0,
    aheadHours: Math.min(cap, clampInt(s.ahead_hours, 0, 48) ?? 0),
    restHours: Math.min(24, Math.max(0, Math.round((Number(s.rest_hours) || 0) * 2) / 2)),
  })).filter((s) => s.en && s.minutes > 0);
  if (!stages.length) throw new Error(`No stages for ${r.id}`);
  // Arabic must be Arabic: drop a label with Latin letters rather than show mixed text.
  if (stages.some((s) => !s.fr || !s.ar || /[A-Za-z]/.test(s.ar))) throw new Error(`Translation missing for ${r.id}`);
  // The last part is always done just before eating, and a part can never be done
  // earlier than the part before it.
  stages[stages.length - 1].aheadHours = 0;
  stages[stages.length - 1].restHours = 0;
  for (let i = 1; i < stages.length; i++) stages[i].aheadHours = Math.min(stages[i].aheadHours, stages[i - 1].aheadHours);
  // Never more minutes than the recipe card says (waiting time is not counted here).
  const sum = stages.reduce((n, s) => n + s.minutes, 0);
  if (totalTime > 0 && sum > totalTime + 5) {
    stages = stages.map((s) => ({ ...s, minutes: Math.max(1, Math.round((s.minutes * totalTime) / sum)) }));
  }
  return { recipe_id: r.id, stages, model: "gpt-4o", raw: out };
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

    const body = (await req.json().catch(() => ({}))) as { limit?: number; part?: number; parts?: number; ids?: string[] };
    const ids = body.ids?.length
      ? body.ids.slice(0, 20)
      : await rest<string[]>("rpc/recipes_to_stage", {
          method: "POST",
          body: JSON.stringify({ p_limit: body.limit ?? 20, p_part: body.part ?? 0, p_parts: body.parts ?? 1 }),
        });
    if (!ids.length) return Response.json({ done: 0, remaining: false });

    const recipes = await rest<Recipe[]>(
      `recipes?id=in.(${ids.join(",")})&select=id,name,prep_time_minutes,cook_time_minutes,meal_types(name),recipe_ingredients(quantity,unit,ingredients(name)),recipe_steps(step_number,instruction)`
    );
    const results: unknown[] = [];
    const errors: string[] = [];
    for (let i = 0; i < recipes.length; i += 5) {
      const batch = await Promise.allSettled(recipes.slice(i, i + 5).map((r) => split(apiKey, r)));
      for (const b of batch) b.status === "fulfilled" ? results.push(b.value) : errors.push(String(b.reason).slice(0, 200));
    }
    if (results.length) {
      await rest("recipe_stages?on_conflict=recipe_id", {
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
