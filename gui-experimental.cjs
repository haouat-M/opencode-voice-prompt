"use strict";

/**
 * OpenCode Voice Prompt — Studio GUI Edition (OpenCode Desktop).
 *
 * 100% Native In-App Experience (Zero OS popups, Zero cross-session leaks):
 *  - Per-session Live Ghost Preview Bar + 5-bar real-time VU waveform inside
 *    that session's own composer dock (auto-hides when switching tabs!).
 *  - Hybrid Cloud + Local RTX 5060 GPU (faster-whisper medium CUDA) selector.
 *  - Context-aware sentence stitching (passes existing prompt tail to AI corrector).
 *  - Subtle Web Audio ready/done chimes so you know the exact instant the mic opens.
 *  - 1-Click Undo of the last dictation + optional Auto-Send toggle.
 */

const messages = {
  en: {
    "voice.label": "Voice",
    "voice.recording": "Stop",
    "voice.processing": "Polishing…",
    "voice.setup": "Preparing voice…",
    "voice.setupHint": "Click to cancel the setup",
    "voice.cancelled": "Voice setup cancelled",
    "voice.hint": "Dictate into the prompt (Ctrl+Alt+A)",
    "voice.command": "Voice: dictate into the prompt",
    "voice.command.description": "Record speech and insert the transcription into the prompt",
    "voice.noComposer": "No prompt is open",
    "voice.noSpeech": "No speech detected",
    "voice.insertedElsewhere": "Inserted into the session where dictation started",
    "voice.listeningPlaceholder": "Listening… speak naturally",
    "voice.warmingMic": "Opening microphone…",
    "voice.polishingPrefix": "Refining context:",
    "voice.undone": "Last dictation undone",
  },
  ar: {
    "voice.label": "صوت",
    "voice.recording": "إيقاف",
    "voice.processing": "تنسيق السياق…",
    "voice.setup": "… تجهيز الصوت",
    "voice.setupHint": "اضغط لإلغاء التجهيز",
    "voice.cancelled": "تم إلغاء تجهيز الصوت",
    "voice.hint": "إملاء صوتي حي داخل خانة الكتابة (Ctrl+Alt+A)",
    "voice.command": "صوت: إملاء داخل خانة الكتابة",
    "voice.command.description": "تسجيل الكلام مع معاينة حية وتصحيح السياق والمصطلحات الإنجليزية",
    "voice.noComposer": "لا توجد خانة كتابة مفتوحة",
    "voice.noSpeech": "لم يتم التقاط أي كلام",
    "voice.insertedElsewhere": "تم الإدراج في الجلسة التي بدأ فيها التسجيل",
    "voice.listeningPlaceholder": "أسمعك الآن… تكلّم براحتك",
    "voice.warmingMic": "جارٍ فتح المايك…",
    "voice.polishingPrefix": "جارٍ تنسيق السياق:",
    "voice.undone": "تم التراجع عن آخر إملاء",
  },
};

