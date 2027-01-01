# Read My Book — Development Report

## Current overall progress

Approximately 52–55% complete.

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
- Android document-picker integration for TXT/Markdown import
- App-private local copy through the document picker
- In-memory local library store with SQLite-compatible interfaces
- Reader screen with sentence navigation and highlighted current sentence
- Reader progress persistence in the local library store
- Neutts Mini 1 model weights excluded from Git; official Neuphonic sources linked in `README.md`
- Debug signing keystore excluded from Git

Verified locally:
- Jest passes
- TypeScript passes
- ESLint passes
- npm audit reports zero vulnerabilities

Not yet completed:
- EPUB extraction
- PDF text-layer extraction
- DOCX extraction
- SQLite-backed library persistence (in-memory implementation active)
- DOCX extraction
- SQLite library persistence
- Reader UI and sentence highlighting
- Neutts Android runtime integration
- Local voice clone creation and `.mtv` reuse
- Voice Library
- APK build and signed release
- Real Android 11/16, RAM, heat, and thermal testing

## Build and packaging status

No APK is created or modified unless specifically approved.

The last known native Android debug build state was successful before the current source changes. A new build will only occur after explicit user approval or when the remaining native integration requires validation.

## Next milestone

Library and Reader foundation:
- Document picker integration
- TXT/Markdown file import
- Local library persistence
- Local sample books
- Reader screen with stable sentence navigation
- Progress and restart resume
