# Bundled local inference assets

`manifest.json` pins Google-hosted model URLs, sizes and SHA-256 hashes. `pnpm models` checks existing/downloaded bytes against those hashes and never rewrites them. Models are bundled with the extension; no model or WASM CDN is contacted during normal operation.

- `hand_landmarker.task`: MediaPipe Hand Landmarker float16, model version 1.
- `selfie_segmenter.tflite`: MediaPipe Selfie Segmenter float16, model version 1, 256×256 inference.

MediaPipe runtime licensing and notices are copied under `assets/licenses`. Review the upstream model cards and licenses before commercial redistribution. No biometric fixtures are bundled. Synthetic unit-test landmarks are explicitly labeled.
