import "jsr:@supabase/functions-js/edge-runtime.d.ts";
// storage-translate: French and Arabic for storage notes that were added to library
// recipes after the library was translated. Translates 25 at a time in one call and
// fills recipe_translations.storage_instructions where it is empty.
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

const SYSTEM =
  "You translate short food-storage notes from a halal family recipe app. Input: JSON {\"items\": [English strings]}. " +
  "Answer ONLY with JSON {\"fr\": [...], \"ar\": [...]}: each list the same length and order as items. " +
  "fr: natural French. ar: natural Modern Standard Arabic with no English or Latin letters. Keep every number exactly and always write numbers as digits 0-9 (e.g. 3 أيام, 2 أشهر), never as words.";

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
    const body = (await req.json().catch(() => ({}))) as { part?: number; parts?: number };
    const rows = await rest<{ id: string; storage_instructions: string }[]>("rpc/storage_to_translate", {
      method: "POST",
      body: JSON.stringify({ p_limit: 25, p_part: body.part ?? 0, p_parts: body.parts ?? 1 }),
    });
    if (!rows.length) return Response.json({ done: 0, remaining: false });
    const res = await fetchOpenAI(apiKey, {
      model: "gpt-4o-mini",
      temperature: 0,
      max_tokens: 6000,
      response_format: { type: "json_object" },
      messages: [{ role: "system", content: SYSTEM }, { role: "user", content: JSON.stringify({ items: rows.map((r) => r.storage_instructions) }) }],
    });
    if (!res.ok) throw new Error(`OpenAI ${res.status}: ${(await res.text()).slice(0, 200)}`);
    const json = (await res.json()) as { choices?: { message?: { content?: string } }[] };
    const out = JSON.parse(json.choices?.[0]?.message?.content ?? "{}") as { fr?: unknown[]; ar?: unknown[] };
    if (!Array.isArray(out.fr) || !Array.isArray(out.ar) || out.fr.length !== rows.length || out.ar.length !== rows.length) {
      throw new Error("Lists don't match");
    }
    let done = 0;
    for (let i = 0; i < rows.length; i++) {
      const fr = typeof out.fr[i] === "string" ? (out.fr[i] as string).trim() : "";
      const ar = typeof out.ar[i] === "string" ? (out.ar[i] as string).trim() : "";
      // Numbers must survive, and Arabic must be Arabic.
      const nums = (s: string) => (s.match(/\d+/g) ?? []).join(",");
      const en = nums(rows[i].storage_instructions);
      for (const [lang, text] of [["fr", fr], ["ar", ar]] as const) {
        if (!text || nums(text.replace(/[٠-٩]/g, (d) => String("٠١٢٣٤٥٦٧٨٩".indexOf(d)))) !== en) continue;
        if (lang === "ar" && /[A-Za-z]/.test(text)) continue;
        await rest(`recipe_translations?recipe_id=eq.${rows[i].id}&lang=eq.${lang}&storage_instructions=is.null`, {
          method: "PATCH",
          headers: { Prefer: "return=minimal" },
          body: JSON.stringify({ storage_instructions: text }),
        });
        done++;
      }
    }
    return Response.json({ done, remaining: true });
  } catch (e) {
    return Response.json({ error: String(e).slice(0, 300) }, { status: 500 });
  }
});
