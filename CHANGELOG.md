# Changelog

All notable changes to this project are documented here.

## 2.4.0 – 2026-12-14 (Studio Edition)

### Added
- **Full-Width Per-Session Ghost Preview Bar & VU Meter:** Shows live interim speech transcription above the composer with a 5-bar real-time audio level meter, live timer, and quick Stop control — strictly isolated per OpenCode session.
- **Voice Studio Pill (`Hybrid · AR+EN` / `Studio`):** Interactive selector next to the Voice button allowing one-click switching between **Hybrid (Google Live + Local Whisper)**, **Google Live**, and **Local Whisper**, plus **Language** (`Auto AR+EN`, `Arabic`, `English`), **Auto-Send**, and **1-Click Undo**.
- **Hardware Auto-Detection & Auto-Installer (`detect_hardware`, `pick_whisper_profile`):** Automatically inspects the user's GPU/VRAM (RTX/CUDA vs CPU-only) and installs missing Whisper packages when `whisper` mode is selected.
- **Pre-Roll Audio Ring Buffer (`LIVE_PRE_ROLL_CHUNKS = 10`) & `__STATUS_RECORDING__`:** Captures audio right before the stream-ready signal so the first words of speech are never clipped.
- **Voice Formatting Commands & Expanded Tech Dictionary:** Spoken commands like `سطر جديد` / `new line`, `فقرة جديدة` / `new paragraph`, and expanded Arabic-accented English tech term normalization.
- **Prompt Context Stitching (`EXISTING_PROMPT_CONTEXT`):** Sends existing composer text as context so phonetic/logical correction stitches seamlessly with what you already typed.
- **Web Audio Ready/Done Chimes:** Subtle audio cues when recording starts and finishes.

### Changed
- Reduced `NO_SPEECH_GIVE_UP` to `8.0 s` for faster feedback on muted microphones.

## 2.3.1 – 2026-12-07

### Fixed

- A thinking pause in the middle of a sentence no longer ends the dictation.
  The silence tolerated before the microphone is closed now grows with what
  has already been said (`PATIENCE_BASE`, `PATIENCE_PER_SECOND`,
  `PATIENCE_EXTRA_MAX`), instead of being a fixed 1.2 s on top of
  `silenceSeconds`. Measured before: 1.5, 2.0 and 2.5 s pauses kept the whole
  sentence, a 3.0 s pause sent only 2.08 s of 4 s of speech to the recognizer
  and the rest was never captured. After: 3.0 and 3.5 s pauses keep the whole
  sentence, and a long dictation tolerates 4.5 s (covered by
  `tests/test_patience.py`).
- A microphone that delivers nothing answers `NO_SPEECH` after 12 s of
  absolute silence (`NO_SPEECH_GIVE_UP`) instead of holding the user for the
  whole recording timeout (90 s by default). A muted Windows input device is
  the usual reason; `python scripts/engine.py --action doctor` lists the
  devices it would use.
- A contextual correction that drops a large part of the transcript (a
  summary, or a reply cut off after valid JSON) is rejected by
  `parseCorrection`, so half a sentence can no longer be inserted in place of
  the whole one.

## 2.3.0 — 2026-11-21

### Added

- Contextual correction step before insertion: fixes recognition/spelling
  mistakes using the sentence context without translating, changing the
  speaker's dialect, or adding content. English-origin words spoken with an
  Arabic accent are written in Latin script (`إنجلش` → `English`, `دوكر` →
  `Docker`). The speaker's words and dialect (Lebanese, Palestinian, Jordanian,
  Egyptian, …) are preserved. Correction uses only the host application's
  model API — the focused session's transient generation when a session is
  available, the experimental generate API otherwise. The correction step bundles
  no keys and contacts no third-party endpoint.
- New options `contextCorrection` (default `true`) and `correctionModel`, plus
  the `OPENCODE_VOICE_CORRECTION_MODEL` override. Any failure, empty or
  implausible reply falls back to the uncorrected transcription.
- Dependency-free `correction.mjs` with unit tests (`node --test`) run in
  CI alongside the Python suite, plus a `voice.correct` RPC hook for testing
  correction without opening the microphone.

### Fixed

- The recording watchdog now allows 40 s after the engine timeout (was 25 s,
  shorter than the 30 s recognizer timeout) and is stopped before the
  correction call, so a slow model cannot leave the RPC stuck.
- Session isolation: every session owns its recording state and its own
  microphone pill. Recording or transcribing in one session no longer makes the
  button in another session look busy, and dictated text stays in the session
  where the recording started instead of following the focused tab. The
  `status` RPC now reports per-session phases and `stop` accepts a `sessionID`.
- CI runs `node --test` without a path so the JavaScript suite also works on
  Node 22, where the explicit `tests` directory cannot be resolved; the minimum
  supported Node version is now 20.

## 2.2.0 — 2026-11-14

Full review pass: correctness, packaging, documentation and tests.

### Fixed

