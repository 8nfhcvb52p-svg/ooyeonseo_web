# MediaPipe Hand Landmarker

- SDK: `@mediapipe/tasks-vision@1.2.3` (Apache-2.0).
- Model: Google MediaPipe Hand Landmarker, float16, version 1.
- Model source: https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task
- Documentation: https://developers.google.com/edge/mediapipe/solutions/vision/hand_landmarker?tab=Web
- Project and license: https://github.com/google-ai-edge/mediapipe

`hand_landmarker.task` is included locally. `npm run dev` and `npm run build`
copy the installed SDK's module WASM loader and binary into `wasm/`.
The application serves all inference assets from its own origin.

Snow also includes the official float16 version 1 models:

- Face Landmarker: https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task
- SelfieSegmenter landscape: https://storage.googleapis.com/mediapipe-models/image_segmenter/selfie_segmenter_landscape/float16/1/selfie_segmenter_landscape.tflite

Snow reuses the installed SDK's cached ES-module factory when creating its
three independent tasks in one worker. This handles SDK 1.2.3 clearing the
global factory after initialization without downloading duplicate loaders.
