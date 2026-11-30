# Vaani Vantena architecture

Vaani Vantena helps travellers and shoppers complete a concrete task across a language barrier. English, Hindi and Telugu are the core interface languages. It runs as a browser client plus an HTTP API, with alternative Node and Cloudflare Worker hosts.

```mermaid
flowchart TD
  A[Browser microphone] --> B[AudioWorklet capture]
  B --> C[Whisper worker]
  C --> D[Language and command interpretation]
  D --> E[Entity and task routing]
  E --> F[Transport and Maps API]
  E --> G[Demo catalogue]
  E --> H[Translator and conversation]
  F --> I[Grounded reply composer]
  G --> I
  H --> I
  I --> J[Visible answer and matching voice]
```

## Client

`index.html` loads the vanilla JavaScript UI. `app.js` owns transient session state, navigation and task orchestration. `studio.css` supplies the branded responsive presentation; `style.css` provides shared controls. Mobile omits a fixed public venue. Public Screen supports configured railway stations, bus terminals, bus stops and supermarkets.

`voice.js` owns microphone permission, capture, silence detection, cancellation and recognition-worker requests. `audio-capture.js` copies microphone frames without feeding microphone audio into speakers. `speech-worker.js` hosts pretrained Whisper base q8 through Transformers.js. `speech-language.js` identifies language from decoder language tokens. `speech-runtime.js` reuses preprocessing and produces one interpretation decode for commands.

`places.js` resolves known cities while preserving specific landmark addresses. Direct rules handle explicit task and entity matches. `intent-engine.js` and generated `intent-model.js` provide a conservative supervised text-classification fallback. This is a text model, not a trained speech recognizer. `catalog.js` contains fictional stock and multilingual product aliases. `task-replies.js` composes answers from selected entities and actual returned data.

`voice-output.js` first chooses a matching installed system voice. Hindi and Telugu have on-device MMS fallbacks through `tts-worker.js` and `tts-engine.js`. `speech-numbers.js` converts amounts and aisle numbers to native words. Model downloads occur on demand; weights are not embedded in the repository.

## Server and storage

`api.mjs` is shared by both hosts. `server.mjs` provides localhost/Docker hosting with a file-backed implementation of the storage interface in `.data`. Writes are serialized and staff changes use optimistic version checks. `build.mjs` embeds browser assets and API code into `dist/server/index.js`; the hosted Worker uses its `BUCKET` R2 binding instead of local files. Docker persists `.data` through a named volume.

| API | Purpose |
| --- | --- |
| GET `/api/health`, `/api/data` | Running release and public demo records |
| POST `/api/travel/search` | Provider handoffs or configured approved broker |
| POST `/api/maps/nearby`, `/api/maps/walk` | Maps handoffs; optional connected Google results |
| POST `/api/translate` | Text translation with public-service quota/error handling |
| POST `/api/staff/login`, PUT `/api/staff/records` | Protected demo updates |
| POST/GET/DELETE `/api/journeys` (token on reads/deletes) | Expiring cross-device demo journeys |
| POST/GET `/api/metrics` | Anonymous events; staff-protected review |

## Boundaries

Audio stays on device. Requested text translation goes to MyMemory; requested nearby routing can send coordinates to Google when configured. Coordinates are not included in stored pilot metrics or shared journeys. Shared URLs are bearer links: possession grants access to their allowlisted demo journey until expiry or revocation. Hosting sign-in may independently restrict the deployed Site.

No provider accounts or inventory feeds are bundled. Cab/bus/train links are handoffs, not confirmed bookings. Embedded fares, stock and indoor routes are demonstration records. The staff PIN is prototype protection, not production identity management. Real payment, ticket issuance, indoor positioning and unrestricted accent recognition are outside the implemented boundary.

Version 7: see training/ML-VALIDATION.md for measured text-model results and CLOUDFLARE.md for account-owned deployment. Speech recognition remains pretrained; no universal-accent guarantee applies.
