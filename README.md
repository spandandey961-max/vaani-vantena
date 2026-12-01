# Vaani Vantena

## Judge / fresh-clone startup

Run `docker compose up --build`, then open **hhttps://vaanivantena.ai.studio/**. No API keys or `.env` file are required to display the app. Internet is required for initial speech-model downloads. Optional configuration is listed in `.env.example`.

full youtube demo video **https://youtu.be/eZDDsxJ5Ixg**

Read [SUBMISSION.md](SUBMISSION.md) for upload and verification steps, [ARCHITECTURE.md](ARCHITECTURE.md) for system design, and [MECHANISM.md](MECHANISM.md) for the complete voice-to-answer flow. The `submission/` folder contains the pitch-deck PDF and a real-demo recording script. Docker was unavailable in the preparation workspace; container execution must still be verified on a Docker-equipped machine.

Release **VV-7.0-trained-intent**. A voice-led traveller assistant for transport, supermarket products and communication across languages. The orange, cream and ink design takes inspiration from Two26 Studio. The original emblem combines a speech bubble, bridge and audio bars.

## Run locally

Run `npm install`, then double-click **Start-Vaani.cmd** or run `node server.mjs` and open **https://vaanivantena.ai.studio/**. Requires Node.js 22+. Run `npm install` first to install the server dependency. The Windows launcher checks the release and avoids duplicate servers; `Start-Vaani.ps1 -NoOpen` starts without opening a browser. Microphone access requires HTTPS or localhost and browser permission. Plain HTTP on a phone's Wi-Fi address does not qualify. The hosted Site remains owner-private; no separate traveller account is required inside the app.

## Main flows

- **Mobile:** Home opens to the microphone without a fixed station selector. Requests route to transport, nearby search, conversation help or products. Device location is requested when needed; denial offers a manual starting place or Maps handoff. Coordinates stay in memory and clear with Start fresh.
- **Public Screen:** Settings enables a location picker for railway stations, bus terminals, bus stops, supermarkets and custom places. Demo boarding details, printing and QR continuation remain available.
- **Supermarket:** **47 fictional products** have English/Hindi/Telugu labels and multilingual aliases. Say "I need rice," "Find shampoo below fifty rupees," or "Milk and bread." Pack sizes do not become budget limits. Product context carries into Shop Staff help. Aisle maps are illustrative, not indoor positioning.
- **Translator:** Available from every page. Source language is detected; choose only the target language. Results support playback, replay, corrections and copying. Home accepts "Translate to Hindi: Where is the shop?" Translation supports 30 target codes, narrower than model recognition coverage.
- **Conversation Help:** Auto Driver, Shop Staff and Local Helper contexts support bundled phrases, two speakers, fare confirmation and printed summaries. Free-text conversation translation uses the visible MyMemory consent control.

Try "I want a cab to Guntur," "Bus from Vijayawada to Hyderabad," or "Find a supermarket nearby." Uncertain "Kontoor" is clarified. Nearby search offers Google Maps, walking directions and cab providers. Mobile never inserts an arbitrary Vijayawada origin.

## Speech implementation

Normal recording uses pretrained **Xenova/whisper-base q8**, on-device through pinned Transformers.js 3.8.1 in a WebAssembly worker. A decoder step identifies the language. Commands use one English interpretation for routing while retaining source-language metadata. Translator/conversation can retain native text when source and target match. Preprocessing occurs once and each request uses one full decode. Cancellation interrupts work without discarding the warmed recognition model.

Core task replies automatically speak in the detected language using English, Hindi or Telugu templates. Other supported reply languages use text translation when needed. Translation failure is reported instead of silently speaking English. Output first selects a matching installed voice. Missing/failing Hindi or Telugu voices use a local synthesis worker; first use downloads approximately 38 MB for Hindi or 114 MB for Telugu. Other spoken languages need an installed matching voice. Prices, decimals and aisle numbers become native words before local synthesis. Stop, navigation and new requests discard stale output.

AudioWorklet capture uses echo cancellation, noise suppression, silence trimming and 16 kHz resampling. A pause, second mic tap or 18 seconds ends recording. First recognition use downloads model/runtime files and can take minutes. Recordings are released and not uploaded to the application API or retained. Embedded-browser policy blocks cannot be bypassed; direct-browser and localhost recovery are offered.

Whisper and MMS remain **pretrained speech models, not custom-trained acoustic weights**. The **72 authored multilingual queries** in `intent-cases.json` test product matching; they are not an audio training corpus or evidence of speech accuracy.

## Measured performance and limits

Repeated reference tests on this computer changed warm command processing from 11.8 to 10.9–11.0 seconds for English, 18.9 to 10.6–10.7 seconds for Hindi, and 21.9 to 14.5–14.7 seconds for Telugu. Initial downloads are excluded. These results apply to the tested clips, not all devices or real-time use. Test recordings were the Transformers.js JFK sample and one Hindi/Telugu Google FLEURS validation clip.

