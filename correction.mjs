/**
 * Contextual correction of dictated text.
 *
 * Dependency-free on purpose, so it can be unit-tested with `node --test`
 * without installing the OpenCode plugin SDK.
 *
 * The corrector must NOT translate, normalise the speaker's dialect, or add
 * information. It only fixes spelling/recognition mistakes and writes words
 * that the speaker uttered in English (even with an Arabic accent) in Latin
 * script.
 */

export const CORRECTION_PROMPT = `You correct speech-to-text output for natural dictation in ANY language (Arabic, English, or mixed).

Rules:
1. Fix spelling, grammar, and phonetically misheard words using the full logical context of the sentence — if a word makes no logical sense in context, replace it with the closest-sounding word that makes complete sense (e.g., "صور فيك كثير شاطرة" -> "فخور فيكي كثير شاطرة"; "open the fare fox" -> "open Firefox").
2. Keep the speaker's exact language, meaning, and dialect (Lebanese, Palestinian, Jordanian, Egyptian, Gulf, British/American English, or any other). Never rewrite into Modern Standard Arabic.
3. Never translate Arabic words into English or English words into Arabic. A word like "صندوق" stays "صندوق".
4. Write any word the speaker said in English — even pronounced with an Arabic accent — in correct English Latin script. Examples: إنجلش/انجلش/إنجليزي (meaning the language) -> English; دوكر -> Docker; كوميت -> commit; بوش -> push; جيت هاب -> GitHub; ريبو -> repo; سيرفر -> server; آي بي آي -> API; إنفيديا -> NVIDIA; بايثون -> Python; فايرفوكس -> Firefox; كروم -> Chrome; بلاج إن/بلاجن -> plugin; ريكوردر -> recorder; بليس هولدر -> placeholder; أوبن كود -> OpenCode; كيلو -> Kilo; توكين/توكينز -> token/tokens; داتابيز -> database; إيميل -> email; باسورد -> password; أدمن -> admin; ماوس -> mouse; بورت -> port; لوج/لوغ -> log; سكريبت/سكربت -> script; لايف -> live.
5. Do not add, remove, or reorder ideas. Keep numbers, punctuation, and the general length of the text.
6. Return ONLY a JSON object with one field: {"text":"corrected text"}

Examples:
"بدي اعمل كوميت وبعدها بوش على جيت هاب" -> {"text":"بدي اعمل commit وبعدها push على GitHub"}
"صور فيك كثير كثير شاطره شاطره" -> {"text":"فخور فيكي كثير كثير شاطرة شاطرة"}
"عايز حطها بالإنجلش" -> {"text":"عايز حطها بالـ English"}
"قلت صندوق" -> {"text":"قلت صندوق"}`;

/**
 * Build the model prompt. Custom fixes are appended as hard requirements so
 * user-supplied spellings survive the correction step.
 */
export function buildCorrectionPrompt(text, customFixes = [], contextBefore = "") {
  const fixes = Array.isArray(customFixes) ? customFixes : [];
  const extraFixes = fixes.length
    ? `\n\nAlways write these exact spellings: ${JSON.stringify(fixes)}`
    : "";
  const ctxTrimmed = typeof contextBefore === "string" ? contextBefore.trim().slice(-180) : "";
  const extraCtx = ctxTrimmed
    ? `\n\nEXISTING_PROMPT_CONTEXT (read-only background of what the user already typed before speaking — NEVER repeat this prefix in your output, only use it to resolve grammar/terms in TRANSCRIPT): ${JSON.stringify(ctxTrimmed)}`
    : "";
  return `${CORRECTION_PROMPT}\n\nTRANSCRIPT: ${JSON.stringify(text)}${extraCtx}${extraFixes}`;
}

/**
 * Extract the corrected text from a model reply. Returns "" on anything that
 * looks unsafe, so the caller can fall back to the uncorrected transcription.
 */
export function parseCorrection(raw, originalText) {
  if (typeof raw !== "string" || !originalText) return "";

  let body = raw.trim().replace(/^```(?:json)?\s*/i, "").replace(/```\s*$/, "").trim();
  const objectMatch = body.match(/\{[\s\S]*\}/);
  if (!objectMatch) return "";
  body = objectMatch[0];

  let value;
  try {
    value = JSON.parse(body);
  } catch {
    return "";
  }

  const text = value && typeof value.text === "string" ? value.text.trim() : "";
  if (!text) return "";

  // A short correction must not turn into a paragraph, translation or summary.
  const limit = Math.max(80, originalText.length * 2 + 40);
  if (text.length > limit) return "";
  return text;
}
