import "jsr:@supabase/functions-js/edge-runtime.d.ts";

/**
 * Photos for Ramadan shopping: one realistic photo per item (dates, a prayer
 * mat, a lantern…), made once with OpenAI and stored in the public
 * `recipe-images` bucket under ramadan/<slug>.webp. No brands, no logos, no
 * text, no people. Each photo is checked by a vision model and remade once
 * when it does not show the item. Items that already have a photo are skipped.
 *
 * Admins only (x-lunchbox-token, as for recipe-fill). Body:
 *   { items: [{ slug, name, prompt }], replace? }  — a few at a time (each takes ~15 s);
 *   replace: true makes a new photo even when one exists.
 * Secrets: OPENAI_API_KEY, SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY.
 */

const BUCKET = "recipe-images";
const IMAGE_MODELS = ["gpt-image-2.6-flare", "gpt-image-2.5-flare", "gpt-image-2.6-sunburst", "gpt-image-2.5-sunburst", "gpt-image-1.5", "gpt-image-1"];
let workingModel: string | null = null;

const env = (n: string) => {
  const v = Deno.env.get(n);
  return v && v.trim() ? v.trim() : undefined;
};
const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization, X-Client-Info, Apikey, x-lunchbox-token",
};
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { ...corsHeaders, "Content-Type": "application/json" } });

async function rest<T>(path: string, init: RequestInit = {}): Promise<T> {
  const url = env("SUPABASE_URL")!, key = env("SUPABASE_SERVICE_ROLE_KEY")!;
  const res = await fetch(`${url}/rest/v1/${path}`, { ...init, headers: { apikey: key, Authorization: `Bearer ${key}`, "Content-Type": "application/json", ...(init.headers ?? {}) } });
  if (!res.ok) throw new Error(`Database ${res.status}: ${(await res.text()).slice(0, 300)}`);
  const text = await res.text();
  return (text ? JSON.parse(text) : null) as T;
}

const RULES = "No text, no words, no letters, no brand names, no logos, no labels on packaging, no people, no hands, no faces, no animals. Halal only: no pork, no alcohol.";

async function makeImage(apiKey: string, prompt: string): Promise<ArrayBuffer> {
  const models = workingModel ? [workingModel] : IMAGE_MODELS;
  let last = "";
  for (const model of models) {
    for (const body of [
      { model, prompt, size: "1024x1024", quality: "low", n: 1, output_format: "webp", output_compression: 60 },
      { model, prompt, size: "1024x1024", n: 1 },
    ]) {
      const res = await fetch("https://api.openai.com/v1/images/generations", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${apiKey}` },
        body: JSON.stringify(body),
      });
      if (res.ok) {
        const d = ((await res.json()) as { data?: { b64_json?: string; url?: string }[] }).data?.[0];
        const bytes = d?.b64_json ? (Uint8Array.from(atob(d.b64_json), (c) => c.charCodeAt(0)).buffer as ArrayBuffer) : d?.url ? await (await fetch(d.url)).arrayBuffer() : null;
        if (!bytes) throw new Error("No image.");
        workingModel = model;
        return bytes;
      }
      const text = (await res.text()).slice(0, 300);
      last = `${model} ${res.status}: ${text}`;
      // Out of credit, unauthorised or rate limited: stop, other models won't help.
      if ([401, 403, 429].includes(res.status)) throw new Error(`OpenAI images ${last}`);
      if (/does not exist|model_not_found|not supported|invalid model/i.test(text) && /model/i.test(text)) break;
    }
  }
  throw new Error(`OpenAI images ${last}`);
}

function toBase64(bytes: ArrayBuffer): string {
  const u = new Uint8Array(bytes);
  let s = "";
  for (let i = 0; i < u.length; i += 0x8000) s += String.fromCharCode(...u.subarray(i, i + 0x8000));
  return btoa(s);
}

/** Does the photo show the item, with no people, text or logos? */
async function check(apiKey: string, bytes: ArrayBuffer, name: string): Promise<{ ok: boolean; reason: string }> {
  const res = await fetch("https://api.openai.com/v1/chat/completions", {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${apiKey}` },
    body: JSON.stringify({
      model: "gpt-4o-mini",
      max_tokens: 40,
      messages: [{
        role: "user",
        content: [
          { type: "text", text: `This photo is for a shop item called "${name}". Does it clearly show that item, with no people, no faces, no readable text and no brand logos? Reply with one line: YES or NO, then a very short reason.` },
          { type: "image_url", image_url: { url: `data:image/webp;base64,${toBase64(bytes)}` } },
        ],
      }],
    }),
  });
  if (!res.ok) throw new Error(`Vision check ${res.status}`);
  const text = (((await res.json()) as { choices?: { message?: { content?: string } }[] }).choices?.[0]?.message?.content ?? "").trim();
  return { ok: /^yes\b/i.test(text), reason: text.slice(0, 120) };
}