The base model detected all three sample languages; the tiny model had misidentified Telugu. Native Telugu transcription was weak in that clip, so command routing uses its English interpretation. Language identification does not prove transcript accuracy. Actual Hindi and Telugu synthesis models produced nonempty, non-silent audio in runtime checks. Human listening quality and the user's browser microphone remain unverified.

## Maps and providers

No Maps key or approved transport partner access is configured. Google Maps URLs work without a key. Inline listings and numeric walking estimates require server-only **GOOGLE_MAPS_API_KEY** with Places API and Routes API enabled. Without it, the UI hands off to Maps and leaves estimates empty.

POST `/api/maps/nearby` accepts `{point:{latitude,longitude},category,origin}`. Categories include supermarket, pharmacy, hospital, restaurant, bus and railway. With a key it requests up to six Google places within 2.5 km, ordered by distance. POST `/api/maps/walk` takes valid origin/destination coordinates and requests a WALK route. Failed connections retain Maps links without fabricated distances. Coordinates are not stored in pilot metrics or shared journeys.

Cab choices link to Uber, Rapido and Ola; buses to redBus, MakeMyTrip and APSRTC; trains to IRCTC and redRail. These are **provider handoffs**, not live comparative inventory. Availability, booking, payment and final prices are confirmed with the provider. No valid tickets or automatic bargaining are implemented.

POST `/api/travel/search` accepts origin, destination, mode and optional ISO date. A future approved supplier broker can use server-only **TRAVEL_FEED_URL** and optional **TRAVEL_FEED_KEY**. It returns `{offers:[{provider,name,price,currency,url,validUntil,departure,seats}]}`. Supported provider IDs, INR, provider-host URLs and validity within 30 minutes are validated. This generic adapter is not direct provider API access.

## Data and staff

Embedded fares, departures, stock and fixed routes are fictional demo records. MyMemory receives entered text server-side when translation is requested, has public limits and can be unavailable; raw audio is not sent there. Offline support is a cached summary, not new live voice tasks.

Hosted persistence uses the `BUCKET` R2 binding; local records use ignored `.data`. Catalogue migration preserves staff edits and appends new products. Staff PIN defaults to **2611**; configure **STAFF_PIN** for stronger demo protection. Writes use optimistic version checks. Production needs proper staff authentication.

QR links recover allowlisted demo journeys across devices for 30 minutes and can be revoked; receiving devices still need hosting access. Printed slips include the traveller's language plus Telugu, destination, boarding details and confirmed fare. Anonymous metrics record completion, time, corrections and staff-help requests without transcripts, audio or coordinates.

## Validation

`node --test test.mjs` runs **79 checks** covering language-matched replies, replay, Translator cancellation, mic lifecycle, model reuse, Maps permissions, providers, catalogue migration and all 72 phrase fixtures. `node build.mjs` embeds assets and APIs into `dist/server/index.js`. Browser interactions are simulated; actual browser visuals and user microphone behavior have not been checked here. Actual ASR/TTS model inference was separately exercised. Temporary models and test recordings are ignored and not shipped.

Versioned assets and the service worker remove older Vaani caches. `/api/health` identifies the running release.

## Credits and licences

qrcode-generator 1.4.4 retains its MIT notice in `qr.js`. Transformers.js and Xenova Whisper are Apache-2.0; ONNX Runtime is MIT. Runtime/model files load from upstream distributions.

Local voices derive from Meta **MMS**, under **CC BY-NC 4.0**, used for this noncommercial prototype. Hindi conversion: [Xenova/mms-tts-hin](https://huggingface.co/Xenova/mms-tts-hin). Telugu conversion: [naklitechie/mms-tts-te-ONNX](https://huggingface.co/naklitechie/mms-tts-te-ONNX). [Upstream model and licence](https://huggingface.co/facebook/mms-tts-hin). This voice component is not unrestricted commercial-use software.

## Version 6 task-understanding training

A separate supervised text classifier was trained on **4,371 original English/Hindi/Telugu examples** across **42 task labels**. Run `node training/train-intents.mjs` to reproduce the corpus, fitted weights and report. It classified 60/60 held-out text phrases correctly; this narrow development set shares vocabulary with training and does not measure accent recognition. Predictions need category-specific evidence, and unsupported requests are guarded. Full provenance, limitations and the corpus are in `training/`.

Replies now name the actual destination in the requested script and describe the chosen transport mode/providers, or the requested product's price and aisle. Explicit origin/destination parsing prevents an origin city from being mistaken for the destination. The additional public-speech check detected 8/9 languages correctly, with one Telugu clip classified as Tagalog. A later synthetic-command diagnostic was blocked by an upstream model-download failure. No universal-language or accent guarantee is claimed. See `training/README.md` and `training/speech-evaluation.json`.

Version 7: see training/ML-VALIDATION.md for measured text-model results and CLOUDFLARE.md for account-owned deployment. Speech recognition remains pretrained; no universal-accent guarantee applies.