const VOICE_STUDIO_CSS = `
[data-voice-ghost-bar] {
  display: flex;
  align-items: flex-start;
  width: 100%;
  box-sizing: border-box;
  gap: 10px;
  margin: 6px 0 8px 0;
  padding: 9px 14px;
  border-radius: 12px;
  font-size: 13px;
  line-height: 1.55;
  background: color-mix(in srgb, var(--v2-background-bg-layer-01, #18181b) 92%, transparent);
  border: 1px solid color-mix(in srgb, var(--v2-border-border-subtle, #3f3f46) 80%, transparent);
  box-shadow: 0 4px 14px rgba(0, 0, 0, 0.14);
  backdrop-filter: blur(8px);
  transition: opacity 140ms ease, border-color 180ms ease;
  user-select: none;
}
[data-voice-ghost-bar][data-phase="recording"] {
  border-color: color-mix(in srgb, #ef4444 45%, var(--v2-border-border-subtle, #3f3f46));
}
[data-voice-ghost-bar][data-phase="processing"] {
  border-color: color-mix(in srgb, #f59e0b 50%, var(--v2-border-border-subtle, #3f3f46));
}
.vp-vu {
  display: inline-flex;
  align-items: center;
  gap: 2.5px;
  height: 16px;
  flex-shrink: 0;
}
.vp-vu span {
  display: block;
  width: 3px;
  height: 4px;
  border-radius: 99px;
  background: #ef4444;
  transition: height 110ms ease, background-color 160ms ease;
}
[data-voice-ghost-bar][data-phase="processing"] .vp-vu span {
  background: #f59e0b;
  animation: vpPulse 0.9s ease-in-out infinite alternate;
}
@keyframes vpPulse {
  from { height: 4px; opacity: 0.45; }
  to   { height: 14px; opacity: 1; }
}
.vp-timer {
  font-variant-numeric: tabular-nums;
  font-size: 11px;
  font-weight: 600;
  color: var(--v2-text-text-muted, #a1a1aa);
  flex-shrink: 0;
}
.vp-badge {
  font-size: 10px;
  font-weight: 600;
  letter-spacing: 0.03em;
  padding: 1px 6px;
  border-radius: 999px;
  background: color-mix(in srgb, var(--v2-text-text-muted, #a1a1aa) 16%, transparent);
  color: var(--v2-text-text-muted, #a1a1aa);
  flex-shrink: 0;
}
.vp-meta {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  padding-top: 2px;
  flex-shrink: 0;
}
.vp-ghost-text {
  flex: 1;
  min-width: 0;
  max-height: 110px;
  overflow-y: auto;
  white-space: pre-wrap;
  word-break: break-word;
  font-style: italic;
  color: color-mix(in srgb, var(--v2-text-text-default, #e4e4e7) 58%, transparent);
}
.vp-ghost-text[data-has-partial="true"] {
  font-style: normal;
  color: color-mix(in srgb, var(--v2-text-text-default, #e4e4e7) 80%, transparent);
}
.vp-stop-btn {
  flex-shrink: 0;
  font-size: 11px;
  padding: 2px 8px;
  border-radius: 6px;
  border: 1px solid color-mix(in srgb, #ef4444 45%, transparent);
  background: color-mix(in srgb, #ef4444 14%, transparent);
  color: #fca5a5;
  cursor: pointer;
}
.vp-stop-btn:hover {
  background: color-mix(in srgb, #ef4444 26%, transparent);
}
`;

const PREFS_STORAGE_KEY = "opencode.voicePrompt.studioPrefs.v1";

function loadPrefs() {
  const defaults = {
    engineMode: "hybrid", // "hybrid" | "whisper" | "google"
    language: "ar-SA",    // "ar-SA" | "en-US" | "auto"
    autoSend: false,
    soundCues: true,
  };
  try {
    if (typeof localStorage === "undefined") return defaults;
    const raw = localStorage.getItem(PREFS_STORAGE_KEY);
    if (!raw) return defaults;
    const parsed = JSON.parse(raw);
    return {
      engineMode: ["hybrid", "whisper", "google"].includes(parsed.engineMode)
        ? parsed.engineMode
        : defaults.engineMode,
      language: ["ar-SA", "en-US", "auto"].includes(parsed.language)
        ? parsed.language
        : defaults.language,
      autoSend: Boolean(parsed.autoSend),
      soundCues: parsed.soundCues !== false,
    };
  } catch {
    return defaults;
  }
}

function savePrefs(prefs) {
  try {
    if (typeof localStorage !== "undefined") {
      localStorage.setItem(PREFS_STORAGE_KEY, JSON.stringify(prefs));
    }
  } catch {
    /* storage restricted */
  }
}

function playCue(kind, enabled) {
  if (!enabled || typeof window === "undefined") return;
  try {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "sine";
    if (kind === "ready") {
      osc.frequency.setValueAtTime(660, now);
      osc.frequency.exponentialRampToValueAtTime(880, now + 0.045);
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.exponentialRampToValueAtTime(0.045, now + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.065);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.07);
    } else if (kind === "done") {
      osc.frequency.setValueAtTime(988, now);
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.exponentialRampToValueAtTime(0.03, now + 0.008);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.045);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.05);
    }
    setTimeout(() => {
      try {
        void ctx.close();
      } catch {
        /* ignore */
      }
    }, 180);
  } catch {
    /* audio context unavailable */
  }
}

function formatSecs(sec) {
  const s = Math.max(0, Math.floor(Number(sec) || 0));
  const m = Math.floor(s / 60);
  const r = s % 60;
  return `${m}:${r < 10 ? "0" : ""}${r}`;
}