- **Term fixer no longer corrupts ordinary Arabic.** `جيت`, `بوش`, `رست`,
  `دارت` and `نست` are only rewritten when another confident technical term is
  nearby. «جيت على بالي» stays Arabic; «اعمل كوميت وبعدها بوش على جيت هاب»
  still becomes «اعمل commit وبعدها push على GitHub».
- **One interpreter for setup and recording.** The interpreter that passes the
  doctor probe is cached and reused by `transcribe`, so a Microsoft Store alias
  or broken shim can no longer make `ensure` succeed while recording fails.
- **PEP 668 systems work again.** When pip reports
  `externally-managed-environment`, the plugin creates a private venv under
  `~/.cache/opencode-voice-prompt/venv` and installs there. A venv failure now
  gives an actionable message instead of the raw pip `hint:` line.
- **Ubuntu without pip is handled.** Stock Ubuntu ships `python3` with neither
  pip nor `ensurepip`, so every `pip` command used to fail with a dead end. The
  plugin now treats `No module named pip` as a reason to build the private venv
  too, and tells you to install `python3-venv` when the OS blocks that.
- **Devices that reject blocking reads work.** Capture now uses the PortAudio
  callback API with a bounded queue, so WDM-KS inputs such as *Stereo Mix* (which
  answer `Blocking API not supported yet`) record normally instead of failing.
- **Doctor separates "missing" from "broken".** A package that is installed but
  cannot import — `sounddevice` without `libportaudio2` — is reported under
  `import_errors` with the PortAudio hint, instead of being listed as missing and
  triggering a pointless reinstall.
- **Faster text insertion.** Dead air is now trimmed from both ends before the
  upload, the default silence dropped from 2.2 s to 1.5 s, and the dependency
  check is cached between clicks instead of re-probing the interpreter every
  time. The pill also shows «Transcribing…» as soon as the microphone closes, so
  the wait is visible instead of looking like a frozen recorder.
- **The recording no longer stops at a mid-sentence pause.** When the silence
  reaches the configured window, the engine starts transcribing the audio
  collected so far in a background thread but keeps the microphone open. If
  speech resumes, that guess is discarded and recording continues; only if the
  speaker stays quiet is its text used as the final result. The required
  silence grows by 0.3 s after each discarded guess, and a guessed transcript
  that ends on a connector («و», «and», «the», «في» …) is treated as unfinished
  and given more time. With `silenceSeconds: 1.3` a 2-second pause is now
  tolerated, and a real ending still lands in ~2.5–3 s instead of ~3.5 s because
  the transcription already ran during the wait.
- **No more stuck recordings.** A watchdog kills a hung transcription after
  `timeoutSeconds + 25` seconds, and Google requests use
  `recognizer.operation_timeout = 30`.
- **Composer captured before recording.** Text is inserted into the session that
  was focused when the pill was clicked, and a separating space is added when
  the prompt already ends with a word.
- **Retries work.** `ensure` accepts `force`, every explicit click forces a fresh
  check, the failure cache is 30 seconds, the success cache is 5 minutes, and a
  dependency failure during `transcribe` invalidates it immediately.
- **Timeouts are reported as failures.** A killed child now exits with `-1`
  instead of being treated as a successful `0`.
- **No silent microphone access for agents.** The `voice_input` tool is
  registered only with `allowAgentRecording: true` and asks for permission on
  every call.
- **Cleanup and status.** Unloading the plugin kills an active recorder, the GUI
  polls `status` (so another window could see the recording at the time), and
  clicking the setup pill cancels setup. In 2.3.0 this became per-session: the
  pill only reflects its own session.
- **Icons and tones.** The pill uses a supported icon, so the red/warning tone is
  visible while recording or preparing.
- **Windows interpreter edge cases.** `python3` is always a candidate, and the
  Microsoft Store alias is detected with a clear error.
- **Audio input improvements.** Sample-rate fallback (48000 → 44100 → 32000 →
  16000), `inputDevice` option, real speech-chunk counting, and leading silence
  trimming before upload.
- **Custom fixes are reachable.** `fixes` and `autoFixTerms` are passed through
  to `engine.py --custom-fixes-json` / `--no-auto-fix`.
- **Packaging.** `@opencode/plugin` is pinned to `^2.3.0`, `legacy/` is included
  in the npm file list, and `.gitignore` covers venvs, tarballs and caches.

### Added

- `tests/test_fixer.py`, `tests/test_engine_cli.py` and `tests/test_endpointing.py`
- GitHub Actions CI on Ubuntu and Windows.
- A privacy/permissions section and accurate troubleshooting in the README.

## 2.1.1 — 2026-11-13

- `python3` fallback for macOS and Linux.
- Moved v1 floating-widget files to `legacy/`.
- Platform notes in the README.

## 2.1.0 — 2026-11-12

- Automatic installation of the Python audio libraries on first use (`ensure`).

## 2.0.0 — 2026-11-11

- Native plugin: in-app composer pill, `voice` RPC, `voice_input` tool.
- Removed the automatic floating widget from the startup path.
