# How a voice request becomes an answer

1. **Start:** the traveller taps the microphone. The browser checks secure context and microphone permission. Blocked permissions produce explicit retry/direct-browser guidance.
2. **Prepare:** the first use downloads pretrained model/runtime files. Subsequent requests retain the warmed recognition worker. Do not speak until the UI says Listening.
3. **Capture:** mono audio is captured through an AudioWorklet, with echo cancellation and noise suppression requested. A pause, second tap or 18-second maximum finishes recording. Audio is trimmed and resampled to 16 kHz.
4. **Identify:** Whisper decoder language tokens identify the likely spoken language. This remains fallible; the public-audio report includes a Telugu misidentification.
5. **Interpret:** non-English command audio is interpreted into English for task routing while its source-language code is retained. This bridge can mistranscribe names. It is not equivalent to perfect native transcription.
6. **Understand:** known commands and entities are processed first. A fitted 42-label text classifier assists with product descriptions. Category-specific evidence is required before accepting a statistical fallback. Unsupported requests get scope clarification rather than generated inventory.
7. **Act:** transport requests use the destination, origin and mode; shopping requests filter the demo catalogue by category, availability and explicit budget. Nearby requests use permission-based device location or a manually entered origin. Translation uses the selected target language.
8. **Answer:** the response composer names the actual destination and providers, or product, price and aisle. English/Hindi/Telugu templates preserve the task details. Other supported translations depend on the text service. Missing fares or schedules are never invented.
9. **Speak:** a matching device voice reads the answer. If Hindi/Telugu device voices are absent, local MMS synthesis is attempted. Initial voice downloads and slow devices increase latency. Errors retain the visible answer.
10. **Continue or cancel:** follow-up requests reuse relevant journey state. A new request/navigation cancels obsolete recognition/output. Session reset clears coordinates and conversation state. QR handoff only stores allowlisted demo journey fields.

## Example

Hindi speech asking to travel to Guntur retains `hi` as the source language and resolves destination `Guntur`. The reply names Guntur in Hindi and explains which bus/train/cab providers can be checked. A later cab request to Hyderabad changes both destination and provider guidance. A product request returns that product's actual demo price and aisle instead of a generic transport sentence.

## Reproducible checks

- `node --test test.mjs`: API, voice lifecycle, route/product specificity, language-matched output, sharing and staff tests.
- `node training/train-intents.mjs`: regenerate the original synthetic text corpus and fitted task model; see `training/report.json`.
- `node training/evaluate-speech.mjs`: optional public-audio inference check; downloads external runtime/model/audio files and requires network access.
- `node build.mjs`: build the hosted Worker. Docker/local startup does not require this build.

The 4,371-example text training run does not update Whisper or teach new accents. Its 60/60 development-phrase result is not speech accuracy. The separate nine-recording language check obtained 8/9 correct detections. Browser microphone and human listening checks still need a real device.

Version 7: see training/ML-VALIDATION.md for measured text-model results and CLOUDFLARE.md for account-owned deployment. Speech recognition remains pretrained; no universal-accent guarantee applies.
