import { FilesetResolver, HandLandmarker, ImageSegmenter } from '@mediapipe/tasks-vision';
let hands: HandLandmarker | undefined;
let segmenter: ImageSegmenter | undefined;
let smooth: Uint8Array | undefined;
self.onmessage = async ({ data }) => {
  try {
    if (data.type === 'init') {
      const files = await FilesetResolver.forVisionTasks(data.base + 'wasm');
      let delegate: 'GPU' | 'CPU' = 'CPU';
      if (data.kind === 'hands') {
        const options = {
          baseOptions: {
            modelAssetPath: data.base + 'models/hand_landmarker.task',
            delegate: 'GPU' as const,
          },
          canvas: new OffscreenCanvas(384, 216),
          runningMode: 'VIDEO' as const,
          numHands: 1,
          minHandDetectionConfidence: 0.65,
          minTrackingConfidence: 0.65,
        };
        try {
          hands = await HandLandmarker.createFromOptions(files, options);
          delegate = 'GPU';
        } catch {
          hands = await HandLandmarker.createFromOptions(files, {
            ...options,
            canvas: new OffscreenCanvas(384, 216),
            baseOptions: { ...options.baseOptions, delegate: 'CPU' },
          });
        }
      } else
        segmenter = await ImageSegmenter.createFromOptions(files, {
          baseOptions: {
            modelAssetPath: data.base + 'models/selfie_segmenter.tflite',
            delegate: 'CPU',
          },
          runningMode: 'VIDEO',
          outputConfidenceMasks: true,
          outputCategoryMask: false,
        });
      self.postMessage({ type: 'ready', delegate });
      return;
    }
    const start = performance.now();
    const bitmap: ImageBitmap = data.bitmap;
    try {
      if (hands) {
        const result = hands.detectForVideo(bitmap, data.time);
        self.postMessage({
          type: 'hands',
          points: result.landmarks[0],
          score: result.handedness[0]?.[0]?.score ?? 0,
          time: data.time,
          latency: performance.now() - start,
        });
      } else if (segmenter) {
        segmenter.segmentForVideo(bitmap, data.time, (result) => {
          const masks = result.confidenceMasks!;
          const mask = masks.length > 1 ? masks[1] : masks[0];
          const values = mask.getAsFloat32Array();
          if (!smooth || smooth.length !== values.length) smooth = new Uint8Array(values.length);
          // GPU mask edges are refined later. Strong changes follow quickly, static edges average.
          let foreground = 0;
          for (let i = 0; i < values.length; i++) {
            if (values[i] > 0.6) foreground++;
            const v = values[i] * 255;
            const alpha = Math.abs(v - smooth[i]) > 80 ? 0.85 : 0.55;
            smooth[i] = smooth[i] * (1 - alpha) + v * alpha;
          }
          const copy = smooth.slice();
          self.postMessage(
            {
              type: 'mask',
              coverage: foreground / values.length,
              mask: copy,
              width: mask.width,
              height: mask.height,
              latency: performance.now() - start,
            },
            [copy.buffer],
          );
        });
      }
    } finally {
      bitmap.close();
    }
  } catch (error) {
    self.postMessage({
      type: 'error',
      message: error instanceof Error ? error.message : String(error),
    });
  }
};
