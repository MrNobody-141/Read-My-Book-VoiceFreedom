# Read My Book — Development Report

## Current overall progress

Approximately 58–61% complete.

## Latest milestone — local text import foundation

Completed:
- React Native Android project scaffold
- Android toolchain installation and verification
- Native Android performance monitor
- App PSS/private dirty/private clean/RSS estimates
- System RAM, CPU, battery, thermal, storage, and device details
- Website mobile shell with bottom navigation and existing assets
- Performance Monitor drawer entry
- TXT/Markdown cleanup for speech
- UTF-8/UTF-16 text decoding
- Stable sentence splitting and sentence IDs
- Import size and sentence limits
- Jest unit tests for text-import behavior
- Android-safe UTF-8/UTF-16 text decoder without adding a runtime dependency
- Incompatible Track Player dependency removed
- Theme-matched Library screen with empty/loading/error states
- Local book and sentence data types
- Library navigation wired to the bottom bar
- Android document-picker integration for TXT, Markdown, EPUB, and DOCX import
- Bounded EPUB container/OPF/spine extraction in chapter order
- DOCX paragraph and table extraction
- Format-specific import limits: 12 MB text, 50 MB EPUB/DOCX archives, and 12 MB extracted text
- App-private local copy through the document picker
- SQLite-backed local library store with an in-memory Jest/laptop fallback
- Reader screen with virtualized sentence navigation and highlighted current sentence
- Reader progress persistence in SQLite
- Phone-accessible hamburger menu and Performance Monitor entry
- Interval-based process CPU and true VmRSS-based app RSS reporting
- Oversized-file rejection using picker metadata before import reading
- Arm64-focused release packaging, environment/local release signing, minification, and resource shrinking configuration
- Improved sentence segmentation for abbreviations, decimals, ellipses, closing quotes, and CJK terminators
- Neutts Mini 1 model weights excluded from Git; official Neuphonic sources linked in `README.md`
- Debug signing keystore excluded from Git

Verified locally:
- Jest passes (4 suites, 10 tests)
- TypeScript passes
- ESLint passes
- npm audit reports zero vulnerabilities
- No new APK/Gradle build was run for the audit-fix or archive-import passes; SQLite, picker import, EPUB/DOCX extraction, native metrics, and release signing still need emulator/device validation.

Not yet completed:
- PDF text-layer extraction (native extractor selection pending)
- Emulator/device validation of SQLite persistence and document import
- Neutts Android runtime integration
- Local voice clone creation and `.mtv` reuse
- Voice Library
- APK build and signed release
- Real Android 11/16, RAM, heat, and thermal testing

## Build and packaging status

No APK is created or modified unless specifically approved.

The last known native Android debug build state was successful before the current source changes. A new build will only occur after explicit user approval or when the remaining native integration requires validation.

## Audit — 1 Jan 2027

Verified:
- ESLint, TypeScript, Jest, and `npm audit` pass locally.
- No `.gguf`, `.mtv`, debug keystore, or signing key is tracked.
- Main and debug manifests omit `INTERNET`; cleartext traffic is disabled and backup is disabled.
- Official Neutts sources are linked from `README.md`; model hashes are recorded in `model-assets.sha256.txt`.

High-priority findings:
- Library persistence is in-memory only; imported books, sentences, and progress are lost on restart until SQLite is implemented.
- Reader renders every sentence in a `ScrollView`, which can cause memory and scrolling problems on large books.
- Reader play/pause currently toggles local UI state only; Neutts synthesis and audio playback are not connected.
- Performance Monitor is unreachable below 768 px because the hamburger/drawer is hidden on phone widths.
- Performance Monitor CPU is a since-boot lifetime ratio, not current interval utilization; displayed RSS is derived from PSS.
- Import checks the 12 MB limit after loading the full file into memory and reads the copied file through `fetch` without device validation.
- Release build still uses the debug signing config, minification is controlled by a false flag, and all four React Native ABIs are enabled instead of the planned arm64 focus.
- Sentence splitting is primarily punctuation/whitespace based and needs language-specific validation for all nine supported languages.
- Test coverage is shallow: two Jest suites and four tests; native module, picker import, store, and reader flows are not covered.
- Repository hygiene needs cleanup: the first remote commit history contains the temporary 39.6 MB `head.zip` (removed in the next commit), `ios/` scaffold files are present despite the Android-only plan, and documentation sections are stale.

## Revised next milestone

1. Select and integrate a validated Android-native PDF text-layer extractor.
2. Validate SQLite, TXT/MD/EPUB/DOCX import, restart resume, and oversized-file handling on an emulator/device.
3. Integrate the official Neutts Android runtime with telemetry disabled.
4. Connect sentence synthesis, playback, highlighting, and bounded audio cache.
5. Add consent-driven voice cloning and the reusable Voice Library.
