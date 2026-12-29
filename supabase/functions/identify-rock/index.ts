import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "jsr:@supabase/supabase-js@2";

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

function detectMimeFromBase64(b64: string, fallback: string): string {
  if (b64.startsWith("/9j/")) return "image/jpeg";
  if (b64.startsWith("iVBORw0KGgo")) return "image/png";
  if (b64.startsWith("UklGR")) return "image/webp";
  if (b64.startsWith("R0lGOD")) return "image/gif";
  return fallback || "image/jpeg";
}

function cleanBase64(rawInput: string | undefined, fallbackMime: string): { data: string; mime: string } | null {
  if (!rawInput || typeof rawInput !== "string") return null;
  let data = rawInput;
  let mime = fallbackMime || "image/jpeg";
  if (data.includes(",")) {
    const [prefix, rest] = data.split(",", 2);
    const m = prefix.match(/data:([^;]+);base64/i);
    if (m?.[1]) mime = m[1];
    data = rest;
  }
  data = data.replace(/\s+/g, "");
  if (!data) return null;
  mime = detectMimeFromBase64(data, mime);
  return { data, mime };
}

function formatPrimaryGeoUnit(rawName: string): string {
  const cleaned = rawName.replace(/\s+/g, " ").trim();
  if (!cleaned) return "Local Trail Bedrock";
  const parts = cleaned
    .split(/[;|]+/)
    .map((p) => p.trim())
    .filter(Boolean);
  if (!parts.length) return "Local Trail Bedrock";
  const primary = parts[0];
  if (parts.length > 1 && primary.length + parts[1].length + 3 <= 48) {
    return `${primary} · ${parts[1]}`;
  }
  return primary.length > 48 ? `${primary.slice(0, 45).trim()}…` : primary;
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });

  try {
    const authHeader = req.headers.get("Authorization") ?? "";
    const userClient = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_ANON_KEY")!,
      { global: { headers: { Authorization: authHeader } } },
    );
    const {
      data: { user },
      error: authErr,
    } = await userClient.auth.getUser();
    if (authErr || !user) {
      return new Response(JSON.stringify({ error: "Unauthorized" }), {
        status: 401,
        headers: { ...CORS, "Content-Type": "application/json" },
      });
    }

    const body = await req.json();
    if(body?.owner_id && body.owner_id!==user.id){
      return new Response(JSON.stringify({error:"Session changed"}),{status:403,headers:CORS})
    }
    const primaryImg = cleanBase64(body?.photo_base64, body?.mime_type || "image/jpeg");
    const secondaryImg = cleanBase64(
      body?.secondary_photo_base64,
      body?.secondary_mime_type || "image/jpeg",
    );
    const lat: number | null = typeof body?.lat === "number" ? body.lat : null;
    const lng: number | null = typeof body?.lng === "number" ? body.lng : null;
    const trailId: string | null = typeof body?.trail_id === "string" ? body.trail_id : null;
    const expectedRocks: string[] = Array.isArray(body?.expected_rocks) ? body.expected_rocks : [];
    const fieldClues: string[] = Array.isArray(body?.field_clues)
      ? body.field_clues.filter((x: unknown): x is string => typeof x === "string" && x.trim().length > 0).slice(0, 8)
      : [];

    let geoUnit = "Local Trail Bedrock";
    let geoAge = "";
    let geoLith = "";
    if (lat !== null && lng !== null) {
      try {
        const mRes = await fetch(
          `https://macrostrat.org/api/v2/geologic_units/map?lat=${lat.toFixed(5)}&lng=${lng.toFixed(5)}&scale=medium`,
          { signal: AbortSignal.timeout(3000) },
        );
        if (mRes.ok) {
          const mJson = await mRes.json();
          const units = mJson?.success?.data ?? [];
          if (units.length > 0) {
            geoUnit = formatPrimaryGeoUnit(String(units[0].strat_name || units[0].name || ""));
            geoAge = String(units[0].t_int_name || units[0].b_int_name || "");
            geoLith = units
              .slice(0, 3)
              .map((u: Record<string, unknown>) => {
                const nm = formatPrimaryGeoUnit(String(u.strat_name ?? u.name ?? ""));
                return `${nm}: ${String(u.lith ?? "").slice(0, 140)} ${String(u.descrip ?? "").slice(0, 140)}`;
              })
              .join(" | ");
          }
        }
      } catch {
        // continue gracefully
      }
    }

    const geminiKey = (Deno.env.get("GEMINI_API_KEY") ?? "").trim();
    if (!geminiKey) {
      return new Response(
        JSON.stringify({
          error: "GEMINI_API_KEY_NOT_SET",
          message: "Set GEMINI_API_KEY in Supabase Edge Function secrets to enable live AI vision.",
          geology_unit: geoUnit,
          geology_age: geoAge,
          expected_rocks: expectedRocks,
        }),
        { status: 503, headers: { ...CORS, "Content-Type": "application/json" } },
      );
    }

    if (!primaryImg) {
      return new Response(JSON.stringify({ error: "photo_base64 is required" }), {
        status: 400,
        headers: { ...CORS, "Content-Type": "application/json" },
      });
    }

    const prompt = `You are a field geologist helping a hiker identify a real rock or mineral from ${secondaryImg ? "2 trail photos (primary + close-up/second angle)" : "a trail photo"}.
GPS Locality: ${lat !== null && lng !== null ? `${lat.toFixed(4)}, ${lng.toFixed(4)}` : "Unknown"}
Regional USGS Macrostrat Bedrock (TIE-BREAKER ONLY): ${geoUnit} (${geoAge || "age unspecified"})
Macrostrat Lithology Reference (TIE-BREAKER ONLY): ${geoLith || "none"}
Trail Scavenger Hunt Candidates: ${expectedRocks.length ? expectedRocks.join(", ") : "none"}
Hiker's Physical Field Clues: ${fieldClues.length ? fieldClues.join("; ") : "none provided yet"}

RULES FOR HIGH SCIENTIFIC ACCURACY:
1. VISUAL EVIDENCE ALWAYS OVERRIDES REGIONAL BEDROCK: Identify the specimen strictly from its visible crystal habit, grain size, texture, luster, cleavage, fracture, banding, and color FIRST, combined with any Hiker's Physical Field Clues. Hikers often scan polished stones, river cobbles, glacial erratics, or imported gravel that do NOT match the underlying bedrock. NEVER force a local Macrostrat bedrock name onto a visually distinct stone (for example, do not override green Aventurine into Serpentinite, white Marble into Granodiorite, or pink Rhyolite into Quartz Monzonite because of GPS). ONLY use Macrostrat USGS bedrock as a secondary tie-breaker when two candidate rocks look genuinely indistinguishable in the photo.
2. NATURAL ROCKS IN THE FIELD ALWAYS COUNT AS ROCKS ("is_rock": true): polished stones, raw hand specimens, boulders sitting on dirt/grass/sand, river pebbles/cobbles, scree/talus, lava/basalt columns, volcanic tuff cliffs, rock cliffs, and weathered/mossy trail outcrops ALL have "is_rock": true — even if sky, grass, trees, dirt, or water appear around the rock!
3. ONLY set "is_rock": false ("rock_name": "Not a Rock", "confidence": 0) when the primary subject is clearly NOT natural rock/mineral: man-made materials (concrete, brick, asphalt, pottery, glass, metal, plastic), plants/fungi/animals (tree bark, wood, moss/grass alone, leaves, mushrooms, pinecones, acorns, seashells), pure soil/mud/snow/water/sky, clothing/boots (even if standing on trail dirt or gravel), or drawings/posters.
4. STRICT CONFIDENCE CALIBRATION (0-100): Reserve 90-98 ONLY for crisp, well-lit, close-up specimens with unmistakable diagnostic features. Cap confidence at 78 or lower (60-78) whenever the photo is blurry, low-resolution, shadowed, heavily weathered, distant/wide-shot, or visually overlaps with lookalikes (e.g., Gypsum vs Calcite, Slate vs Shale, Andesite vs Granodiorite, Dolomite vs Limestone). Never return 85+ when grain texture is unclear or lookalikes cannot be ruled out by eye alone!
5. Whenever confidence is below 88, ALWAYS supply a plausible "second_guess" and a 1-sentence physical "tie_breaker_tip" (e.g. fingernail/glass scratch hardness, streak, heft/weight, layering, or stepping 6-12 inches closer for texture) so the hiker can confirm in the field.

Return ONLY valid JSON matching this exact schema:
{
  "is_rock": boolean,
  "rock_name": string,
  "confidence": number (0-100 integer),
  "category": "Igneous" | "Sedimentary" | "Metamorphic" | "Mineral",
  "rarity": "Common" | "Uncommon" | "Rare",
  "geology_note": string (2 concise editorial sentences about how this rock formed and key visual cues),
  "matched_hunt_name": string | null (exact match from Trail Scavenger Hunt Candidates if applicable),
  "second_guess": string | null,
  "tie_breaker_tip": string | null
}`;

    const parts: Record<string, unknown>[] = [
      { text: prompt },
      { inlineData: { mimeType: primaryImg.mime, data: primaryImg.data } },
    ];
    if (secondaryImg) {
      parts.push({
        inlineData: { mimeType: secondaryImg.mime, data: secondaryImg.data },
      });
    }

    const models = [
      { name: "gemini-3.5-flash-lite", noThink: false },
      { name: "gemini-3.1-flash-lite", noThink: false },
      { name: "gemini-helium", noThink: true },
    ];
    let gJson: Record<string, unknown> | null = null;
    let lastStatus = 502;
    let lastErrText = "";
    let usedModel = models[0].name;

    for (const m of models) {
      usedModel = m.name;
      try {
        const genCfg: Record<string, unknown> = {
          responseMimeType: "application/json",
          temperature: 0.15,
          maxOutputTokens: 512,
        };
        if (m.noThink) {
          genCfg.thinkingConfig = { thinkingBudget: 0 };
        }
        const gRes = await fetch(
          `https://generativelanguage.googleapis.com/v1beta/models/${m.name}:generateContent?key=${encodeURIComponent(geminiKey)}`,
          {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            signal: AbortSignal.timeout(16000),
            body: JSON.stringify({
              contents: [{ parts }],
              generationConfig: genCfg,
            }),
          },
        );

        if (gRes.ok) {
          gJson = (await gRes.json()) as Record<string, unknown>;
          break;
        }

        lastStatus = gRes.status;
        lastErrText = await gRes.text();
        console.error(`[identify-rock] ${m.name} failed (${gRes.status}): ${lastErrText.slice(0, 500)}`);
        if (gRes.status === 401 || gRes.status === 403 || lastErrText.includes("API_KEY_INVALID")) {
          break;
        }
      } catch (e) {
        lastStatus = 504;
        lastErrText = String(e);
        console.error(`[identify-rock] ${m.name} timed out/errored: ${lastErrText}`);
      }
    }

    if (!gJson) {
      let friendly = "Gemini Vision request failed";
      try {
        const parsedErr = JSON.parse(lastErrText);
        if (parsedErr?.error?.message) friendly = String(parsedErr.error.message);
      } catch {
        // keep default
      }
      return new Response(
        JSON.stringify({
          error: friendly,
          gemini_status: lastStatus,
          model: usedModel,
          detail: lastErrText.slice(0, 400),
        }),
        {
          status: 502,
          headers: { ...CORS, "Content-Type": "application/json" },
        },
      );
    }

    const candidates = (gJson as { candidates?: { content?: { parts?: { text?: string }[] } }[] }).candidates;
    const rawText = candidates?.[0]?.content?.parts?.[0]?.text ?? "{}";
    const cleanedJson = rawText.replace(/^```json\s*/i, "").replace(/```$/i, "").trim();
    const parsed = JSON.parse(cleanedJson);

    // A successful model response is evidence only. Reward settlement requires
    // a confirmed record with this same owner, capture ID and returned name.
    if(body.capture_id && parsed.is_rock===true && typeof parsed.rock_name==="string"){
      const digest=await crypto.subtle.digest("SHA-256", Uint8Array.from(atob(primaryImg.data),c=>c.charCodeAt(0)))
      const fingerprint=Array.from(new Uint8Array(digest),b=>b.toString(16).padStart(2,"0")).join("")
      const admin=createClient(Deno.env.get("SUPABASE_URL")!,Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,{
        auth:{persistSession:false,autoRefreshToken:false}
      })
      const {error}=await admin.rpc("stronghold_attest",{
        p_owner:user.id,p_capture:body.capture_id,p_hash:fingerprint,
        p_time:new Date(body.captured_at).toISOString(),
        p_names:[parsed.rock_name,parsed.second_guess].filter(n=>typeof n==="string"&&n.length>0),
        p_confidence:Math.round(Number(parsed.confidence)||0),p_live:body.live_hike===true
      })
      if(error){
        return new Response(JSON.stringify({error:"Cannot verify scan yet. Please retry.",retryable:true}),{status:503,headers:{...CORS,"Content-Type":"application/json"}})
      }
    }

    return new Response(
      JSON.stringify({
        ...parsed,
        geology_unit: geoUnit,
        geology_age: geoAge || null,
        trail_id: trailId,
        model_used: usedModel,
        used_second_photo: Boolean(secondaryImg),
        used_field_clues: fieldClues.length,
      }),
      { headers: { ...CORS, "Content-Type": "application/json" } },
    );
  } catch (err) {
    console.error("[identify-rock] unhandled error:", String(err));
    return new Response(JSON.stringify({ error: String(err) }), {
      status: 500,
      headers: { ...CORS, "Content-Type": "application/json" },
    });
  }
});
