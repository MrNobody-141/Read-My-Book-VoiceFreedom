# Read My Book — Android app plan

**This is the reviewable roadmap for the Android app.** The detailed implementation plan is in root [`plan.md`](plan.md). The React Native app lives at the workspace root; the existing website stays in [`RMB/`](RMB/). This roadmap is intentionally written so you can change scope before we build each phase.

## Product in one sentence

A fully offline Android reader that imports books, lets a user create and reuse local Neutts Mini 1 voices, and reads library text aloud while highlighting the current sentence.

## Hard boundaries

1. **Same theme as the website:** use the exact colors, typography, artwork, icons, components and light/dark theme from `RMB/`. Use the mobile layout described in `RMB/docs/design.md`; adapt layout for Android phones, not the visual identity.
2. **Android 11 and newer:** minimum Android 11 / API 30. Android 16 / API 36 is a mandatory test target; compile/target the newest stable SDK available at release so newer Android is not traded away to support older devices.
3. **No runtime server and no APIs:** no backend, hosted frontend, sign-in, cloud sync, OCR service or speech API. The final APK contains the React Native bundle and works offline. Metro is only a development tool, not a runtime dependency.
4. **Fixed base model:** keep the existing three Neutts Mini 1 GGUF files byte-for-byte unchanged. Voice clones are separate reusable files; they do not replace or fine-tune the base model.
5. **All Mini 1 languages:** English, French, German, Spanish, Portuguese, Italian, Korean, Chinese and Japanese.
6. **APK deliverable:** produce an installable Android APK. Keep signing keys outside Git.

## App and website layout

```text
Workspace root/                    React Native Android app
├── android/                        Native Android project and Neutts bridge
├── src/                            Screens, features, storage and theme
├── package.json                    Mobile dependencies
├── plan.md                         Detailed technical plan
├── APPplan.md                      This user-review plan
├── Neuphonic Neutt mini 1/         Fixed model assets; local, hash-verified
└── RMB/                            Existing website; keep it separate and unchanged
    ├── app/                        Website
    ├── app/globals.css             Website theme tokens/source
    └── docs/design.md              Mobile layouts and design specification
```

The model files are now in the workspace-root `Neuphonic Neutt mini 1/` folder. They were moved unchanged from `RMB/`, with matching pre/post-move SHA-256 hashes recorded in `model-assets.sha256.txt`.

## Existing web theme to reproduce

The mobile app must look like the website's mobile design, not like a separate Material-themed product:

- Same light and dark palette, typefaces, weights, spacing, surface/border treatment and icon style.
- Same character artwork, book covers, badges and other existing art where suitable.
- Same components, text labels and visual states wherever they appear in the web app.
- Use the **mobile** screen composition: Home, Library, Reader, Rewards/Achievements and Settings, with the existing bottom navigation and mini-player.
- Use `RMB/app/globals.css`, `RMB/docs/design.md`, and the website's screenshots as visual references. Android system bars, back navigation, file picker and accessibility behavior may be native; they must not change the app's visual identity.

If an artwork needed for exact parity is missing or unclear, pause and ask before inventing a replacement.

## RAM, battery and heat guardrails

The model must not be allowed to make the app feel heavy or keep the phone hot:

- Keep exactly one Neutts model instance open; run one inference at a time.
- Synthesize the current sentence (stream when stable), not a whole chapter/book. At most one sentence may be queued ahead; do no synthesis while paused.
- Create a clone only when playback is stopped; release encoder/transient buffers after the `.mtv` is saved. Reusing an `.mtv` must not load the encoder.
- Keep audio caching bounded (initial cap: 200 MB, least-recently-used eviction). Process documents page/chunk-wise instead of holding multiple full copies in RAM.
- Start with a conservative native thread cap and benchmark one/two/four threads. Only raise it when measured latency needs it and thermals stay safe.
- Initial measurable budget on a reference 6 GB arm64 phone: aim for total app RSS at or under 512 MB during normal reading and at or under 640 MB during clone creation. No OOMs or sustained thermal throttling. If this fails, optimize before release; do not solve it by dropping Android 16/newer support.
- Profile cold start, 30-minute continuous read-aloud, repeated clone creation, low-storage behavior and Android thermal status on Android 11, Android 16 and latest stable Android devices, including a lower-memory phone.