let gui;
let rpcSdk;
let solid;

try {
  gui = require("@opencode/plugin/gui");
} catch (error) {
  console.error("[opencode-voice-prompt] GUI SDK unavailable:", error);
}

try {
  rpcSdk = require("@opencode/plugin/rpc");
} catch (error) {
  console.error("[opencode-voice-prompt] RPC SDK unavailable:", error);
}

try {
  solid = require("solid-js");
} catch {
  solid = undefined;
}

const signals =
  solid && typeof solid.createSignal === "function"
    ? solid
    : { createSignal: (value) => [() => value, () => {}] };

// Must stay identical to the token declared in index.js.
const Voice =
  rpcSdk && typeof rpcSdk.Rpc?.define === "function"
    ? rpcSdk.Rpc.define({
        id: "voice",
        methods: {
          ensure: {
            input: {
              type: "object",
              properties: { force: { type: "boolean" } },
            },
            output: {
              type: "object",
              properties: {
                ok: { type: "boolean" },
                installed: { type: "boolean" },
                missing: { type: "array" },
                python: { type: "string" },
                error: { type: "string" },
              },
              required: ["ok"],
            },
          },
          transcribe: {
            input: {
              type: "object",
              properties: {
                language: { type: "string" },
                silence: { type: "number" },
                timeout: { type: "number" },
                engineMode: { type: "string" },
                contextBefore: { type: "string" },
                sessionID: { type: "string" },
              },
            },
            output: {
              type: "object",
              properties: {
                text: { type: "string" },
                raw: { type: "string" },
                duration: { type: "number" },
                language: { type: "string" },
                code: { type: "string" },
                error: { type: "string" },
                backend: { type: "string" },
              },
              required: ["text"],
            },
          },
          correct: {
            input: {
              type: "object",
              properties: {
                text: { type: "string" },
                sessionID: { type: "string" },
                contextBefore: { type: "string" },
              },
              required: ["text"],
            },
            output: {
              type: "object",
              properties: { text: { type: "string" } },
              required: ["text"],
            },
          },
          stop: {
            input: { type: "object", properties: { sessionID: { type: "string" } } },
            output: {
              type: "object",
              properties: { ok: { type: "boolean" } },
              required: ["ok"],
            },
          },
          status: {
            input: { type: "object", properties: {} },
            output: {
              type: "object",
              properties: {
                recording: { type: "boolean" },
                phase: { type: "string" },
                sessions: { type: "object" },
                details: { type: "object" },
              },
              required: ["recording"],
            },
          },
        },
        events: {},
      })
    : undefined;

