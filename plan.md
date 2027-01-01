# Read My Book — Android implementation plan

This is the technical source of truth for the Android app. [`APPplan.md`](APPplan.md) is the user-review roadmap. The app is the React Native project at the workspace root; [`RMB/`](RMB/) remains the separate existing website.

**If implementation and this plan disagree:** stop, decide which is correct, update this plan, then change code. Do not silently expand scope.

## 1. Product and hard boundaries

**Product:** an offline Android reading app that imports local books, creates and reuses Neutts Mini 1 voice clones on-device, reads extracted library text aloud, and highlights the current sentence.

- **Android only**, minimum Android 11 / API 30. Android 16 / API 36 is a mandatory compatibility target. Compile/target the newest stable SDK available at release; do not lower current React Native/native dependencies just to widen support to older Android.
- The final deliverable is an **installable APK**. Signing keys remain outside Git.
- The app has **no backend, hosted frontend, external APIs, account, cloud sync, network-dependent content, or online OCR/TTS**.
- React Native JavaScript is bundled into the APK. Metro is used only during development; the installed APK must not require it.
- Disable Neutts telemetry in the native build and verify that the release APK sends no network traffic. Do not grant the release app Internet permission unless the user changes this boundary.
- The app must have the **same visual theme as the existing website**: use the real design tokens and assets in `RMB/app/globals.css`, `RMB/docs/design.md`, and the website screenshots. Reuse the mobile layout, not the desktop layout. No replacement artwork or redesign without asking.
- Preserve the three Neutts Mini 1 base model artifacts byte-for-byte. Clone data and profiles are separate from these base artifacts.
- Supported text languages: English, French, German, Spanish, Portuguese, Italian, Korean, Chinese and Japanese. Use the language codes and text processing rules supported by the official runtime. Voice quality is strongest in the language of its recording; cross-language use may be less reliable.
- Supported first-release files: **EPUB, TXT, MD, PDF and DOCX**. **Images/OCR are deferred** to a later build because of added processing, model/library size, memory and battery cost.

## 2. Scope and priorities

| Priority | Scope |
|---|---|
| **P0** | Android shell; exact website theme/mobile layout; local library; TXT and MD; Neutts runtime proof; local synthesis/playback; sentence highlighting; resume; offline sample; APK build path |
| **P1** | EPUB, PDF and DOCX; Voice Library with reusable `.mtv` clones; voice creation UI/consent; audio cache; chapter navigation; all nine languages including Japanese dictionary; accessibility and complete settings |
| **Later** | Image import/OCR, additional features not listed here |
| **Out of scope** | Any backend/API, sign-in/sync, network services, image OCR in this build, replacing/fine-tuning the base model, iOS, payments, social features, new desktop design |

## 3. Visual design and navigation

Use `RMB/docs/design.md` and the live website styles/assets under `RMB/` as the design source of truth. Match the web theme exactly: palette, typefaces, font weights, art, icons, borders, spacing, surfaces, themes, and component states. Reflow according to the existing mobile descriptions; do not make a new “Android/Material” visual theme.

Screens and navigation to retain:
- **Home:** site header/character, Continue Reading, choose-book action, voice selection, progress/reward summaries and active mini-player.
- **Library:** the website's mobile list treatment and existing book actions.
- **Reader:** current sentence highlight, reading typography, chapter controls and player.
- **Rewards:** existing Rewards/Achievements two-tab structure.
- **Settings:** existing organization for profile, voice, playback, text, theme and accessibility.
- **Bottom navigation:** Home, Library, Rewards, Settings.

Use native Android behavior only for platform mechanics: system back, safe areas, document picker, permissions, audio focus and TalkBack semantics. Preserve the visual identity. If the required artwork is missing or unclear, ask the user before drawing or sourcing a replacement.

## 4. Neutts Mini 1 — verified capability and implementation

### 4.1 Officially documented capabilities

The official Neuphonic `neutts` package/runtime documentation (checked 30 Dec 2026) documents:
- An Android runtime built as an AAR/native C library for **64-bit ARM (`arm64-v8a`)**, plus JNI integration.
- On-device voice cloning from a short audio recording and its exact transcript.
- A saved `.mtv` voice file that can later be reopened and used like a built-in voice. The voice encoder is needed to **create** a clone; it is not needed to reopen an existing `.mtv` voice.
- Streaming synthesis, word timings and all nine supported languages listed in section 1.
- Japanese requires a separate dictionary of about **107 MB**.