## Files and reading

### First release formats

- **TXT** — plain text.
- **MD** — Markdown; read the document text, not Markdown syntax markers.
- **EPUB** — local archive/manifest/spine extraction.
- **PDF** — extract the selectable text layer locally.
- **DOCX** — extract document text locally.
- **Images:** explicitly deferred to a later build. Do not add OCR or image-to-text now; it adds model/library size, memory, battery and processing cost.

All extraction and library storage stay on the phone. Show import progress, handle malformed/password-protected files clearly, and never upload book files.

### Reader behavior

- Save imported books and extracted text in the local library.
- Turn text into stable sentence units; synthesize the current sentence (or a small nearby unit) with the selected voice.
- Highlight the sentence being spoken, let the user tap a sentence to jump, and save the current position.
- Cache generated audio locally so replay does not run inference again.
- Continue working without a network connection after install.

## Voice creation and reusable voice library

The official Mini 1 documentation confirms this flow is supported:

1. The user deliberately records or selects a short reference clip and supplies the exact words spoken in it. Neuphonic recommends about **5–8 seconds** of clean speech.
2. On-device voice creation uses the Mini 1 voice encoder and writes a reusable `.mtv` voice file.
3. Store the `.mtv` file and its required transcript/language plus user-visible metadata in a local **Voice Library**.
4. Selecting a saved voice opens that `.mtv` for synthesis from any extracted library text. It can be reused; the voice encoder is needed to create a clone, not to reopen an already saved `.mtv`.
5. Let the user rename, preview, delete and manage saved voices. Store files in app-private storage; delete the original recording after clone creation unless the user explicitly chooses to keep it.
6. Clone only the user's own voice or a voice they have clear permission to use. Never support impersonation without permission.

Voice quality is best when the voice recording language matches the text language; cross-language synthesis is supported but may be less reliable. The Mini 1 docs do not establish emotion/style controls, so do not promise those. Playback speed/volume and saved voice choice are safe UI customizations; other controls need proof first.

## Model and APK size notes

- The three existing files are the fixed backbone, decoder and voice encoder. The encoder is required for voice cloning.
- The official runtime has an Android build path using its C library/AAR, JNI, Android NDK and arm64-v8a. This is native integration, not a JavaScript-only GGUF loader.
- Japanese requires an additional dictionary of about **107 MB**. **Include it for now** so Japanese is supported; during final tester review, we can decide whether to keep it. Removing it may mean dropping Japanese support, so that scope change must be reviewed explicitly.
- Official docs describe anonymous usage telemetry. To meet the no-API/no-network boundary, build the runtime with telemetry disabled and verify the release APK makes no network requests. The release manifest should not grant Internet access unless you explicitly change this boundary.
- Include the required model license and third-party notices in the APK/app documentation. The model uses the NeuTTS Open License 1.1; review redistribution/commercial terms before sharing the APK.

## Phases and your review points