async function exists(slug: string): Promise<boolean> {
  const res = await fetch(`${env("SUPABASE_URL")}/storage/v1/object/public/${BUCKET}/ramadan/${slug}.webp`, { method: "HEAD" });
  return res.ok;
}

async function upload(slug: string, bytes: ArrayBuffer) {
  const url = env("SUPABASE_URL")!, key = env("SUPABASE_SERVICE_ROLE_KEY")!;
  const res = await fetch(`${url}/storage/v1/object/${BUCKET}/ramadan/${slug}.webp`, {
    method: "POST",
    headers: { apikey: key, Authorization: `Bearer ${key}`, "Content-Type": "image/webp", "x-upsert": "true", "Cache-Control": "31536000" },
    body: bytes,
  });
  if (!res.ok) throw new Error(`Upload ${res.status}: ${(await res.text()).slice(0, 200)}`);
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  try {
    const token = req.headers.get("x-lunchbox-token");
    const allowed = !!token && (await rest<boolean>("rpc/check_lunchbox_admin_token", { method: "POST", body: JSON.stringify({ p_token: token }) })) === true;
    if (!allowed) return json({ error: "Admins only." }, 403);
    const apiKey = env("OPENAI_API_KEY");
    if (!apiKey) return json({ error: "No OpenAI key." }, 500);
    const body = (await req.json().catch(() => ({}))) as { items?: { slug: string; name: string; prompt: string }[]; replace?: boolean };
    const items = (body.items ?? []).slice(0, 6);
    const done: string[] = [], skipped: string[] = [], failed: { slug: string; reason: string }[] = [];
    for (const it of items) {
      if (!/^[a-z0-9-]{2,80}$/.test(it.slug)) {
        failed.push({ slug: it.slug, reason: "bad slug" });
        continue;
      }
      if (!body.replace && (await exists(it.slug))) {
        skipped.push(it.slug);
        continue;
      }
      try {
        let reason = "";
        let saved = false;
        for (let attempt = 1; attempt <= 2 && !saved; attempt++) {
          const prompt = `${it.prompt} ${RULES}${attempt > 1 && reason ? ` IMPORTANT: the previous photo was wrong (${reason}); show exactly ${it.name}.` : ""}`;
          const bytes = await makeImage(apiKey, prompt);
          let verdict = { ok: true, reason: "" };
          try {
            verdict = await check(apiKey, bytes, it.name);
          } catch (e) {
            console.error(`check unavailable for ${it.slug}: ${e instanceof Error ? e.message : e}`);
          }
          if (verdict.ok) {
            await upload(it.slug, bytes);
            saved = true;
          } else reason = verdict.reason;
        }
        if (saved) done.push(it.slug);
        else failed.push({ slug: it.slug, reason });
      } catch (e) {
        const msg = e instanceof Error ? e.message : String(e);
        failed.push({ slug: it.slug, reason: msg.slice(0, 200) });
        // Out of credit or rate limited: stop this batch.
        if (/ (401|403|429):/.test(msg)) break;
      }
    }
    console.log(`ramadan-photos done=${done.length} skipped=${skipped.length} failed=${failed.length}`);
    return json({ done, skipped, failed });
  } catch (e) {
    return json({ error: e instanceof Error ? e.message : String(e) }, 500);
  }
});