This confirms the voice-library idea is technically supported. It does **not** mean we have built or tested the Android integration yet.

Sources: [Neutts package docs](https://pypi.org/project/neutts/), [Android runtime guide](https://github.com/neuphonic/neutts/blob/main/runtime/README.md#phones), [Mini 1 model card](https://huggingface.co/neuphonic/neutts-mini-1).

### 4.2 Fixed artifacts and path

The three model files have been moved unchanged to `Neuphonic Neutt mini 1/` at the workspace root, outside the website:
- `neutts-backbone-q8_0.gguf`
- `neutts-decoder-q8_0.gguf`
- `neutts-voice-encoder-q8_0.gguf`

Their SHA-256 hashes and sizes are recorded in `model-assets.sha256.txt`; before/after hashes matched. Do not quantize, overwrite, fine-tune or merge anything into these base files.

The Android runtime repository/build supplies the C library/AAR, headers, runtime data and native Android build process. Do not use a generic “GGUF loader” or substitute another model. The official build requires Android NDK r28+, Android SDK/platform, JDK, CMake 3.20+, a C/C++ toolchain, `make`, `curl`, `zip`, `unzip` and Python 3; target `arm64-v8a`. Validate 16 KB memory-page compatibility for every packaged native `.so` (including Neutts and React Native native dependencies), which is required for forward-compatible Android 16 devices.

### 4.3 Reusable local Voice Library

A voice clone is made from the user's own or explicitly authorized recording plus the exact transcript. Recommended input from official docs: clean mono speech, roughly 5–8 seconds (up to 20 seconds is documented).

Creation and use:
1. Ask for explicit recording/voice-use consent before recording or importing a reference.
2. Convert/prepare audio as required by the official native API and create the voice with `neutts_voice_create` using the voice encoder.
3. Save the resulting `.mtv` under app-private local storage.
4. Store metadata locally: stable voice ID, display name, language, exact prompt transcript, creation time, consent status, and `.mtv` path. Never put book text or voice data in logs.
5. For synthesis, open the saved `.mtv` with the matching transcript/language through `neutts_voice_open`, then synthesize extracted text. This makes the saved voice reusable across books and later app sessions.
6. Let the user preview, rename, delete, and select clones. Deleting a voice removes its `.mtv`, metadata and any voice-specific cached audio. Keep the source recording only if the user explicitly opts in; otherwise delete it after successful clone creation.
7. Do not offer impersonation or clone a voice without permission.

Run inference off the UI thread. Keep one model open while useful, but release it under memory pressure. Build streaming support if the native API works reliably through the bridge; otherwise synthesize sentence-sized chunks.

**Do not promise emotion or arbitrary pitch/style controls.** Mini 1's verified feature set supports voice selection/cloning and synthesis, but this plan only exposes controls confirmed by the Android C API. Playback speed and volume can be native audio-player controls, separate from model customization.

### 4.4 All nine languages and size

Bundle/use language processing for `en`, `fr`, `de`, `es`, `pt`, `it`, `ko`, `zh`, `ja`. Include the official Japanese dictionary because the app must support Japanese. The model files already total roughly 128 MB in this workspace; Japanese adds about 107 MB, before native libraries, the APK and other app assets. **Include the Japanese dictionary for now.** Measure the actual release APK and installed footprint. At final tester review, revisit whether it is worth keeping; removing it may mean Japanese is no longer supported, so ask the user before changing that scope.

### 4.5 License, attribution and no-network rule

The model is under the **NeuTTS Open License 1.1**, with redistribution conditions and a commercial-use threshold. Include the license and third-party notices in the APK/app documentation and review terms before publishing or commercial distribution. The Hugging Face model page is gated by model terms even though local model files already exist.

The official runtime reports anonymous usage counts by default. Compile it with telemetry disabled (official build option `NEUTTS_TELEMETRY_DEFAULT=-1`) and verify behavior from a release APK. Also remove/avoid the Android Internet permission in release if no chosen package requires it. No API/server fallback is allowed.

### 4.6 RAM, battery and thermal limits

- Keep exactly one Neutts model instance open and run one inference at a time.
- Synthesize/stream the current sentence only. Queue at most one sentence ahead; do not generate audio while paused or while the app is idle.
- Create a clone only when playback is stopped; free the voice-encoder/transient buffers after writing `.mtv`. Reopening `.mtv` voices must not load the encoder.
- Process books page/chunk-wise; never hold whole book copies or a whole chapter's generated waveform in memory.
- Cap local audio cache at 200 MB with least-recently-used eviction. Keep clone files in app-private storage and avoid retaining raw recordings unless the user opts in.
- Start with a conservative two-thread synthesis cap; benchmark one/two/four threads on target devices. Raise only if measured latency needs it and thermals remain safe. Stop prefetch and reduce work under Android thermal/memory pressure.
- Initial measurable budget on a reference 6 GB arm64 phone: total app RSS at or under 512 MB during normal reading and at or under 640 MB during clone creation. These are targets to validate, not current measurements. No OOMs or sustained thermal throttling; optimize before release if a budget is exceeded.
- Profile cold load, 30-minute continuous read-aloud, repeated cloning, all languages, cache growth, battery draw and thermal state on Android 11/API30, Android 16/API36 and latest stable Android, including a lower-memory phone.

## 5. Technology and app structure

| Layer | Decision |
|---|---|
| UI | React Native 0.89.1 + TypeScript, at workspace root |
| Native voice | Official Neutts Android AAR/C library + Kotlin/JNI bridge; compile for arm64-v8a |
| Local library/progress/voice metadata | SQLite via the installed native adapter; voice/model/audio files in app-private storage |
| File access | Android system document picker / Storage Access Framework; no broad storage permission |
| TXT/MD | Local text decoding; Markdown formatting stripped safely for speech while preserving readable content |
| EPUB/DOCX | Local bounded archive/XML/text extraction; reject malformed/oversized archives and DRM-protected books clearly |
| PDF | Local text-layer extraction; choose/test an Android-native text extractor before shipping PDF support; scanned-image OCR remains out of scope |
| Audio | Installed React Native audio player; verify background/audio-focus behavior on Android |
| Tests | Jest + React Native Testing Library, native integration tests and real-device checks |
| Delivery | Debug APK for development; release-signed APK for delivery, signing material stored outside Git |

React Native owns UI/navigation/data orchestration; Kotlin/JNI owns model load, clone creation, voice open, synthesis, stream/cancel and resource cleanup. Use a typed bridge so UI code is not tied to C functions. No browser APIs, Next.js routes, server actions or web fallback belong in the mobile app.

## 6. Architecture and data flow

```text
Bundled React Native app (APK; no runtime JS server)
  ├─ existing website-matched Android screens
  ├─ file import/extract → local book/chapter/sentence records
  ├─ local SQLite: library, progress, preferences, voice metadata
  ├─ Voice Library UI → selected reusable .mtv + transcript/language
  └─ typed VoiceEngine bridge
       └─ Kotlin/JNI → official Neutts C/AAR runtime
            ├─ unchanged backbone + decoder
            ├─ encoder used only when creating a clone
            ├─ local .mtv opened for later synthesis
            └─ local audio chunks/files returned to player

App-private files: model assets, Japanese dictionary, .mtv clones,
optional retained recording, imported books as needed, and audio cache.
```

No book, extracted text, recording, clone, audio or metadata is sent off-device. Turn off OS cloud backup for these private files unless the user later asks for a local/export backup flow. Ensure telemetry is compiled out/disabled. The release app must still start, read books and synthesize audio with airplane mode enabled.

### Main flow
1. User picks EPUB/TXT/MD/PDF/DOCX through Android document picker.
2. Importer validates size/format and extracts text locally with progress and cancellation.
3. Extracted book is saved in local library and split into stable sentence IDs.
4. User chooses a built-in or saved cloned voice. For a clone, open `.mtv` plus its original transcript/language.
5. Generate sentence audio locally, cache it, play it, highlight the corresponding sentence and save progress.
6. User can close/reopen the app, select the same voice and continue reading offline.

## 7. File extraction and reader rules

| Format | Local handling | Acceptance notes |
|---|---|---|
| TXT | Decode locally, split into paragraphs/chapters | UTF-8/BOM and encoding errors handled |
| MD | Parse Markdown locally into readable text/headings | Do not speak markup markers; keep links/code handling explicit |
| EPUB | Parse container, OPF, spine and content documents from bounded archive | Reject DRM clearly; preserve chapter order |
| PDF | Extract selectable text locally by page | Handle columns, headers/footers, password-protected and textless scans clearly; no image OCR in this build |
| DOCX | Parse OOXML from bounded archive | Preserve headings/paragraphs; guard zip expansion and malformed files |
| Images | **Later only** | No OCR or image extraction in current scope |

Every imported item has stable book/chapter/sentence IDs and an editable title. Text cleanup must avoid silently changing meaning. Manual scrolling pauses auto-follow; selecting a sentence starts there. Save position after sentence playback and when pausing/backgrounding.

## 8. Playback and cache

- Use the selected built-in or `.mtv` voice for text from the local library.
- Start with sentence-sized synthesis; use official streaming only if its Android bridge is stable and responsive.
- Model synthesis and file work never block the UI thread.
- Cancel pending generation on voice change, sentence jump or reader exit.
- Cache generated audio by text hash + base-model version + `.mtv`/voice identity + language + relevant settings.
- Cap cache at 200 MB with least-recently-used eviction. Cached replay must not re-synthesize. Deleting a book/voice offers proper related-cache cleanup.
- Use official word timings if exposed by the Android runtime; sentence highlight is still the baseline acceptance check.
- Respect Android audio focus, app backgrounding, route changes and process death; expose visible model-loading/synthesis/error states.

## 9. Privacy and storage

- App-private storage only for books, extracted text, voice files, optional recordings, preferences, progress and audio.
- No analytics, telemetry, APIs, ads, login or sync. Verify release network silence.
- No background microphone recording. Request microphone permission only after the user chooses to record; show purpose, allow review/cancel, record consent and delete data on request.
- `.mtv` clones and transcripts are private voice data. Do not log them. Provide individual deletion and “delete all local data.”
- Set Android backup rules so books/clones/model files are not uploaded by OS backup by default.
- Do not claim third-party or stock voices are ours; include license and attribution notices.

## 10. Phases and exit checks

### Phase 0 — exact assets, license and toolchain
- [ ] Verify model names, sizes and SHA-256; inspect applicable license/third-party notices.
- [ ] Ask before moving the folder from `RMB/` to app root.
- [ ] Install/configure SDK, NDK r28+, CMake and compatible JDK; build the official Android runtime.
- [ ] Build with telemetry disabled and verify arm64-v8a artifacts.
- [ ] Include/check Japanese dictionary and assess APK size.

**Exit:** official runtime builds locally and all nine language assets are present; original model hashes remain unchanged.

### Phase 1 — physical-device Neutts proof
- [ ] Load model and speak with a built-in voice.
- [ ] Record/import a permitted 5–8 second sample; clone to `.mtv`.
- [ ] Close/reopen voice from `.mtv`; reuse it on new text and after app restart.
- [ ] Test all nine language paths, including Japanese dictionary.
- [ ] Measure latency, RAM, thermal behavior, cancellation, audio streaming and offline/no-network behavior on Android 11/API30 baseline, Android 16/API36 and latest stable arm64 devices, including a lower-memory phone.
- [ ] Verify RSS budgets, 30-minute playback thermals, clone-creation peak memory, bounded audio cache and 16 KB native page-size compatibility.

**Exit:** a saved clone can speak new text from a local file, is reusable after restart, and network monitoring shows no traffic.

### Phase 2 — web-theme-matched mobile UI
- [ ] Port existing mobile screens/navigation and exact theme/assets from `RMB/`.
- [ ] Implement loading, empty, error, disabled, selected and accessibility states.
- [ ] Compare phone screenshots with existing website mobile references.

**Exit:** theme/layout parity is reviewed, all primary routes work, Android back and TalkBack are usable.

### Phase 3 — local files and reading
- [ ] TXT and MD, then EPUB, PDF and DOCX extract locally.
- [ ] Save local library, chapters, sentence IDs and progress in SQLite.
- [ ] Support title edit, delete, resume and offline use.

**Exit:** fixture matrix passes for all five formats; restart resumes books and no network is used.

### Phase 4 — voice library and integrated reader
- [ ] Add consent-driven clone creation and Voice Library management.
- [ ] Reuse saved `.mtv` files with original transcript/language.
- [ ] Connect sentence synthesis, playback, highlighting, cache and cleanup.
- [ ] Keep base model hash checks and voice deletion tests.

**Exit:** create, save, reopen, select, use and delete clones; a clone reads multiple local books offline.

### Phase 5 — signed APK
- [ ] Test Android 11/API30 baseline, Android 16/API36 and latest stable Android on real arm64 phones; retain compile/target SDK at the newest stable release.
- [ ] Verify all packaged native libraries support 16 KB memory pages and validate APK alignment.
- [ ] Test install, update, storage pressure, restart, audio interruptions, large books and all languages.
- [ ] Confirm no Internet permission/network requests and no voice/book data in backups/logs.
- [ ] Include license/third-party notices, configure signing outside Git and build release APK.

**Exit:** signed APK installs and passes complete offline/device checks.

## 11. Test matrix

| Area | Must pass |
|---|---|
| Theme | Light/dark, fonts, artwork, layout and component states match website mobile references |
| Android versions | Android 11/API30 baseline, Android 16/API36 and latest stable release; arm64-v8a |
| Native compatibility | All packaged `.so` libraries support 16 KB memory pages; APK alignment validation passes |
| Languages | en, fr, de, es, pt, it, ko, zh and ja; Japanese dictionary present |
| Voice clone | Permission/consent, poor recording errors, create `.mtv`, reopen/reuse, delete, restart and multiple books |
| Privacy | Airplane-mode install/use, telemetry off, no Internet permission/network traffic, no cloud backup/logs |
| Documents | EPUB, TXT, MD, text PDF, DOCX; empty/malformed/oversized/password-protected cases; images explicitly not supported |
| Reader/audio | Play/pause/resume, sentence skip, highlight, cache replay, app background, audio focus and process restart |
| APK | Debug and signed release install, asset availability, size, license/notice presence, no secret signing files in Git |

## 12. Risks and explicit gates

| Risk | Response |
|---|---|
| Android SDK/NDK/JDK missing or incompatible | Resolve toolchain before native model integration; do not fake a successful APK build |
| Android 16 native page-size/behavior changes | Build with supported current NDK, inspect every native library for 16 KB page support, and test on API36 plus newer stable Android |
| Large APK from model, encoder and Japanese dictionary | Measure real output; keep all nine languages unless user approves a change; discuss distribution constraints before release |
| Device RAM/heat/latency | Profile actual low-memory Android phones; native inference off UI thread, unload on pressure, set tested minimum device tier |
| PDF/EPUB/DOCX extraction edge cases | Prototype parsers locally; cap archive expansion; clearly reject unsupported scans/DRM/password files |
| Model license/redistribution terms | Include license/notices and ask whether APK is personal or distributed/commercial before final package |
| Clone rights or privacy | Explicit permission, local-only storage, default raw-recording deletion and user deletion controls |
| Theme drift | Compare each mobile screen to `RMB/` website styles/screenshots; ask when art is missing |

## 13. Current state and open decisions

Already installed: React Native 0.89.1; React Navigation; document picker; SQLite adapter; audio player; ZIP/XML helpers; testing library; Android SDK API 36/platform 37.2, build-tools 37, NDK 28.2, CMake 3.31.6 and ADB. The root starter UI has not yet been replaced. Lint, TypeScript, starter test and npm audit currently pass. No Android APK has been built yet, and RAM/thermal budgets have not been measured on a device.

Still ask the user before:
- Keeping or immediately deleting the raw recording after a clone is created (default proposal: delete it).
- Public/commercial APK distribution, because it affects license review and signing.
- Any new voice control or feature outside these boundaries.

## 14. Decision log

| Date | Decision | Reason |
|---|---|---|
| 30 Dec 2026 | React Native Android app at workspace root; website remains in `RMB/` | Keep website and native app separate |
| 30 Dec 2026 | Move fixed Neutts model assets to app root without changing bytes | User approved; before/after hashes match in `model-assets.sha256.txt` |
| 30 Dec 2026 | minSdk 30, target/compile SDK 37 in current scaffold; API36 is a required test target | Match Android 11+ boundary, require Android 16 compatibility and preserve newer SDK support |
| 30 Dec 2026 | Reuse exact website theme and existing mobile layout | User requires visual parity, not a redesign |
| 30 Dec 2026 | Android minimum API 30; target latest stable Android | User target is Android 11+ and current Android releases |
| 30 Dec 2026 | All nine Neutts Mini 1 languages; images/OCR deferred | Match model languages; defer expensive image text extraction |
| 30 Dec 2026 | Include Japanese dictionary provisionally; revisit after tester reviews | Preserve Japanese support now; final APK size/value can be evaluated with real testers |
| 30 Dec 2026 | Fully local, no app backend or APIs; telemetry disabled | User privacy/offline boundary |
| 30 Dec 2026 | Reusable clones stored as local `.mtv` files | Official runtime documents create/save/reopen flow |
| 30 Dec 2026 | APK is the delivery artifact | User's target output |
