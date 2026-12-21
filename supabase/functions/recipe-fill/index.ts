import "jsr:@supabase/functions-js/edge-runtime.d.ts";
// recipe-fill: writes real, traditional halal dishes so every cuisine has PER_MEAL recipes per meal.
// Self-contained (this exact file is what is deployed). Each dish is checked twice (rules here,
// then a stronger model for authenticity, meal and duplicates); nutrition is computed from the
// ingredient weights, and a recipe stays hidden until its photo exists.
const HARAM: { re: RegExp; why: string; ingredientsOnly?: boolean }[] = [
  { re: /\b(pork|pig|pigs|swine|lard|lardons|pancetta|prosciutto|pepperoni|guanciale|gammon|crackling|mortadella|speck|chicharr[oó]n(es)?)\b/i, why: 'pork' },
  { re: /\b(?<!beef |chicken |turkey |halal )(bacon|hams?|jam[oó]n)\b/i, why: 'pork unless made from halal turkey or beef', ingredientsOnly: true },
  { re: /\b(?<!beef |chicken |turkey |lamb |merguez |halal )(chorizo|salami|sausages?|hot dogs?|frankfurters?|bratwurst|kielbasa)\b/i, why: 'possibly pork unless labelled beef, chicken or halal', ingredientsOnly: true },
  { re: /\b(wine|(?<!root |ginger )beer|(?<!ginger )ale|lager|stout|rum|sake|soju|makgeolli|baijiu|mirin|brandy|cognac|vodka|whisk(e)?y|liqueur|liquor|sherry|port|marsala|kirsch|champagne|prosecco|cava|cider(?! vinegar)|shaoxing|rice wine|cooking wine|bourbon|gin|tequila|mezcal|amaretto|kahlua|ouzo|raki|arak|absinthe|mead)\b/i, why: 'alcohol' },
  { re: /\b(?<!halal |beef |fish |agar )(gelatin|gelatine)\b/i, why: 'not halal unless it is halal or fish gelatin' },
  { re: /\bvanilla extract\b/i, why: 'contains alcohol; use vanilla powder' },
  { re: /\bblood\b/i, why: 'blood' },
];
function haramReason(ingredients: string[], steps: string[]): string | null {
  for (const h of HARAM) {
    for (const text of h.ingredientsOnly ? ingredients : [...ingredients, ...steps]) {
      const m = text.match(h.re);
      if (m) return `"${m[0]}" (${h.why})`;
    }
  }
  return null;
}
async function fetchOpenAI(apiKey: string, body: unknown): Promise<Response> {
  for (let attempt = 0; ; attempt++) {
    const res = await fetch("https://api.openai.com/v1/chat/completions", { method: "POST", headers: { "Content-Type": "application/json", Authorization: `Bearer ${apiKey}` }, body: JSON.stringify(body) });
    if (res.status !== 429 || attempt >= 2) return res;
    const text = await res.clone().text();
    if (/insufficient_quota|billing/i.test(text)) return res;
    const retryAfter = Number(res.headers.get("retry-after"));
    await new Promise((r) => setTimeout(r, Number.isFinite(retryAfter) && retryAfter > 0 ? Math.min(retryAfter * 1000, 8000) : 1500 * (attempt + 1)));
  }
}
async function describeOpenAIFailure(res: Response): Promise<{ message: string }> {
  const text = await res.text().catch(() => "");
  console.error(`OpenAI ${res.status}: ${text.slice(0, 300)}`);
  if (res.status === 429 && /insufficient_quota|credit_balance|no credits|billing/i.test(text)) return { message: "The AI service has run out of credit." };
  if (res.status === 429) return { message: "The AI is busy right now." };
  return { message: `OpenAI error ${res.status}` };
}
const aiText = async (res: Response) => (((await res.json()) as { choices?: { message?: { content?: string } }[] }).choices?.[0]?.message?.content ?? "").trim();
const env = (n: string) => { const v = Deno.env.get(n); return v && v.trim() ? v.trim() : undefined; };
async function getUser(req: Request): Promise<{ id: string } | null> {
  const auth = req.headers.get("Authorization");
  const url = env("SUPABASE_URL"), anon = env("SUPABASE_ANON_KEY");
  if (!auth || !url || !anon) return null;
  const res = await fetch(`${url}/auth/v1/user`, { headers: { Authorization: auth, apikey: anon } });
  return res.ok ? ((await res.json()) as { id: string }) : null;
}
async function rest<T>(path: string, init: RequestInit = {}): Promise<T> {
  const url = env("SUPABASE_URL")!, key = env("SUPABASE_SERVICE_ROLE_KEY")!;
  const res = await fetch(`${url}/rest/v1/${path}`, { ...init, headers: { apikey: key, Authorization: `Bearer ${key}`, "Content-Type": "application/json", ...(init.headers ?? {}) } });
  if (!res.ok) throw new Error(`Database ${res.status}: ${(await res.text()).slice(0, 300)}`);
  const text = await res.text();
  return (text ? JSON.parse(text) : null) as T;
}
async function isAdminUser(userId: string): Promise<boolean> {
  return (await rest<unknown[]>(`app_admins?user_id=eq.${encodeURIComponent(userId)}&select=user_id`)).length > 0;
}

