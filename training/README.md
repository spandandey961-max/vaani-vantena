# What was trained

`node training/train-intents.mjs` builds the task-understanding classifier used by the app. It learns word/character-feature counts with feature-hashed multinomial logistic regression fitted for 24 epochs from **4,371 original synthetic text examples**, in English, Hindi and Telugu, covering 36 product categories, five transport intentions and an unsupported-request category. It writes `intent-model.js`, `corpus.jsonl` and `report.json`. Training uses seeded stochastic-gradient optimization; the fitted weights and per-epoch loss are saved in intent-model.js.

The 60 evaluation phrases in `heldout.json` are excluded verbatim before fitting. The model classified 60/60 correctly. That set shares vocabulary and some template structure with training, so this is a narrow development check, not independent real-world accuracy. The previous baseline misclassified an unsupported story request; version 7 ranks that development example correctly. Category-specific evidence and the separate scope guard still reject unsupported tasks.

The corpus is generated from original `task-seeds.mjs`, existing authored product aliases and city labels in `places.js`. It contains no user recordings, scraped messages or private conversations. You can expand the original phrase seeds, rerun training, then run `node --test test.mjs` and `node build.mjs`.

# What was not trained

Whisper speech-recognition weights and MMS speech-synthesis weights remain pretrained upstream models. A larger text-intent corpus does not teach Whisper new accents. Proper acoustic fine-tuning requires consented, transcribed recordings from diverse speakers, a speaker-separated evaluation set, training compute, exported compatible weights and measured recognition quality. None of those missing steps is implied by the word “training” in the text classifier.

`speech-evaluation.json` records the actual additional public-audio checks: eight of nine language identifications were correct; one Telugu clip was classified as Tagalog. No word-error-rate or universal-accent claim follows from this result. A later synthetic-command diagnostic was blocked by an upstream model-download failure and is not counted as passed.

The external audio used only for evaluation came from [Google FLEURS](https://huggingface.co/datasets/google/fleurs), validation rows 1–3 for `en_us`, `hi_in` and `te_in`, under CC-BY-4.0. Audio and downloaded weights are not redistributed in this source ZIP. The application downloads its pretrained models on demand. See the main README for licences and operating limits.

# Specific replies

`task-replies.js` composes each answer from the actual destination, chosen mode, provider result, product name, price, stock and aisle. These are grounded response templates in the detected language, not the classifier generating new facts. `places.js` keeps known city names in the requested script while preserving canonical provider queries. Unknown names remain unchanged, and unavailable prices/ETAs are never generated.

Version 7: see training/ML-VALIDATION.md for measured text-model results and CLOUDFLARE.md for account-owned deployment. Speech recognition remains pretrained; no universal-accent guarantee applies.