function build() {
  if (!gui || typeof gui.Plugin?.define !== "function") {
    return { setup() {} };
  }

  return gui.Plugin.define({
    i18n: messages,

    setup(ctx) {
      const isArabicLocale = () => {
        try {
          const loc = String(ctx.locale?.locale?.() ?? navigator.language ?? "").toLowerCase();
          return loc.startsWith("ar");
        } catch {
          return true;
        }
      };

      const t = (key) => {
        try {
          const value = ctx.t(key);
          if (typeof value === "string" && value && value !== key) return value;
        } catch {
          /* fallback below */
        }
        const dict = isArabicLocale() ? messages.ar : messages.en;
        return dict[key] ?? messages.en[key] ?? key;
      };

      if (gui.Style) {
        try {
          ctx.add(gui.Style, VOICE_STUDIO_CSS);
        } catch {
          /* style injection optional */
        }
      }

      const [statuses, setStatuses] = signals.createSignal({});
      const [prefs, setPrefsSignal] = signals.createSignal(loadPrefs());
      const [undoMapVersion, setUndoMapVersion] = signals.createSignal(0);
      const localStates = new Map();
      const lastUndoBySession = new Map(); // sessionID -> { beforeText }
      const readyChimedSessions = new Set();

      const updatePrefs = (patch) => {
        const next = { ...prefs(), ...patch };
        setPrefsSignal(next);
        savePrefs(next);
      };

      const idOf = (session) => session?.id ?? "default";
      const entryByID = (id) =>
        statuses()[id] ?? { phase: "idle", note: "", ready: false, rms: 0, elapsed: 0, partial: "", engineMode: prefs().engineMode };
      const statusByID = (id) => entryByID(id).phase ?? "idle";
      const noteByID = (id) => entryByID(id).note ?? "";

      const patchStatus = (id, patch) => {
        setStatuses((prev) => ({
          ...prev,
          [id]: {
            phase: "idle",
            note: "",
            ready: false,
            rms: 0,
            elapsed: 0,
            partial: "",
            engineMode: prefs().engineMode,
            ...(prev[id] ?? {}),
            ...patch,
          },
        }));
      };

      const phaseOf = (session) => statusByID(idOf(session));
      const noteOf = (session) => noteByID(idOf(session));
      const setPhase = (session, value) => patchStatus(idOf(session), { phase: value });
      const setNote = (session, value) => patchStatus(idOf(session), { note: value });

      const localOf = (session) => {
        const id = idOf(session);
        let local = localStates.get(id);
        if (!local) {
          local = { busy: false, cancelRequested: false, timer: undefined };
          localStates.set(id, local);
        }
        return local;
      };

      let depsReady = false;
      /** @type {ReturnType<typeof setTimeout> | undefined} */
      let statusTimer;
      let disposed = false;

      const currentSession = () => {
        try {
          return ctx.sessions?.current?.();
        } catch {
          return undefined;
        }
      };

      const currentSessionID = () => currentSession()?.id;

      const activeTabKey = () => {
        try {
          return ctx.tabs?.list?.().find((tab) => tab.active)?.key;
        } catch {
          return undefined;
        }
      };

      const flash = (session, text) => {
        setNote(session, text);
        const local = localOf(session);
        if (local.timer) clearTimeout(local.timer);
        local.timer = setTimeout(() => setNote(session, ""), 4500);
      };

      // -------------------------------------------------------------------
      // Per-Session Native Ghost Preview Bar inside [data-session-composer-dock]
      // -------------------------------------------------------------------
      let ghostBarEl = null;

      const removeGhostBar = () => {
        if (ghostBarEl && ghostBarEl.parentNode) {
          ghostBarEl.parentNode.removeChild(ghostBarEl);
        }
        ghostBarEl = null;
      };

      const renderGhostBarForCurrentSession = () => {
        if (typeof document === "undefined") return;
        const activeSid = currentSessionID() ?? "default";
        const st = entryByID(activeSid);
        const phase = st.phase;

        // STRICT PER-SESSION ISOLATION: only display when THIS active tab's
        // session is recording or processing!
        if (phase !== "recording" && phase !== "processing") {
          removeGhostBar();
          return;
        }

        // Locate the full-width container directly above this session's input box!
        // `[data-component="session-plugin-pills"]` sits inside the header row (`Kz`),
        // whose parent is the full-width `above` stack right over the prompt box.
        const pillsEl = document.querySelector('[data-component="session-plugin-pills"]');
        const pillsRow = pillsEl?.parentElement;
        const dock =
          pillsRow?.parentElement ||
          document.querySelector("[data-session-composer-dock] > div") ||
          document.querySelector("[data-session-composer-dock]") ||
          pillsRow;
        if (!dock) {
          removeGhostBar();
          return;
        }

        if (!ghostBarEl || !dock.contains(ghostBarEl)) {
          removeGhostBar();
          const bar = document.createElement("div");
          bar.setAttribute("data-voice-ghost-bar", "true");
          bar.innerHTML = `
            <div class="vp-meta">
              <div class="vp-vu" aria-hidden="true">
                <span></span><span></span><span></span><span></span><span></span>
              </div>
              <span class="vp-timer">0:00</span>
              <span class="vp-badge">HYBRID</span>
            </div>
            <span class="vp-ghost-text" dir="auto"></span>
            <button type="button" class="vp-stop-btn"></button>
          `;
          const btn = bar.querySelector(".vp-stop-btn");
          if (btn) {
            btn.addEventListener("click", (ev) => {
              ev.preventDefault();
              ev.stopPropagation();
              const cur = currentSession();
              if (cur) void dictate(cur);
            });
          }
          // Place right below the pills row (directly touching the top of the prompt input box!)
          if (pillsRow && pillsRow.parentElement === dock && pillsRow.nextSibling) {
            dock.insertBefore(bar, pillsRow.nextSibling);
          } else {
            dock.appendChild(bar);
          }
          ghostBarEl = bar;
        }

        ghostBarEl.setAttribute("data-phase", phase);
        const bars = ghostBarEl.querySelectorAll(".vp-vu span");
        const level = Math.max(0, Math.min(1, Number(st.rms) || 0));
        const weights = [0.45, 0.8, 1.0, 0.75, 0.5];
        bars.forEach((b, idx) => {
          if (phase === "recording") {
            const h = Math.round(4 + level * 12 * weights[idx]);
            b.style.height = `${h}px`;
          } else {
            b.style.height = "";
          }
        });

        const timerEl = ghostBarEl.querySelector(".vp-timer");
        if (timerEl) timerEl.textContent = formatSecs(st.elapsed);

        const badgeEl = ghostBarEl.querySelector(".vp-badge");
        if (badgeEl) {
          const em = st.engineMode || prefs().engineMode;
          badgeEl.textContent = em === "whisper" ? "LOCAL AI" : em === "google" ? "CLOUD" : "HYBRID";
        }

        const textEl = ghostBarEl.querySelector(".vp-ghost-text");
        if (textEl) {
          const partial = (st.partial || "").trim();
          if (phase === "processing") {
            textEl.setAttribute("data-has-partial", partial ? "true" : "false");
            textEl.textContent = partial
              ? `✨ ${t("voice.polishingPrefix")} ${partial}`
              : `✨ ${t("voice.processing")}`;
          } else if (!st.ready) {
            textEl.setAttribute("data-has-partial", "false");
            textEl.textContent = t("voice.warmingMic");
          } else if (partial) {
            textEl.setAttribute("data-has-partial", "true");
            textEl.textContent = partial;
            textEl.scrollTop = textEl.scrollHeight;
          } else {
            textEl.setAttribute("data-has-partial", "false");
            textEl.textContent = t("voice.listeningPlaceholder");
          }
        }

        const stopBtn = ghostBarEl.querySelector(".vp-stop-btn");
        if (stopBtn) {
          stopBtn.style.display = phase === "recording" ? "" : "none";
          stopBtn.textContent = t("voice.recording");
        }
      };

      const triggerAutoSubmitIfEnabled = () => {
        if (!prefs().autoSend || typeof document === "undefined") return;
        setTimeout(() => {
          try {
            const dock = document.querySelector("[data-session-composer-dock]");
            if (!dock) return;
            const submitBtn =
              dock.querySelector('button[type="submit"]:not([disabled])') ||
              dock.querySelector('button[data-action="submit"]:not([disabled])');
            if (submitBtn instanceof HTMLElement) {
              submitBtn.click();
            }
          } catch {
            /* fallback: leave text safely in composer */
          }
        }, 80);
      };

      const undoLastDictation = (session) => {
        const sid = idOf(session ?? currentSession());
        const saved = lastUndoBySession.get(sid);
        const comp = ctx.screen?.current?.()?.composer;
        if (!saved || !comp || typeof comp.setText !== "function") return;
        comp.setText(saved.beforeText);
        comp.focus?.();
        lastUndoBySession.delete(sid);
        setUndoMapVersion((v) => v + 1);
        flash(session ?? currentSession(), t("voice.undone"));
      };

      const dictate = async (session) => {
        if (!Voice) {
          flash(session, "Voice: RPC unavailable");
          return;
        }

        const targetSession = session ?? currentSession();
        const local = localOf(targetSession);
        const view = () => phaseOf(targetSession);
        const sid = typeof targetSession?.id === "string" ? targetSession.id : undefined;

        if (local.busy) {
          if (view() === "setup") {
            local.cancelRequested = true;
            flash(targetSession, t("voice.cancelled"));
            return;
          }
          if (view() === "processing") {
            return;
          }
          try {
            await ctx.client.rpc(Voice).stop({ sessionID: sid });
          } catch {
            /* already stopped */
          }
          setPhase(targetSession, "processing");
          renderGhostBarForCurrentSession();
          return;
        }

        if (view() === "recording") {
          try {
            await ctx.client.rpc(Voice).stop({ sessionID: sid });
            setPhase(targetSession, "processing");
            renderGhostBarForCurrentSession();
          } catch {
            /* already ended */
          }
          return;
        }

        if (view() === "processing") return;

        const composer = ctx.screen.current()?.composer;
        if (!composer) {
          flash(targetSession, t("voice.noComposer"));
          return;
        }
        const sessionID = targetSession?.id;
        const idKey = idOf(targetSession);

        let contextBefore = "";
        try {
          contextBefore = typeof composer.text === "function" ? composer.text() : "";
        } catch {
          contextBefore = "";
        }

        local.busy = true;
        local.cancelRequested = false;
        readyChimedSessions.delete(idKey);
        patchStatus(idKey, {
          phase: "setup",
          note: "",
          ready: false,
          rms: 0,
          elapsed: 0,
          partial: "",
          engineMode: prefs().engineMode,
        });

        try {
          const ready = await ctx.client.rpc(Voice).ensure({ force: !depsReady });
          depsReady = Boolean(ready?.ok);
          if (local.cancelRequested) {
            flash(targetSession, t("voice.cancelled"));
            return;
          }
          if (!ready?.ok) {
            flash(targetSession, ready?.error || t("voice.setup"));
            return;
          }

          const curPrefs = prefs();
          patchStatus(idKey, {
            phase: "recording",
            ready: false,
            rms: 0,
            elapsed: 0,
            partial: "",
            engineMode: curPrefs.engineMode,
          });
          renderGhostBarForCurrentSession();
          scheduleNextSync(120);

          const result = await ctx.client.rpc(Voice).transcribe({
            sessionID,
            language: curPrefs.language,
            engineMode: curPrefs.engineMode,
            contextBefore: contextBefore.slice(-200),
          });
          const text = typeof result?.text === "string" ? result.text.trim() : "";

          if (!text) {
            if (result?.code === "DEPENDENCY_ERROR") depsReady = false;
            flash(targetSession, result?.error || t("voice.noSpeech"));
            return;
          }

          const userTab = activeTabKey();
          let targetTabKey;
          try {
            targetTabKey = ctx.tabs
              ?.list?.()
              .find((tab) => tab.session?.id === sessionID || tab.session?.key === targetSession?.key)?.key;
          } catch {
            targetTabKey = undefined;
          }
          if (targetTabKey && ctx.tabs?.focus && userTab !== targetTabKey) {
            ctx.tabs.focus(targetTabKey);
            for (let i = 0; i < 20 && currentSessionID() !== sessionID; i += 1) {
              await new Promise((resolve) => setTimeout(resolve, 50));
            }
          }

          const targetComposer = targetTabKey ? ctx.screen.current()?.composer : composer;
          if (!targetComposer) {
            flash(targetSession, t("voice.noComposer"));
            return;
          }

          let current = "";
          try {
            current = typeof targetComposer.text === "function" ? targetComposer.text() : "";
          } catch {
            current = "";
          }

          // Save snapshot for 1-click Undo!
          lastUndoBySession.set(idKey, { beforeText: current });
          setUndoMapVersion((v) => v + 1);

          const needsSpace = current.length > 0 && !/[\s\n]$/.test(current) && !/^[\s\n]/.test(text);
          targetComposer.insert(needsSpace ? ` ${text}` : text);
          targetComposer.focus();
          playCue("done", prefs().soundCues);

          if (userTab && userTab !== targetTabKey && ctx.tabs?.focus) {
            ctx.tabs.focus(userTab);
            flash(targetSession, t("voice.insertedElsewhere"));
          } else {
            triggerAutoSubmitIfEnabled();
          }
        } catch (error) {
          depsReady = false;
          flash(targetSession, `Voice: ${error?.message ?? String(error)}`);
        } finally {
          local.busy = false;
          local.cancelRequested = false;
          readyChimedSessions.delete(idKey);
          patchStatus(idKey, { phase: "idle", ready: false, rms: 0, elapsed: 0, partial: "" });
          renderGhostBarForCurrentSession();
        }
      };

      const anySessionActive = () => {
        for (const l of localStates.values()) {
          if (l.busy) return true;
        }
        const all = statuses();
        for (const k of Object.keys(all)) {
          if (all[k]?.phase && all[k].phase !== "idle") return true;
        }
        return false;
      };

      const scheduleNextSync = (ms) => {
        if (disposed) return;
        if (statusTimer) clearTimeout(statusTimer);
        statusTimer = setTimeout(() => void syncStatus(), ms);
      };

      const syncStatus = async () => {
        if (disposed || !Voice) return;
        try {
          const status = await ctx.client.rpc(Voice).status({});
          const sessions = status?.sessions ?? {};
          const details = status?.details ?? {};

          for (const [id, phase] of Object.entries(sessions)) {
            const d = details[id] ?? {};
            if (d.ready && !readyChimedSessions.has(id)) {
              readyChimedSessions.add(id);
              playCue("ready", prefs().soundCues);
            }
            const curPhase = statusByID(id);
            // Don't overwrite local "processing" state back to "recording" after Stop click
            const nextPhase = curPhase === "processing" && phase === "recording" ? "processing" : phase;
            patchStatus(id, {
              phase: nextPhase,
              ready: Boolean(d.ready),
              rms: Number(d.rms ?? 0),
              elapsed: Number(d.elapsed ?? 0),
              partial: String(d.partial ?? entryByID(id).partial ?? ""),
              engineMode: String(d.engineMode ?? prefs().engineMode),
            });
          }

          for (const id of Object.keys(statuses())) {
            if (!sessions[id] && !localStates.get(id)?.busy && statusByID(id) !== "idle") {
              patchStatus(id, { phase: "idle", ready: false, rms: 0, elapsed: 0, partial: "" });
            }
          }
          renderGhostBarForCurrentSession();
        } catch {
          /* server reloading */
        } finally {
          scheduleNextSync(anySessionActive() ? 200 : 1500);
        }
      };

      void syncStatus();

      // Re-evaluate ghost bar visibility immediately on tab / click / key switches
      const onUiSwitch = () => queueMicrotask(renderGhostBarForCurrentSession);
      if (typeof window !== "undefined") {
        window.addEventListener("focus", onUiSwitch);
        document.addEventListener("click", onUiSwitch, true);
      }

      // 1. Primary 1-Click Microphone Pill (per-session)
      try {
        ctx.add(gui.ComposerPill, {
          id: "mic",
          order: 10,
          show: (input) => {
            const session = input?.session ?? currentSession();
            const id = idOf(session);
            const st = entryByID(id);
            const pending = st.note;
            const current = st.phase;

            if (pending) {
              return {
                icon: "outline-hexagonal-warning",
                label: `⚠ ${pending}`,
                tone: "danger",
                title: pending,
                run: () => void dictate(session),
              };
            }
            if (current === "setup") {
              return {
                icon: "outline-rotate-clockwise",
                label: t("voice.setup"),
                tone: "warning",
                title: t("voice.setupHint"),
                run: () => void dictate(session),
              };
            }
            if (current === "recording") {
              const timer = formatSecs(st.elapsed);
              return {
                icon: "outline-audio",
                label: `● ${timer} ${t("voice.recording")}`,
                tone: "danger",
                title: st.partial || t("voice.listeningPlaceholder"),
                run: () => void dictate(session),
              };
            }
            if (current === "processing") {
              return {
                icon: "outline-rotate-clockwise",
                label: `✨ ${t("voice.processing")}`,
                tone: "warning",
                title: st.partial || t("voice.processing"),
                run: () => void dictate(session),
              };
            }
            return {
              icon: "outline-audio",
              label: t("voice.label"),
              title: t("voice.hint"),
              run: () => void dictate(session),
            };
          },
        });
      } catch (error) {
        console.error("[opencode-voice-prompt] composer pill failed:", error);
      }

      // 2. Companion Studio Settings & Undo Pill (native OpenCode rows menu, per-session)
      try {
        ctx.add(gui.ComposerPill, {
          id: "mic-studio",
          order: 11,
          show: (input) => {
            const session = input?.session ?? currentSession();
            const sid = idOf(session);
            void undoMapVersion(); // subscribe reactively to undo state
            const p = prefs();
            const hasUndo = lastUndoBySession.has(sid);
            const engShort = p.engineMode === "whisper" ? "Local" : p.engineMode === "google" ? "Cloud" : "Hybrid";
            const langShort = p.language === "en-US" ? "EN" : p.language === "auto" ? "Auto" : "AR+EN";
            const ar = isArabicLocale();

            return {
              label: `${engShort} · ${langShort}${p.autoSend ? " 🚀" : ""}`,
              title: ar ? "إعدادات الإملاء الصوتي الذكي" : "Voice Studio Settings",
              rows: [
                {
                  icon: "outline-audio",
                  tone: p.engineMode === "hybrid" ? "success" : undefined,
                  label: ar ? "⚡ هجين (بث حي + احتياط محلي أوفلاين)" : "⚡ Hybrid (Live + Local Offline Fallback)",
                  detail: p.engineMode === "hybrid" ? "✓" : "",
                  run: () => updatePrefs({ engineMode: "hybrid" }),
                },
                {
                  icon: "outline-audio",
                  tone: p.engineMode === "whisper" ? "success" : undefined,
                  label: ar ? "🖥 محلي أوفلاين (Whisper حسب عتاد الجهاز)" : "🖥 Local Offline (Auto GPU/CPU Whisper)",
                  detail: p.engineMode === "whisper" ? "✓" : "",
                  run: () => updatePrefs({ engineMode: "whisper" }),
                },
                {
                  icon: "outline-audio",
                  tone: p.engineMode === "google" ? "success" : undefined,
                  label: ar ? "☁ سحابي سريع (Google STT)" : "☁ Fast Cloud (Google STT)",
                  detail: p.engineMode === "google" ? "✓" : "",
                  run: () => updatePrefs({ engineMode: "google" }),
                },
                {
                  label: ar ? "🇸🇦 عربي + مصطلحات English تلقائياً" : "🇸🇦 Arabic + English Tech Terms",
                  detail: p.language === "ar-SA" ? "✓" : "",
                  run: () => updatePrefs({ language: "ar-SA" }),
                },
                {
                  label: ar ? "🇺🇸 English فقط" : "🇺🇸 English Only",
                  detail: p.language === "en-US" ? "✓" : "",
                  run: () => updatePrefs({ language: "en-US" }),
                },
                {
                  label: ar
                    ? `🚀 إرسال فوري بعد الإملاء (${p.autoSend ? "مفعّل" : "معطّل"})`
                    : `🚀 Auto-send after dictation (${p.autoSend ? "ON" : "OFF"})`,
                  tone: p.autoSend ? "warning" : undefined,
                  detail: p.autoSend ? "ON" : "OFF",
                  run: () => updatePrefs({ autoSend: !p.autoSend }),
                },
                {
                  label: ar
                    ? `🔔 نغمة جاهزية المايك (${p.soundCues ? "مفعّلة" : "معطّلة"})`
                    : `🔔 Mic ready chime (${p.soundCues ? "ON" : "OFF"})`,
                  detail: p.soundCues ? "ON" : "OFF",
                  run: () => updatePrefs({ soundCues: !p.soundCues }),
                },
                {
                  icon: "outline-rotate-clockwise",
                  label: ar ? "↩ التراجع عن آخر إملاء (Undo)" : "↩ Undo last dictation",
                  tone: hasUndo ? "warning" : undefined,
                  detail: hasUndo ? "Ctrl+Z" : "",
                  run: hasUndo ? () => undoLastDictation(session) : undefined,
                },
              ],
            };
          },
        });
      } catch (error) {
        console.error("[opencode-voice-prompt] studio menu pill failed:", error);
      }

      try {
        ctx.add(gui.Command, () => ({
          id: "dictate",
          title: t("voice.command"),
          description: t("voice.command.description"),
          keywords: "voice mic microphone dictation transcribe speech صوت إملاء",
          section: "prompt",
          bind: "mod+alt+a",
          slash: { name: "voice" },
          editable: true,
          run: () => void dictate(),
        }));
      } catch (error) {
        console.error("[opencode-voice-prompt] command failed:", error);
      }

      return () => {
        disposed = true;
        if (statusTimer) clearTimeout(statusTimer);
        if (typeof window !== "undefined") {
          window.removeEventListener("focus", onUiSwitch);
          document.removeEventListener("click", onUiSwitch, true);
        }
        removeGhostBar();
        for (const local of localStates.values()) {
          if (local.timer) clearTimeout(local.timer);
        }
        for (const [id, local] of localStates) {
          if (local.busy && Voice) {
            try {
              void ctx.client.rpc(Voice).stop({ sessionID: id === "default" ? undefined : id });
            } catch {
              /* unloading */
            }
          }
        }
      };
    },
  });
}

const plugin = build();
module.exports = plugin;
module.exports.default = plugin;