// ── photos ──
const IMAGE_BUCKET = "recipe-images";
function buildImagePrompt(r: { name: string; cuisine?: string | null; details?: string | null }): string {
  return [
    `Professional overhead-angle food photograph of ${r.name}${r.cuisine ? `, a ${r.cuisine} dish` : ""}, freshly made at home.`,
    r.details ? `The dish: ${r.details}` : "",
    "Served in a handmade ceramic dish on a warm walnut wooden table with a soft linen napkin;",
    "warm natural window light, soft shadows, shallow depth of field, rich appetising colours, realistic textures,",
    "earthy warm palette of walnut brown, soft linen beige, sage green and muted gold.",
    "Halal food only: no pork, no wine or alcohol in the scene.",
    "No text, no logos, no watermark, no people, no hands.",
  ].filter(Boolean).join(" ");
}
function imageSlug(s: string) { return s.toLowerCase().normalize("NFKD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 60); }
/** Image models to try, newest first: OpenAI retires model names, so the first one it accepts is used. */
const IMAGE_MODELS = ["gpt-image-2.6-flare", "gpt-image-2.5-flare", "gpt-image-2.6-sunburst", "gpt-image-2.5-sunburst", "gpt-image-1.5", "gpt-image-1"];
let workingImageModel: string | null = null;
async function generateFoodImage(apiKey: string, prompt: string): Promise<ArrayBuffer> {
  const chosen = env("IMAGE_MODEL");
  const models = chosen ? [chosen] : workingImageModel ? [workingImageModel] : IMAGE_MODELS;
  let lastError = "";
  for (const model of models) {
    // Full settings first; if a setting isn't accepted, the plainest request.
    for (const body of [
      { model, prompt, size: "1536x1024", quality: env("IMAGE_QUALITY") ?? "low", n: 1, output_format: "webp", output_compression: 60 },
      { model, prompt, size: "1536x1024", n: 1 },
    ]) {
      const res = await fetch("https://api.openai.com/v1/images/generations", {
        method: "POST", headers: { "Content-Type": "application/json", Authorization: `Bearer ${apiKey}` }, body: JSON.stringify(body),
      });
      if (res.ok) {
        const data = ((await res.json()) as { data?: { b64_json?: string; url?: string }[] }).data?.[0];
        let bytes: ArrayBuffer | null = null;
        if (data?.b64_json) bytes = Uint8Array.from(atob(data.b64_json), (c) => c.charCodeAt(0)).buffer as ArrayBuffer;
        else if (data?.url) bytes = await (await fetch(data.url)).arrayBuffer();
        if (!bytes) throw new Error("No image.");
        if (workingImageModel !== model) console.log(`Recipe photos use ${model}`);
        workingImageModel = model;
        return bytes;
      }
      const text = (await res.text()).slice(0, 300);
      lastError = `${model} ${res.status}: ${text}`;
      // Out of credit, unverified or rate limited: trying other models won't help.
      if (res.status === 401 || res.status === 403 || res.status === 429) {
        const e = new Error(`OpenAI images ${lastError}`) as Error & { status?: number };
        e.status = res.status;
        throw e;
      }
      if (/does not exist|model_not_found|not supported|invalid model/i.test(text) && /model/i.test(text)) break; // next model
    }
  }
  const e = new Error(`OpenAI images ${lastError}`) as Error & { status?: number };
  e.status = 400;
  throw e;
}
function toBase64(bytes: ArrayBuffer): string { const arr = new Uint8Array(bytes); let s = ""; for (let i = 0; i < arr.length; i += 0x8000) s += String.fromCharCode(...arr.subarray(i, i + 0x8000)); return btoa(s); }
async function photoMatchesDish(apiKey: string, bytes: ArrayBuffer, dishName: string): Promise<{ ok: boolean; reason: string }> {
  const res = await fetch("https://api.openai.com/v1/chat/completions", {
    method: "POST", headers: { "Content-Type": "application/json", Authorization: `Bearer ${apiKey}` },
    body: JSON.stringify({ model: "gpt-4o-mini", max_tokens: 40, messages: [{ role: "user", content: [
      { type: "text", text: `This photo was generated for a recipe called "${dishName}". Does the photo plausibly show this dish? Reply with exactly one line: YES or NO, followed by a very short reason (max 10 words).` },
      { type: "image_url", image_url: { url: `data:image/webp;base64,${toBase64(bytes)}` } } ] }] }),
  });
  if (!res.ok) throw new Error(`Vision check failed ${res.status}`);
  const text = await aiText(res);
  return { ok: /^yes\b/i.test(text), reason: text.slice(0, 120) };
}
async function verifiedImage(apiKey: string, dish: { name: string; cuisine?: string | null; details?: string | null }): Promise<ArrayBuffer> {
  let last = "";
  for (let attempt = 1; attempt <= 3; attempt++) {
    const bytes = await generateFoodImage(apiKey, buildImagePrompt(dish) + (attempt > 1 && last ? ` IMPORTANT: the previous attempt was wrong (${last}). Show exactly the dish described above and nothing else.` : ""));
    try { const c = await photoMatchesDish(apiKey, bytes, dish.name); if (c.ok) return bytes; last = c.reason; }
    catch { return bytes; }
  }
  throw new Error(`No correct photo for "${dish.name}" (${last}).`);
}
async function photographRecipes(ids: string[], budgetMs: number): Promise<void> {
  const apiKey = env("OPENAI_API_KEY"), url = env("SUPABASE_URL"), key = env("SUPABASE_SERVICE_ROLE_KEY");
  const unique = Array.from(new Set(ids)).filter((id) => /^[0-9a-f-]{36}$/i.test(id));
  if (!apiKey || !url || !key || !unique.length) return;
  const headers = { apikey: key, Authorization: `Bearer ${key}`, "Content-Type": "application/json" };
  const res = await fetch(`${url}/rest/v1/recipes?select=id,name,short_description,image_prompt,cuisine:cuisines(name)&image_path=is.null&id=in.(${unique.join(",")})`, { headers });
  if (!res.ok) return;
  const rows = (await res.json()) as { id: string; name: string; short_description: string | null; image_prompt: string | null; cuisine: { name: string } | null }[];
  const stopAt = Date.now() + budgetMs;
  for (const r of rows) {
    if (Date.now() > stopAt) break;
    try {
      const bytes = await verifiedImage(apiKey, { name: r.name, cuisine: r.cuisine?.name, details: r.image_prompt ?? r.short_description });
      const path = `${imageSlug(r.name)}-${r.id.slice(0, 8)}-${Date.now().toString(36)}.webp`;
      const up = await fetch(`${url}/storage/v1/object/${IMAGE_BUCKET}/${path}`, { method: "POST", headers: { apikey: key, Authorization: `Bearer ${key}`, "Content-Type": "image/webp", "x-upsert": "true", "Cache-Control": "31536000" }, body: bytes });
      if (!up.ok) throw new Error(`Upload failed ${up.status}`);
      await fetch(`${url}/rest/v1/recipes?id=eq.${r.id}&image_path=is.null`, { method: "PATCH", headers: { ...headers, Prefer: "return=minimal" }, body: JSON.stringify({ image_path: `${url}/storage/v1/object/public/${IMAGE_BUCKET}/${path}` }) });
    } catch (err) {
      const e = err as Error & { status?: number };
      console.error(`Recipe photo for ${r.name}: ${e.message}`);
      if (e.status === 429 || e.status === 401 || e.status === 403 || e.status === 400) break;
    }
  }
}

// ── translations ──
const LANG_NAME = { fr: "French", ar: "Arabic (Modern Standard, simple everyday words)" } as const;
const ARABIC = /[؀-ۿ]/;
const LATIN = /[A-Za-z\u00C0-\u024F]/;
/** Any letter outside the Latin alphabets (Arabic, Chinese, Cyrillic…), for checking French names. */
const NON_LATIN = /[^\u0000-\u024F\u1E00-\u1EFF\u2000-\u206F\u20AC]/;
interface TranslatableMeal { id: string; name: string; description: string; ingredients: { name: string }[]; recipe: string[] }
async function askName(apiKey: string, instruction: string, name: string): Promise<string> {
  const res = await fetchOpenAI(apiKey, { model: "gpt-4o-mini", temperature: 0, max_tokens: 60, messages: [{ role: "system", content: instruction }, { role: "user", content: name }] });
  return res.ok ? (await aiText(res)).replace(/^["'«]|["'»]$/g, "").trim() : "";
}
const FR_NAME_RULE = "Give the name a French cookbook would use for this dish. Translate every English word (cake, cookies, pudding, bars, with, and, cream, chicken…) into French, e.g. 'Lemon bars' → 'Carrés au citron', 'Chicken bourek' → 'Bourek au poulet'. Keep a dish's own foreign name as it is (Simit, Kunafa, Shemai), and translate the words in brackets. Answer with the name only.";
async function frenchName(apiKey: string, english: string): Promise<string> {
  const text = await askName(apiKey, FR_NAME_RULE, english);
  return text && !NON_LATIN.test(text) ? text : english;
}
/** Re-asks the French name of new recipes whose French name is still the English one. */
async function fixFrenchNames(limit: number): Promise<{ fixed: string[]; kept: string[] }> {
  const apiKey = env("OPENAI_API_KEY")!;
  const rows = await rest<{ recipe_id: string; name: string; recipe: { name: string; source: string } }[]>(`recipe_translations?select=recipe_id,name,recipe:recipes!inner(name,source)&lang=eq.fr&recipe.source=eq.ai-wish&limit=2000`);
  const todo = rows.filter((r) => r.name === r.recipe.name).slice(0, limit);
  const fixed: string[] = [], kept: string[] = [];
  for (const r of todo) {
    const fr = await frenchName(apiKey, r.recipe.name);
    if (fr === r.recipe.name) { kept.push(fr); continue; }
    await rest(`recipe_translations?recipe_id=eq.${r.recipe_id}&lang=eq.fr`, { method: "PATCH", headers: { Prefer: "return=minimal" }, body: JSON.stringify({ name: fr }) });
    fixed.push(`${r.recipe.name} → ${fr}`);
  }
  return { fixed, kept };
}
async function translateMeal(apiKey: string, m: TranslatableMeal, lang: "fr" | "ar"): Promise<boolean> {
  const url = env("SUPABASE_URL")!, key = env("SUPABASE_SERVICE_ROLE_KEY")!;
  const headers = { apikey: key, Authorization: `Bearer ${key}`, "Content-Type": "application/json" };
  const source = { name: m.name, description: m.description, steps: m.recipe, ingredients: m.ingredients.map((i) => i.name) };
  const res = await fetchOpenAI(apiKey, { model: "gpt-4o-mini", temperature: 0.2, max_tokens: 2500, response_format: { type: "json_object" }, messages: [
    { role: "system", content: `You translate halal family recipes from English into ${LANG_NAME[lang]} for a cooking app. Keep dish names that are known by their own name (tajine, biryani, shawarma…) in their usual form for that language, but always translate the descriptive words around them, including the words in brackets, and always write Arabic in Arabic script (never leave an English name). Keep every number, temperature and quantity exactly. Keep the same number of steps and ingredients, in the same order. Return JSON {"name": string, "description": string, "steps": string[], "ingredients": string[]}.` },
    { role: "user", content: JSON.stringify(source) } ] });
  if (!res.ok) return false;
  const t = JSON.parse((await aiText(res)) || "{}") as { name?: string; description?: string; steps?: string[]; ingredients?: string[] };
  const okList = (a: unknown, n: number) => Array.isArray(a) && a.length === n && a.every((s) => typeof s === "string" && s.trim());
  if (typeof t.name !== "string" || !t.name.trim()) return false;
  let name = t.name.trim();
  if (lang === "ar" && LATIN.test(name)) {
    // Ask for the whole name in Arabic script (transliterated dish name + translated description).
    const text = await askName(apiKey, "Write this dish name in Arabic script only: transliterate the dish's own name into Arabic letters and translate the words in brackets, keeping the brackets. Answer with the name only.", m.name);
    if (!ARABIC.test(text) || LATIN.test(text)) return false;
    name = text;
  }
  if (lang === "fr" && (NON_LATIN.test(name) || name === m.name)) {
    // French name left in English or mixed with Arabic: ask again for the name alone.
    name = await frenchName(apiKey, m.name);
  }
  const steps = okList(t.steps, source.steps.length) ? t.steps! : [];
  const saved = await fetch(`${url}/rest/v1/rpc/save_recipe_translations`, { method: "POST", headers, body: JSON.stringify({ rows: [{ recipe_id: m.id, lang, name, short_description: t.description?.trim() || null, steps }] }) });
  if (!saved.ok) return false;
  if (okList(t.ingredients, source.ingredients.length)) {
    const rows = source.ingredients.map((en, j) => ({ name_en: en.trim().toLowerCase(), lang, name: t.ingredients![j] })).filter((f) => f.name_en.length <= 120 && f.name.length <= 120);
    const known = await fetch(`${url}/rest/v1/food_translations?select=name_en&lang=eq.${lang}&name_en=in.(${encodeURIComponent(rows.map((f) => `"${f.name_en.replace(/"/g, "")}"`).join(","))})`, { headers }).then((r) => (r.ok ? (r.json() as Promise<{ name_en: string }[]>) : [])).catch(() => [] as { name_en: string }[]);
    const have = new Set(known.map((k) => k.name_en));
    const fresh = Array.from(new Map(rows.filter((f) => !have.has(f.name_en)).map((f) => [f.name_en, f])).values());
    if (fresh.length) await fetch(`${url}/rest/v1/rpc/save_food_translations`, { method: "POST", headers, body: JSON.stringify({ rows: fresh }) });
  }
  return true;
}

// ── nutrition from ingredient weights (per 100 g: protein, carbs, kcal; raw, cooked) ──
type Per100 = [number, number, number];
const COOKED = /\b(cooked|canned|tinned|drained|boiled)\b/;
const FOODS: [RegExp, Per100, Per100?][] = [
  [/\b(chicken|turkey) (breasts?|fillets?|tenders?)\b/, [23, 0, 120], [31, 0, 165]],
  [/\b(chickens?|poussins?|turkey|ducks?|quails?)\b(?! (stock|broth))/, [19, 0, 170], [27, 0, 215]],
  [/\b(minced|ground) (beef|lamb|meat|veal)\b|\bmince\b|\bkeema\b/, [17, 0, 254], [25, 0, 270]],
  [/\b(beef|veal|steak|brisket|camel)\b(?! (stock|broth))/, [20, 0, 200], [27, 0, 260]],
  [/\b(lamb|mutton|goat)\b(?! (stock|broth))/, [17, 0, 280], [25, 0, 290]],
  [/\bliver\b/, [20, 4, 135]],
  [/\b(sausages?|merguez|sujuk|sucuk|pastirma|basturma)\b/, [15, 3, 300]],
  [/\b(stock|broth|bouillon)\b/, [0.5, 1, 8]],
  [/\b(salmon|mackerel|sardines?|trout|herring)\b/, [20, 0, 200]],
  [/\btuna\b/, [25, 0, 120]],
  [/\b(fish|cod|haddock|hake|tilapia|sea ?bass|bream|snapper|grouper|halibut|kingfish|swordfish|carp|catfish|sole)\b/, [19, 0, 95]],
  [/\b(prawns?|shrimps?|crabs?|lobsters?|squid|calamari|octopus|mussels?|clams?|scallops?)\b/, [18, 1, 90]],
  [/\beggs?\b/, [13, 1, 143]],
  [/\b(red|yellow|split) lentils?\b|\bmasoor\b|\btoor dal\b|\bmoong dal\b|\bdal\b/, [24, 60, 358], [9, 20, 116]],
  [/\blentils?\b/, [25, 60, 352], [9, 20, 116]],
  [/\bchickpeas?\b|\bgarbanzo/, [19, 61, 364], [7, 23, 139]],
  [/\b(fava|broad) beans?\b|\bfoul\b|\bful\b/, [26, 58, 341], [7.6, 20, 110]],
  [/\bmung beans?\b/, [24, 63, 347], [7, 19, 105]],
  [/\b(black[- ]eyed|pigeon|cow|crowder|field) peas?\b|\bcowpeas?\b|\bgandules\b|\btoor\b/, [22, 62, 336], [7.7, 21, 116]],
  [/\b(split|dried|yellow split|green split) peas?\b|\bfava split peas\b/, [24, 60, 341], [8, 21, 118]],
  [/\bpeas?\b(?! protein)/, [5, 14, 81], [5, 14, 81]],
  [/\bbeans?\b|\bcowpeas?\b|\blegumes?\b/, [21, 62, 341], [7.5, 23, 130]],
  [/\bquinoa\b/, [14, 64, 368], [4.4, 21, 120]],
  [/\b(basmati|jasmine|brown|white|wild|sticky|glutinous)? ?rice\b(?! (paper|noodles?|vermicelli|flour))/, [7, 79, 360], [2.7, 28, 130]],
  [/\brice (noodles?|vermicelli|paper)\b|\bglass noodles\b/, [6, 80, 364], [1.8, 25, 109]],
  [/\b(rice|corn|maize|chickpea|gram|besan|buckwheat|millet|teff|sorghum|cassava|tapioca|potato) (flour|meal|starch)\b|\bcornmeal\b|\bpolenta\b|\bmasa\b/, [7, 76, 360]],
  [/\b(flour|baking mix|flour blend|all-purpose|starch)\b/, [8, 77, 360]],
  [/\b(bulgh?ur|burghul|freekeh|semolina|couscous)\b/, [12, 75, 360], [3.8, 22, 112]],
  [/\b(pasta|spaghetti|macaroni|penne|noodles?|vermicelli|orzo|fusilli|linguine|tagliatelle|lasagne|lasagna)\b/, [13, 75, 371], [5.8, 31, 158]],
  [/\b(bread|pitta?|naan|baguettes?|flatbreads?|tortillas?|roti|chapati|msemen|khobz|lavash|buns?|rolls?)\b/, [9, 50, 270]],
  [/\b(phyllo|filo|yufka|puff pastry|pastry|warka|brik)\b/, [7, 45, 330]],
  [/\boats?\b|\boatmeal\b/, [13, 67, 389], [2.5, 12, 71]],
  [/\bbuckwheat\b|\bkasha\b/, [13, 72, 343], [3.4, 20, 92]],
  [/\bmillet\b|\bsorghum\b|\bteff\b|\bfonio\b|\bamaranth\b/, [11, 73, 370], [3.5, 23, 119]],
  [/\bcorn tortillas?\b/, [5.7, 45, 218]],
  [/\bcorn\b|\bmaize\b|\bsweetcorn\b/, [3.3, 19, 86]],
  [/\bsweet potato(es)?\b|\byams?\b/, [1.6, 20, 86]],
  [/\bpotato(es)?\b/, [2, 17, 77]],
  [/\bplantains?\b/, [1.3, 32, 122]],
  [/\b(cassava|yuca|manioc)\b/, [1.4, 38, 160]],
  [/\bpumpkin seeds?\b|\bpepitas\b/, [30, 11, 559]],
  [/\bhemp (seeds?|hearts?)\b/, [32, 9, 553]],
  [/\bsunflower seeds?\b/, [21, 20, 584]],
  [/\bchia\b/, [17, 42, 486]],
  [/\bflax ?seeds?\b|\blinseeds?\b/, [18, 29, 534]],
  [/\bnutritional yeast\b/, [50, 36, 325]],
  [/\bcoconut (milk|cream)\b/, [2.3, 6, 230]],
  [/\b(desiccated|shredded|grated) coconut\b|\bcoconut flakes\b/, [6.9, 24, 660]],
  [/\bcoconut\b(?! (milk|cream|oil|yogh?urt|aminos|water|sugar))/, [3.3, 15, 354]],
  [/\bpeanut butter\b/, [25, 20, 590]],
  [/\b(tahini|tahina|sesame)\b/, [17, 21, 595]],
  [/\b(almonds?|walnuts?|pistachios?|cashews?|hazelnuts?|pecans?|pine nuts?|peanuts?|nuts)\b/, [20, 20, 600]],
  [/\b(yogh?urt|laban|kefir|buttermilk|ayran)\b/, [3.5, 4.7, 61]],
  [/\b(labneh|cream cheese)\b/, [6, 4, 190]],
  [/\b(feta|halloumi|akkawi|nabulsi|white cheese)\b/, [17, 2, 290]],
  [/\bpaneer\b/, [18, 4, 300]],
  [/\b(mozzarella|cheddar|parmesan|kashkaval|gouda|cheese)\b/, [24, 2, 380]],
  [/\b(cream|qishta|ashta)\b/, [2.5, 3.5, 300]],
  [/\bmilk\b/, [3.4, 5, 61]],
  [/\b(butter|ghee|samneh)\b/, [0.5, 0, 740]],
  [/\bhoney\b/, [0.3, 82, 304]],
  [/\b(raisins?|sultanas?|dried (apricots?|figs?|fruit))\b/, [3, 70, 290]],
  [/\bolives?\b(?! oil)/, [1, 6, 115]],
  [/\bavocados?\b/, [2, 9, 160]],
  [/\b(oil|ghee)\b/, [0, 0, 884]],
  [/\b(sugar|jaggery|dates? syrup|maple syrup|agave)\b/, [0, 95, 380]],
  [/\bdates?\b/, [2.5, 75, 282]],
  [/\bbananas?\b/, [1.1, 23, 89]],
  [/\bspinach\b|\bkale\b|\bchard\b|\bsilverbeet\b|\bgreens\b|\bmolokhia\b|\bmulukhiyah\b/, [2.9, 4, 25]],
  [/\b(apple|pear|mango|orange|berr(y|ies)|grapes?|melon|pineapple|papaya|peach|apricot|plum|fig|pomegranate|kiwi|fruit)s?\b/, [0.8, 14, 60]],
  [/\bwater\b|\bsalt\b|(?<!bell |green |red |yellow |sweet )\bpepper\b(?!s)|\b(cumin|coriander|turmeric|paprika|cinnamon|cardamom|clove|nutmeg|ginger|garlic powder|chil+i|cayenne|saffron|sumac|thyme|oregano|basil|parsley|cilantro|mint|dill|bay|herbs?|spices?|baking (soda|powder)|yeast|lemon juice|lime juice|vanilla)\b/, [0, 0, 0]],
];
const VEG: Per100 = [1.5, 7, 35];
function foodValues(name: string): Per100 {
  const n = name.toLowerCase();
  for (const [re, raw, cooked] of FOODS) if (re.test(n)) return cooked && COOKED.test(n) ? cooked : raw;
  return VEG;
}
function computeNutrition(ingredients: { name: string; grams: number }[], servings: number) {
  let p = 0, c = 0, k = 0;
  for (const i of ingredients) {
    let g = Number.isFinite(i.grams) && i.grams > 0 ? Math.min(i.grams, 3000) : 0;
    // Deep-frying oil mostly stays in the pan: count at most 15 g eaten per serving.
    if (/\boil\b/i.test(i.name)) g = Math.min(g, 15 * Math.max(1, servings));
    const [pp, cc, kk] = foodValues(i.name);
    p += (pp * g) / 100; c += (cc * g) / 100; k += (kk * g) / 100;
  }
  const s = Math.max(1, servings);
  return { protein: Math.round(p / s), carbs: Math.round(c / s), calories: Math.round(k / s) };
}

// ── traditional dishes by cuisine ──
const MODEL = "gpt-4o-mini";
const CHECK_MODEL = "gpt-4o";
const MEALS = ["breakfast", "lunch", "dinner", "snack"] as const;
const PER_MEAL = 3;
type Meal = (typeof MEALS)[number];
const corsHeaders = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Methods": "POST, OPTIONS", "Access-Control-Allow-Headers": "Content-Type, Authorization, X-Client-Info, Apikey, x-lunchbox-token" };
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { ...corsHeaders, "Content-Type": "application/json" } });
const mealKey = (n: string | undefined | null) => { const s = (n ?? "").toLowerCase(); return MEALS.find((m) => s.includes(m)) ?? null; };
/** The dish's own name, without the description in brackets, for spotting repeats. */
const baseName = (s: string) => s.toLowerCase().normalize("NFKD").replace(/\(.*?\)/g, "").replace(/[^a-z]/g, "");
interface CuisineSlot { cuisine: string; meal: Meal; have: number; names: string[]; all: string[] }
interface Written { weighed: boolean; name: string; description: string; type: string; cuisine: string; difficulty: string; prepTime: number; cookTime: number; servings: number; protein: number; carbs: number; calories: number; kidFriendly: boolean; ingredients: { name: string; quantity: string; unit: string; grams: number }[]; recipe: string[] }

async function cuisineGaps(): Promise<CuisineSlot[]> {
  const cuisines = await rest<{ id: string; name: string }[]>("cuisines?select=id,name&active=not.is.false&name=neq.International");
  const rows: { name: string; cuisine_id: string | null; meal_type: { name: string } | null }[] = [];
  for (let from = 0; ; from += 1000) {
    const page = await rest<typeof rows>("recipes?select=name,cuisine_id,meal_type:meal_types(name)&or=(is_active.eq.true,and(source.eq.ai-cuisine,image_path.is.null))&order=id", { headers: { Range: `${from}-${from + 999}` } });
    rows.push(...page);
    if (page.length < 1000) break;
  }
  const skipped = new Set((await rest<{ key: string }[]>("recipe_fill_skips?select=key&tries=gte.3&key=like.cuisine*")).map((s) => s.key));
  const gaps: CuisineSlot[] = [];
  for (const c of cuisines) {
    const mine = rows.filter((r) => r.cuisine_id === c.id);
    // One shared list per cuisine, so dishes written in the same run see each other.
    const all = mine.map((r) => r.name);
    for (const meal of MEALS) {
      const names = mine.filter((r) => mealKey(r.meal_type?.name) === meal).map((r) => r.name);
      if (names.length < PER_MEAL && !skipped.has(`cuisine|${c.name}|${meal}`)) gaps.push({ cuisine: c.name, meal, have: names.length, names, all });
    }
  }
  return gaps.sort((a, b) => a.have - b.have);
}

async function writeCuisineRecipe(slot: CuisineSlot, problem: string | null): Promise<Written> {
  const apiKey = env("OPENAI_API_KEY");
  if (!apiKey) throw new Error("AI is not set up.");
  const res = await fetchOpenAI(apiKey, { model: MODEL, temperature: 0.7, response_format: { type: "json_object" }, messages: [
    { role: "system", content: [
      "You write authentic, practical home recipes for Muslim families. Every rule below is a hard rule:",
      "- The dish must be a real, well-known dish that is genuinely traditional in the cuisine asked for (not a dish that mainly belongs to another country) and is commonly eaten at the meal asked for.",
      "- Strictly halal: no pork or pork products, no alcohol in any form (no wine, mirin, beer, vanilla extract; vanilla powder is fine), no blood.",
      "- Write 'halal' before meat, poultry, sausages, gelatin and stock (e.g. 'halal lamb shoulder', 'halal chicken stock').",
      "- Name every ingredient plainly so its allergens are obvious ('wheat flour', 'pine nuts', 'plain yogurt'); no ready-made mixes or sauces that hide them.",
      "- Give the weight in grams of every ingredient for the servings stated.",
      "- The name is the dish's real name written in Latin letters, followed by a short, accurate English description in brackets, e.g. 'Fahsa (Yemeni lamb stew)'. Never only in another alphabet.",
      "- Every quantity is a number ('2', '0.5'); for frying oil give the amount you pour in.",
      "- Steps are detailed enough for someone who has never made the dish: the pot or pan to use, the heat level (low, medium, high), the oven temperature in °C and °F and the rack, exact times, when each ingredient goes in with its amount, and how to tell it is done (golden, tender, bubbling, thickened).",
    ].join("\n") },
    { role: "user", content: `Write one real, traditional ${slot.cuisine} ${slot.meal} dish that families in that cuisine actually cook at home.` +
      (slot.all.length ? ` The library already has these ${slot.cuisine} dishes: ${slot.all.slice(0, 120).join("; ")}. Write a different dish.` : "") +
      (problem ? ` The last try was rejected because it ${problem}. Fix that.` : "") +
      ` Answer as JSON: {"name":"","description":"one sentence","difficulty":"Easy|Medium","prepTime":minutes,"cookTime":minutes,"servings":number of portions this makes (for small pieces like cookies or dumplings, the number of pieces or portions),"kidFriendly":true|false,"ingredients":[{"name":"","quantity":"","unit":"","grams":weight in grams of this quantity}],"recipe":["step","..."]}` },
  ] });
  if (!res.ok) throw new Error((await describeOpenAIFailure(res)).message);
  const o = JSON.parse((await aiText(res)) || "{}") as Record<string, unknown>;
  const num = (v: unknown, d = 0) => (Number.isFinite(Number(v)) ? Number(v) : d);
  const raw = (Array.isArray(o.ingredients) ? o.ingredients : []).map((x) => x as Record<string, unknown>);
  const servings = Math.max(1, Math.round(num(o.servings, 4)));
  const facts = computeNutrition(raw.map((x) => ({ name: String(x.name ?? ""), grams: num(x.grams) })), servings);
  const weighed = raw.filter((x) => num(x.grams) > 0).length;
  return {
    weighed: raw.length > 0 && weighed >= raw.length - 2,
    name: String(o.name ?? "").trim().slice(0, 120), description: String(o.description ?? "").trim().slice(0, 300),
    type: slot.meal[0].toUpperCase() + slot.meal.slice(1), cuisine: slot.cuisine, difficulty: String(o.difficulty ?? "Easy"),
    prepTime: Math.round(num(o.prepTime, 10)), cookTime: Math.round(num(o.cookTime, 20)), servings,
    protein: facts.protein, carbs: facts.carbs, calories: facts.calories, kidFriendly: o.kidFriendly === true,
    ingredients: raw.map((x) => {
      const q = Number(String(x.quantity ?? "").replace(",", "."));
      const numeric = String(x.quantity ?? "").trim() !== "" && Number.isFinite(q) && q > 0;
      const g = num(x.grams);
      return { name: String(x.name ?? "").trim().slice(0, 80), quantity: numeric ? String(x.quantity).trim().slice(0, 20) : g > 0 ? String(Math.round(g)) : "", unit: numeric ? String(x.unit ?? "").trim().replace(/^-$/, "").slice(0, 20) : g > 0 ? "g" : "", grams: g };
    }).filter((x) => x.name).slice(0, 25),
    recipe: (Array.isArray(o.recipe) ? o.recipe : []).map((s) => String(s).trim().slice(0, 600)).filter(Boolean).slice(0, 15),
  };
}

function cuisineProblem(w: Written, slot: CuisineSlot): string | null {
  if (w.name.length < 3 || w.ingredients.length < 4 || w.recipe.length < 3) return "was incomplete";
  if (!/^[A-Za-z]/.test(w.name)) return "had a name that does not start in Latin letters";
  if (!/\(.+\)\s*$/.test(w.name)) w.name = `${w.name} (${w.cuisine} ${w.type.toLowerCase()})`.slice(0, 120);
  if (slot.all.some((n) => baseName(n) === baseName(w.name))) return `repeated a dish the library already has (${w.name})`;
  const halal = haramReason(w.ingredients.map((i) => i.name), w.recipe);
  if (halal) return `was not halal (${halal})`;
  if (!w.weighed) return "did not give the weight in grams of every ingredient";
  if (w.ingredients.filter((i) => i.grams >= 20).length < 3) return "was too simple (fewer than 3 main ingredients); write a real dish";
  if (!(w.calories > 0)) return "had no nutrition numbers";
  return null;
}

/** Second opinion from a stronger model: real dish, right cuisine, right meal, honest name, not a repeat. */
async function checkDish(apiKey: string, w: Written, slot: CuisineSlot): Promise<string | null> {
  const res = await fetchOpenAI(apiKey, { model: CHECK_MODEL, temperature: 0, max_tokens: 200, response_format: { type: "json_object" }, messages: [
    { role: "system", content: "You are a strict food historian checking a family cooking app's recipe library for accuracy. Be strict: when unsure, answer false. Answer only with JSON." },
    { role: "user", content: [
      `Dish: ${w.name}`, `Description: ${w.description}`, `Ingredients: ${w.ingredients.map((i) => i.name).join(", ")}`,
      `Claimed cuisine: ${slot.cuisine}`, `Claimed meal: ${slot.meal}`,
      `Dishes already in the library for this cuisine: ${slot.all.slice(0, 120).join("; ") || "none"}`,
      "",
      `Answer JSON {"real_dish": boolean (a real, known dish, not invented), "from_cuisine": boolean (genuinely traditional in ${slot.cuisine} cooking, not mainly another country's dish), "meal_fits": boolean (commonly eaten as ${slot.meal}${slot.meal === "snack" ? " — a light bite, sweet or tea-time food between meals" : ""}), "name_matches": boolean (the name and the words in brackets truthfully describe this recipe and its ingredients), "duplicate": boolean (the same dish as one already in the library, even under another spelling), "reason": "max 12 words"}`,
    ].join("\n") } ] });
  if (!res.ok) throw new Error((await describeOpenAIFailure(res)).message);
  const c = JSON.parse((await aiText(res)) || "{}") as Record<string, unknown>;
  const why = String(c.reason ?? "").slice(0, 100);
  if (c.real_dish !== true) return `is not a real, known dish (${why})`;
  if (c.from_cuisine !== true) return `is not a traditional ${slot.cuisine} dish (${why})`;
  if (c.meal_fits !== true) return `is not usually eaten as ${slot.meal} (${why})`;
  if (c.name_matches !== true) return `had a name or description that does not match the recipe (${why})`;
  if (c.duplicate === true) return `repeated a dish the library already has (${why})`;
  return null;
}

async function tagIds(names: string[]): Promise<string[]> {
  const ids: string[] = [];
  for (const name of names) {
    const found = await rest<{ id: string }[]>(`tags?select=id&name=ilike.${encodeURIComponent(name)}&limit=1`);
    ids.push(found[0] ? found[0].id : (await rest<{ id: string }[]>("tags", { method: "POST", headers: { Prefer: "return=representation" }, body: JSON.stringify({ name }) }))[0].id);
  }
  return ids;
}

async function saveCuisine(w: Written): Promise<string | null> {
  const before = await rest<{ id: string }[]>(`recipes?select=id&name=ilike.${encodeURIComponent(w.name)}&limit=1`);
  if (before.length) return null;
  const id = await rest<string | null>("rpc/save_ai_recipe", { method: "POST", body: JSON.stringify({ meal: w }) });
  if (!id) return null;
  await rest(`recipes?id=eq.${id}`, { method: "PATCH", headers: { Prefer: "return=minimal" }, body: JSON.stringify({ protein: w.protein, carbs: w.carbs, calories: w.calories, source: "ai-cuisine", is_active: false }) });
  const tags = [...(w.kidFriendly ? ["Kid-friendly"] : []), ...(w.protein >= 25 ? ["High-protein"] : []), ...(w.carbs <= 25 ? ["Low-carb"] : [])];
  if (tags.length) {
    const ids = await tagIds(tags);
    await rest("recipe_tags?on_conflict=recipe_id,tag_id", { method: "POST", headers: { Prefer: "resolution=ignore-duplicates,return=minimal" }, body: JSON.stringify(ids.map((tag_id) => ({ recipe_id: id, tag_id }))) });
  }
  return id;
}

async function photographAndShow(newIds: string[], budgetMs: number, offset = 0) {
  const waiting = await rest<{ id: string }[]>(`recipes?select=id&source=in.(ai-fill,ai-cuisine,ai-wish)&is_active=eq.false&image_path=is.null&order=created_at&limit=6&offset=${offset}`);
  const ids = Array.from(new Set([...newIds, ...waiting.map((w) => w.id)]));
  if (ids.length) await photographRecipes(ids, budgetMs);
  await rest("recipes?source=in.(ai-fill,ai-cuisine,ai-wish)&is_active=eq.false&image_path=not.is.null", { method: "PATCH", headers: { Prefer: "return=minimal" }, body: JSON.stringify({ is_active: true }) });
}

async function skip(key: string, error: string) {
  const prev = await rest<{ tries: number }[]>(`recipe_fill_skips?select=tries&key=eq.${encodeURIComponent(key)}`);
  await rest("recipe_fill_skips?on_conflict=key", { method: "POST", headers: { Prefer: "resolution=merge-duplicates,return=minimal" }, body: JSON.stringify({ key, tries: (prev[0]?.tries ?? 0) + 1, last_error: error.slice(0, 300), updated_at: new Date().toISOString() }) });
}

async function fillCuisines(limit: number): Promise<{ made: string[]; rejected: string[]; ids: string[]; remaining: number }> {
  const gaps = await cuisineGaps();
  const apiKey = env("OPENAI_API_KEY")!;
  const made: string[] = [], rejected: string[] = [], ids: string[] = [];
  const stopAt = Date.now() + 80_000;
  for (const slot of gaps.slice(0, limit)) {
    if (Date.now() > stopAt) break;
    let problem: string | null = null, saved: string | null = null;
    for (let attempt = 0; attempt < 2 && !saved; attempt++) {
      try {
        const w = await writeCuisineRecipe(slot, problem);
        problem = cuisineProblem(w, slot) ?? (await checkDish(apiKey, w, slot));
        if (problem) { rejected.push(`${w.name} (${slot.cuisine} ${slot.meal}): ${problem}`); continue; }
        saved = await saveCuisine(w);
        if (!saved) problem = "had a name already in the library";
        else {
          made.push(`${w.name} (${slot.cuisine} ${slot.meal})`);
          ids.push(saved);
          slot.all.push(w.name);
          const meal = { id: saved, name: w.name, description: w.description, ingredients: w.ingredients, recipe: w.recipe };
          for (const lang of ["fr", "ar"] as const) {
            for (let t = 0; t < 2; t++) if (await translateMeal(apiKey, meal, lang).catch((e) => { console.error("translate", e); return false; })) break;
          }
        }
      } catch (e) { problem = (e as Error).message; console.error("recipe-fill cuisine", slot.cuisine, slot.meal, problem); }
    }
    if (!saved) await skip(`cuisine|${slot.cuisine}|${slot.meal}`, problem ?? "unknown");
  }
  if (ids.length) {
    await rest("rpc/retag_recipe_allergens", { method: "POST", body: "{}" }).catch(() => null);
    await rest("rpc/fill_recipe_micros", { method: "POST", body: "{}" }).catch(() => null);
  }
  return { made, rejected, ids, remaining: Math.max(0, gaps.length - made.length) };
}

// ── dishes Firdaous approved (recipe_wishlist) ──
interface Wish { id: number; dish: string; cuisine: string; meal: string; tags: string[]; tries: number }
const LIGHT_MEALS = ["Drink", "Homemade basics"];
const WISH_WORD: Record<string, string> = { Starter: "starter served before the main dish", Salad: "salad", Dessert: "dessert", Drink: "drink", "Homemade basics": "homemade kitchen basic (made at home instead of bought)", Snack: "snack", Breakfast: "breakfast or brunch dish", Lunch: "lunch dish", Dinner: "dinner dish" };

async function writeWish(wish: Wish, problem: string | null): Promise<Written> {
  const apiKey = env("OPENAI_API_KEY");
  if (!apiKey) throw new Error("AI is not set up.");
  const where = wish.cuisine === "International" ? "well-known" : wish.cuisine;
  const res = await fetchOpenAI(apiKey, { model: MODEL, temperature: 0.5, response_format: { type: "json_object" }, messages: [
    { role: "system", content: [
      "You write authentic, practical home recipes for Muslim families. Every rule below is a hard rule:",
      "- Write the real, usual home version of the exact dish asked for.",
      "- Strictly halal: no pork or pork products, no alcohol in any form (no wine, liqueur, rum, mirin, beer, vanilla extract; vanilla powder or vanilla sugar is fine), no blood, gelatin only if halal or agar.",
      "- Write 'halal' before meat, poultry, sausages, gelatin and stock (e.g. 'halal lamb shoulder', 'halal chicken stock').",
      "- Name every ingredient plainly so its allergens are obvious ('wheat flour', 'pine nuts', 'plain yogurt'); no ready-made mixes or sauces that hide them.",
      "- Give the weight in grams of every ingredient for the servings stated (for liquids, grams = millilitres).",
      "- The name is the dish's usual name in Latin letters, with a short, accurate English description in brackets when the name alone isn't clear, e.g. 'Kahk (Egyptian Eid cookies)'.",
      "- Every quantity is a number ('2', '0.5'); for frying oil give the amount you pour in.",
      "- Steps are detailed enough for someone who has never made the dish: the pot or pan to use, the heat level (low, medium, high), the oven temperature in °C and °F and the rack, exact times, when each ingredient goes in with its amount, and how to tell it is done (golden, tender, bubbling, thickened).",
    ].join("\n") },
    { role: "user", content: `Write the home recipe for "${wish.dish}", a ${where} ${WISH_WORD[wish.meal] ?? "dish"}.` +
      (problem ? ` The last try was rejected because it ${problem}. Fix that.` : "") +
      ` Answer as JSON: {"name":"","description":"one sentence","difficulty":"Easy|Medium","prepTime":minutes,"cookTime":minutes,"servings":number of portions this makes (for small pieces like cookies, the number of pieces; for jars of spreads, sauces or spice mixes, the number of 1-tablespoon portions),"kidFriendly":true|false,"ingredients":[{"name":"","quantity":"","unit":"","grams":weight in grams of this quantity}],"recipe":["step","..."]}` },
  ] });
  if (!res.ok) throw new Error((await describeOpenAIFailure(res)).message);
  const o = JSON.parse((await aiText(res)) || "{}") as Record<string, unknown>;
  const num = (v: unknown, d = 0) => (Number.isFinite(Number(v)) ? Number(v) : d);
  const raw = (Array.isArray(o.ingredients) ? o.ingredients : []).map((x) => x as Record<string, unknown>);
  const servings = Math.max(1, Math.round(num(o.servings, 4)));
  const facts = computeNutrition(raw.map((x) => ({ name: String(x.name ?? ""), grams: num(x.grams) })), servings);
  const weighed = raw.filter((x) => num(x.grams) > 0).length;
  return {
    weighed: raw.length > 0 && weighed >= raw.length - 2,
    name: String(o.name ?? wish.dish).trim().slice(0, 120), description: String(o.description ?? "").trim().slice(0, 300),
    type: wish.meal, cuisine: wish.cuisine, difficulty: String(o.difficulty ?? "Easy"),
    prepTime: Math.round(num(o.prepTime, 10)), cookTime: Math.round(num(o.cookTime, 0)), servings,
    protein: facts.protein, carbs: facts.carbs, calories: facts.calories, kidFriendly: o.kidFriendly === true,
    ingredients: raw.map((x) => {
      const q = Number(String(x.quantity ?? "").replace(",", "."));
      const numeric = String(x.quantity ?? "").trim() !== "" && Number.isFinite(q) && q > 0;
      const g = num(x.grams);
      return { name: String(x.name ?? "").trim().slice(0, 80), quantity: numeric ? String(x.quantity).trim().slice(0, 20) : g > 0 ? String(Math.round(g)) : "", unit: numeric ? String(x.unit ?? "").trim().replace(/^-$/, "").slice(0, 20) : g > 0 ? "g" : "", grams: g };
    }).filter((x) => x.name).slice(0, 25),
    recipe: (Array.isArray(o.recipe) ? o.recipe : []).map((s) => String(s).trim().slice(0, 600)).filter(Boolean).slice(0, 15),
  };
}

/** Keep the name Firdaous approved ("Vegetarian harira"), with the writer's description in brackets if the name has none. */
function wishName(w: Written, wish: Wish): string {
  if (/\(.+\)/.test(wish.dish)) return wish.dish;
  const desc = w.name.match(/\((.+)\)\s*$/)?.[1];
  return (desc ? `${wish.dish} (${desc})` : wish.dish).slice(0, 120);
}

function wishProblem(w: Written, wish: Wish, existing: Set<string>): string | null {
  w.name = wishName(w, wish);
  const light = LIGHT_MEALS.includes(wish.meal);
  if (w.name.length < 3 || w.ingredients.length < (light ? 2 : 4) || w.recipe.length < (light ? 2 : 3)) return "was incomplete";
  if (!/^[A-Za-z]/.test(w.name)) return "had a name that does not start in Latin letters";
  if (existing.has(baseName(w.name))) return `repeated a dish the library already has (${w.name})`;
  const halal = haramReason(w.ingredients.map((i) => i.name), w.recipe);
  if (halal) return `was not halal (${halal})`;
  if (!w.weighed) return "did not give the weight in grams of every ingredient";
  if (!light && w.ingredients.filter((i) => i.grams >= 20).length < 2) return "was too simple; write the real dish";
  if (!(w.calories >= 0) || (!light && !(w.calories > 0))) return "had no nutrition numbers";
  return null;
}

async function checkWish(apiKey: string, w: Written, wish: Wish): Promise<string | null> {
  const res = await fetchOpenAI(apiKey, { model: CHECK_MODEL, temperature: 0, max_tokens: 200, response_format: { type: "json_object" }, messages: [
    { role: "system", content: "You are a strict food editor checking a halal family cooking app's recipe library for accuracy. Be strict: when unsure, answer false. Answer only with JSON." },
    { role: "user", content: [
      `Asked for: ${wish.dish} (${wish.cuisine}, ${wish.meal})`, `Recipe name: ${w.name}`, `Description: ${w.description}`,
      `Ingredients: ${w.ingredients.map((i) => `${i.quantity} ${i.unit} ${i.name}`.trim()).join(", ")}`, `Steps: ${w.recipe.join(" | ").slice(0, 2500)}`,
      "",
      `Answer JSON {"is_that_dish": boolean (this really is the usual home recipe of the dish asked for, not something else), "name_matches": boolean (the name and description truthfully describe this recipe), "method_sound": boolean (the steps would work and are safe to follow at home), "halal": boolean (no pork, alcohol, blood or non-halal gelatin), "reason": "max 12 words"}`,
    ].join("\n") } ] });
  if (!res.ok) throw new Error((await describeOpenAIFailure(res)).message);
  const c = JSON.parse((await aiText(res)) || "{}") as Record<string, unknown>;
  const why = String(c.reason ?? "").slice(0, 100);
  if (c.is_that_dish !== true) return `was not the real ${wish.dish} (${why})`;
  if (c.name_matches !== true) return `had a name or description that does not match the recipe (${why})`;
  if (c.method_sound !== true) return `had steps that would not work (${why})`;
  if (c.halal !== true) return `was not clearly halal (${why})`;
  return null;
}

/** "Healthy" only when the numbers say so, whatever the list said. */
function healthyByNumbers(w: Written, meal: string): boolean {
  if (meal === "Drink") return w.calories <= 120;
  if (meal === "Dessert" || meal === "Snack") return w.calories <= 200;
  if (meal === "Starter" || meal === "Salad") return w.calories <= 250;
  if (meal === "Homemade basics") return false;
  return w.calories <= 500 && w.protein >= 15;
}

async function saveWish(w: Written, wish: Wish): Promise<string | null> {
  // save_ai_recipe hands back an existing recipe of the same name: never touch that one.
  const before = await rest<{ id: string }[]>(`recipes?select=id&name=ilike.${encodeURIComponent(w.name)}&limit=1`);
  if (before.length) return null;
  const id = await rest<string | null>("rpc/save_ai_recipe", { method: "POST", body: JSON.stringify({ meal: w }) });
  if (!id) return null;
  await rest(`recipes?id=eq.${id}`, { method: "PATCH", headers: { Prefer: "return=minimal" }, body: JSON.stringify({ protein: w.protein, carbs: w.carbs, calories: w.calories, source: "ai-wish", is_active: false }) });
  const tags = [
    ...wish.tags.filter((t) => t !== "Healthy"),
    ...(wish.tags.includes("Healthy") && healthyByNumbers(w, wish.meal) ? ["Healthy"] : []),
    ...(w.kidFriendly ? ["Kid-friendly"] : []), ...(w.protein >= 25 ? ["High-protein"] : []), ...(!LIGHT_MEALS.includes(wish.meal) && w.carbs <= 25 ? ["Low-carb"] : []),
  ];
  if (tags.length) {
    const ids = await tagIds(Array.from(new Set(tags)));
    await rest("recipe_tags?on_conflict=recipe_id,tag_id", { method: "POST", headers: { Prefer: "resolution=ignore-duplicates,return=minimal" }, body: JSON.stringify(ids.map((tag_id) => ({ recipe_id: id, tag_id }))) });
  }
  return id;
}

async function fillWishes(limit: number): Promise<{ made: string[]; rejected: string[]; ids: string[]; remaining: number }> {
  const wishes = await rest<Wish[]>(`recipe_wishlist?select=id,dish,cuisine,meal,tags,tries&status=eq.pending&order=id&limit=${limit}`);
  const apiKey = env("OPENAI_API_KEY")!;
  const names = new Set<string>();
  for (let from = 0; ; from += 1000) {
    const page = await rest<{ name: string }[]>(`recipes?select=name&or=(is_active.eq.true,source.eq.ai-wish)&order=id`, { headers: { Range: `${from}-${from + 999}` } });
    for (const r of page) names.add(baseName(r.name));
    if (page.length < 1000) break;
  }
  const made: string[] = [], rejected: string[] = [], ids: string[] = [];
  const stopAt = Date.now() + 80_000;
  for (const wish of wishes) {
    if (Date.now() > stopAt) break;
    // Claim it, so a run that overlaps doesn't write the same dish twice.
    const claimed = await rest<unknown[]>(`recipe_wishlist?id=eq.${wish.id}&status=eq.pending&tries=eq.${wish.tries}`, { method: "PATCH", headers: { Prefer: "return=representation" }, body: JSON.stringify({ tries: wish.tries + 1 }) });
    if (!claimed.length) continue;
    let problem: string | null = null, saved: string | null = null;
    for (let attempt = 0; attempt < 2 && !saved; attempt++) {
      try {
        const w = await writeWish(wish, problem);
        problem = wishProblem(w, wish, names) ?? (await checkWish(apiKey, w, wish));
        if (problem) { rejected.push(`${wish.dish}: ${problem}`); if (problem.startsWith("repeated")) break; continue; }
        saved = await saveWish(w, wish);
        if (!saved) { problem = "could not be saved (name already in the library or not halal)"; break; }
        made.push(w.name);
        ids.push(saved);
        names.add(baseName(w.name));
        const meal = { id: saved, name: w.name, description: w.description, ingredients: w.ingredients, recipe: w.recipe };
        for (const lang of ["fr", "ar"] as const) {
          for (let t = 0; t < 2; t++) if (await translateMeal(apiKey, meal, lang).catch((e) => { console.error("translate", e); return false; })) break;
        }
      } catch (e) { problem = (e as Error).message; console.error("recipe-fill wish", wish.dish, problem); }
    }
    const finalStatus = saved ? "done" : (problem?.startsWith("repeated") || wish.tries + 1 >= 3) ? "rejected" : "pending";
    await rest(`recipe_wishlist?id=eq.${wish.id}`, { method: "PATCH", headers: { Prefer: "return=minimal" }, body: JSON.stringify({ status: finalStatus, recipe_id: saved, last_error: saved ? null : (problem ?? "unknown").slice(0, 300) }) });
  }
  if (ids.length) {
    await rest("rpc/retag_recipe_allergens", { method: "POST", body: "{}" }).catch(() => null);
    await rest("rpc/fill_recipe_micros", { method: "POST", body: "{}" }).catch(() => null);
  }
  const left = await rest<unknown[]>("recipe_wishlist?select=id&status=eq.pending");
  return { made, rejected, ids, remaining: left.length };
}


// ── fuller methods for recipes whose steps are too thin ──
/** A method is thin when its steps average under 70 characters, or it bakes with no temperature. */
function thinMethod(steps: string[]): boolean {
  if (!steps.length) return false;
  const text = steps.join(" ");
  const avg = text.length / steps.length;
  return avg < 70 || (/\b(oven|bake|roast)\b/i.test(text) && !/°|degrees/i.test(text));
}
/** Arabic with no Latin letters, apart from °C / °F. */
const arabicOnly = (t: string) => ARABIC.test(t) && !LATIN.test(t.replace(/°\s*[CF]\b/g, ""));

async function rewriteMethods(limit: number): Promise<{ done: string[]; failed: string[]; left: number }> {
  const apiKey = env("OPENAI_API_KEY")!;
  const candidates: { id: string; name: string; servings: number | null }[] = [];
  let left = 0;
  for (let from = 0; ; from += 500) {
    const page = await rest<{ id: string; name: string; servings: number | null; recipe_steps: { step_number: number; instruction: string }[] }[]>(
      `recipes?select=id,name,servings,recipe_steps(step_number,instruction)&or=(is_active.eq.true,source.eq.ai-wish)&order=id`, { headers: { Range: `${from}-${from + 499}` } });
    for (const r of page) {
      const steps = r.recipe_steps.sort((a, b) => a.step_number - b.step_number).map((x) => x.instruction);
      if (!thinMethod(steps)) continue;
      left++;
      if (candidates.length < limit) candidates.push(r);
    }
    if (page.length < 500) break;
  }
  const done: string[] = [], failed: string[] = [];
  const stopAt = Date.now() + 110_000;
  for (const c of candidates) {
    if (Date.now() > stopAt) break;
    try {
      const full = await rest<{ name: string; servings: number | null; prep_time_minutes: number | null; cook_time_minutes: number | null; recipe_ingredients: { quantity: number | null; unit: string | null; ingredient: { name: string } | null }[]; recipe_steps: { step_number: number; instruction: string }[] }[]>(
        `recipes?select=name,servings,prep_time_minutes,cook_time_minutes,recipe_ingredients(quantity,unit,ingredient:ingredients(name)),recipe_steps(step_number,instruction)&id=eq.${c.id}`);
      const r = full[0];
      const ingredients = r.recipe_ingredients.map((i) => `${i.quantity ?? ""} ${i.unit ?? ""} ${i.ingredient?.name ?? ""}`.replace(/\s+/g, " ").trim());
      const oldSteps = r.recipe_steps.sort((a, b) => a.step_number - b.step_number).map((x) => x.instruction);
      const res = await fetchOpenAI(apiKey, { model: CHECK_MODEL, temperature: 0.3, response_format: { type: "json_object" }, messages: [
        { role: "system", content: [
          "You rewrite the method of a halal family recipe so that someone who has never made the dish can follow it. Hard rules:",
          "- Same dish, same ingredients and amounts: add nothing but water, salt, pepper or oil, and say when each ingredient goes in with its amount.",
          "- Every step says the pot or pan, the heat level (low, medium, high), the time, and how to tell it is done (golden, soft, bubbling, thickened, cooked through).",
          "- For the oven: the temperature in °C and °F (e.g. 180°C / 350°F), the rack, and the time; say to preheat it.",
          "- Meat and poultry: how to tell they are cooked through. Rest times where they matter.",
          "- 4 to 12 steps, each one or two sentences. Numbers as digits. No pork, no alcohol.",
          "Answer JSON {\"steps\": string[]}.",
        ].join("\n") },
        { role: "user", content: JSON.stringify({ name: r.name, servings: r.servings, prepMinutes: r.prep_time_minutes, cookMinutes: r.cook_time_minutes, ingredients, currentSteps: oldSteps }) },
      ] });
      if (!res.ok) throw new Error((await describeOpenAIFailure(res)).message);
      const steps = ((JSON.parse((await aiText(res)) || "{}") as { steps?: unknown }).steps ?? []) as unknown[];
      const clean = steps.map((x) => String(x).trim().slice(0, 700)).filter(Boolean);
      if (clean.length < 3 || clean.length > 14) throw new Error("wrong number of steps");
      if (thinMethod(clean)) throw new Error("still too thin");
      const halal = haramReason([], clean);
      if (halal) throw new Error(`not halal: ${halal}`);
      // Translate before replacing anything, so the three languages always match.
      const tr: Record<string, string[]> = {};
      for (const lang of ["fr", "ar"] as const) {
        const t = await fetchOpenAI(apiKey, { model: MODEL, temperature: 0.1, max_tokens: 3000, response_format: { type: "json_object" }, messages: [
          { role: "system", content: `Translate these recipe steps into ${LANG_NAME[lang]}. Keep every number, temperature and time exactly. ${lang === "ar" ? "Arabic script only: never leave an English word; write temperatures as 180°C." : ""} Same number of steps, same order. Return JSON {"steps": string[]}.` },
          { role: "user", content: JSON.stringify({ steps: clean }) },
        ] });
        if (!t.ok) throw new Error((await describeOpenAIFailure(t)).message);
        const out = ((JSON.parse((await aiText(t)) || "{}") as { steps?: unknown }).steps ?? []) as unknown[];
        const list = out.map((x) => String(x).trim());
        if (list.length !== clean.length || list.some((x) => !x)) throw new Error(`${lang} translation incomplete`);
        if (lang === "ar" && !list.every(arabicOnly)) throw new Error("Arabic had English in it");
        tr[lang] = list;
      }
      await rest(`recipe_steps?recipe_id=eq.${c.id}`, { method: "DELETE", headers: { Prefer: "return=minimal" } });
      await rest("recipe_steps", { method: "POST", headers: { Prefer: "return=minimal" }, body: JSON.stringify(clean.map((instruction, i) => ({ recipe_id: c.id, step_number: i + 1, instruction }))) });
      for (const lang of ["fr", "ar"] as const) {
        await rest(`recipe_translations?recipe_id=eq.${c.id}&lang=eq.${lang}`, { method: "PATCH", headers: { Prefer: "return=minimal" }, body: JSON.stringify({ steps: tr[lang], updated_at: new Date().toISOString() }) });
      }
      // The plan's steps came from the old method: split it again.
      await rest(`recipe_stages?recipe_id=eq.${c.id}`, { method: "DELETE", headers: { Prefer: "return=minimal" } });
      done.push(r.name);
    } catch (e) {
      failed.push(`${c.name}: ${(e as Error).message}`);
      if (/run out of credit/.test((e as Error).message)) break;
    }
  }
  return { done, failed, left: left - done.length };
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { status: 200, headers: corsHeaders });
  if (req.method !== "POST") return json({ error: "Use POST." }, 405);
  try {
    const token = req.headers.get("x-lunchbox-token");
    const allowed = token
      ? (await rest<boolean>("rpc/check_lunchbox_admin_token", { method: "POST", body: JSON.stringify({ p_token: token }) })) === true
      : await (async () => { const user = await getUser(req); return !!user && (await isAdminUser(user.id)); })();
    if (!allowed) return json({ error: "Admins only." }, 403);
    const body = (await req.json().catch(() => ({}))) as Record<string, unknown>;
    if (body.action === "cuisine-status") return json({ remaining: (await cuisineGaps()).length });
    if (body.action === "cuisine") {
      const r = await fillCuisines(Math.min(3, Math.max(1, Number(body.limit) || 1)));
      // deno-lint-ignore no-explicit-any
      (globalThis as any).EdgeRuntime?.waitUntil?.(photographAndShow(r.ids, 120_000).catch((e) => console.error("photos", e)));
      return json({ made: r.made, rejected: r.rejected, remaining: r.remaining });
    }
    if (body.action === "wish") {
      const r = await fillWishes(Math.min(4, Math.max(1, Number(body.limit) || 2)));
      // deno-lint-ignore no-explicit-any
      (globalThis as any).EdgeRuntime?.waitUntil?.(photographAndShow(r.ids, 120_000).catch((e) => console.error("photos", e)));
      return json({ made: r.made, rejected: r.rejected, remaining: r.remaining });
    }
    if (body.action === "method") return json(await rewriteMethods(Math.min(8, Math.max(1, Number(body.limit) || 4))));
    if (body.action === "fix-fr") return json(await fixFrenchNames(Math.min(80, Math.max(1, Number(body.limit) || 40))));
    if (body.action === "photos") {
      // Backlog only: starts further down the waiting list so it doesn't photograph what the wish run is on.
      const offset = Math.min(60, Math.max(0, Number(body.offset) || 6));
      // deno-lint-ignore no-explicit-any
      (globalThis as any).EdgeRuntime?.waitUntil?.(photographAndShow([], 140_000, offset).catch((e) => console.error("photos", e)));
      return json({ started: true, offset });
    }
    return json({ error: "Use action cuisine, cuisine-status, wish or photos." }, 400);
  } catch (e) {
    console.error(e);
    return json({ error: (e as Error).message }, 500);
  }
});
