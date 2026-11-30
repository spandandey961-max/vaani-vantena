# Version 7 training and validation

A supervised feature-hashed multinomial logistic-regression classifier was fitted using 24 seeded stochastic-gradient epochs, 2,048 dimensions and 42 labels on 4,371 original synthetic text examples. This replaces Naive Bayes as the ranking model; evidence/abstention guards remain.

Mean training cross-entropy: 2.51743 in epoch 1 to 0.04412 in epoch 24. Development phrases classified correctly: 60/60; accepted predictions: 55/55. Verbatim development phrases are excluded from fitting. These phrases have been used during iterative development and share vocabulary/templates with training: this is not a blinded test or a real-world speech benchmark.

The previous Naive Bayes model classified 59/60 development phrases. The new model classified 60/60. This narrow change does not establish better accent recognition. No new audio corpus was fitted; Whisper and MMS weights are unchanged. Large downloads of unrelated speech were avoided because they would not train the browser model. The separate public-audio result remains 8/9 language identifications.

Run node training/train-intents.mjs to reproduce the fitted model, then node --test test.mjs. All model/runtime dependencies and limits are described in ARCHITECTURE.md, MECHANISM.md and README.md.