| Phase | Work | Completion check | Ask you before proceeding when… |
|---|---|---|---|
| **0. Lock foundations** | Set Android min API 30, latest stable target SDK, install Android SDK/NDK/JDK; verify model hashes and license | Native build tools work and model assets are accounted for without altering them | Confirm whether the APK is private/personal or intended for distribution |
| **1. Neutts Android proof** | Build official Mini 1 Android runtime; turn telemetry off; test built-in voice, cloned voice, `.mtv` save/reopen, language selection and offline behavior | On Android 11/API30 baseline and Android 16/API36 arm64 devices, a saved clone reads a local sentence and can be reopened after app restart | If memory/latency/quality or language behavior needs a trade-off |
| **2. Theme-matched mobile shell** | Replace starter screen with website-matched Home, Library, Reader, Rewards and Settings; reuse assets and design tokens | Compare screenshots side by side against the website's mobile views; navigation and accessibility work | If an asset is missing or exact parity conflicts with Android behavior |
| **3. Local books** | Add TXT, MD, EPUB, PDF and DOCX import/extraction and a local database | Each format imports offline, survives restart and resumes at the saved sentence | If any format needs a platform library or has limitations |
| **4. Voice Library and reader** | Add clone recording/consent, `.mtv` storage, voice management, local synthesis, playback, sentence highlighting and audio cache | Create a voice once, save it, reopen it later, and use it to read several local books without network | Before adding any new voice controls not documented by Mini 1 |
| **5. APK release** | Add Japanese dictionary, disable telemetry/network access, verify notices, validate 16 KB native page-size compatibility, profile RAM/heat, test Android 11/API30, Android 16/API36 and latest stable Android, then build signed release APK | APK installs and passes the full offline/voice/file/performance suite on API30, API36 and latest stable; all native libraries meet Android 16 page-size requirements | Before signing/distributing; never put the keystore in the repo |

## Current setup status

- React Native **0.89.1** scaffold and dependencies are installed at workspace root; website remains under `RMB/`.
- Android Gradle config is set to min API 30, compile/target API 37 (current scaffold), and NDK 28.2; API36 and newer compatibility still requires real build/device validation.
- Website-matched mobile shell, Library, Reader foundation, and Performance Monitor are implemented; Rewards/Settings remain placeholders.
- TXT/Markdown import, sentence splitting, SQLite-backed library persistence (with laptop/Jest fallback), and reader progress are implemented in source; emulator/device validation is still pending.
- Root lint, TypeScript, Jest, and `npm audit` pass; `npm audit` reports zero vulnerabilities.
- **Model feasibility is now verified from official docs:** Neutts Mini 1 has an Android C/AAR runtime and local voice cloning; `.mtv` clones can be saved and reopened for later use.
- The three model files were moved unchanged to the workspace root; matching SHA-256 hashes and sizes are in `model-assets.sha256.txt`. Model weights and `.mtv` voice files are ignored by Git.
- **Still not built/tested here:** native Neutts AAR/JNI integration, current APK after the latest fixes, cloned-voice flow, nine-language flow, and telemetry-disabled release.
- Android SDK API 36 and platform 37.2, build-tools 37, NDK 28.2, CMake 3.31.6 and ADB are installed. A previous debug build succeeded before the latest source fixes; no new APK was created for this fix pass.
- RAM/thermal budgets are written above; no device profiling has been performed yet.

## Sources checked

- [Official NeuTTS package/model/runtime documentation](https://pypi.org/project/neutts/) — Android runtime, clone creation/reuse, languages, Japanese dictionary and telemetry.
- [Official Android/native runtime build guide](https://github.com/neuphonic/neutts/blob/main/runtime/README.md#phones).
- [Official NeuTTS Open License](https://github.com/neuphonic/neutts/blob/main/LICENSE).
- [Official Mini 1 model card](https://huggingface.co/neuphonic/neutts-mini-1) (access is gated by model terms).

## Decisions you can still change

- [ ] **Japanese dictionary:** included for now; revisit at final tester review. Removing it may also remove Japanese support: `Keep / remove only if Japanese can still be supported / discuss`.
- [ ] **APK use:** personal sideload only, or public/commercial distribution: `________________`.
- [ ] **Voice references:** delete raw recording immediately after `.mtv` creation by default, or keep an optional user-controlled original: `________________`.
- [ ] **Voice Library metadata:** which fields should users see/edit (name, language, transcript, date, notes): `________________`.
- [ ] **Visual parity:** any part of the existing mobile website design you explicitly want changed: `________________`.
- [ ] **Any other change to the scope:** `________________`.

Tell me the section or phase and the change you want. I’ll update this plan before implementing that part, and I’ll ask before any scope-changing or irreversible step.
