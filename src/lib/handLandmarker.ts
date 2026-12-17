import { FilesetResolver, HandLandmarker } from '@mediapipe/tasks-vision'

const WASM_BASE =
  'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.22-rc.20250304/wasm'
const MODEL_URL =
  'https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task'

let landmarkerPromise: Promise<HandLandmarker> | null = null

export function loadHandLandmarker(): Promise<HandLandmarker> {
  if (!landmarkerPromise) {
    landmarkerPromise = FilesetResolver.forVisionTasks(WASM_BASE)
      .then((fileset) =>
        HandLandmarker.createFromOptions(fileset, {
          baseOptions: {
            modelAssetPath: MODEL_URL,
            delegate: 'GPU',
          },
          runningMode: 'VIDEO',
          numHands: 2,
        }),
      )
      .catch((err) => {
        // Both steps pull from external hosts (jsdelivr for the WASM
        // runtime, Google Cloud Storage for the model file) — a transient
        // network blip here is plausible, and without this the rejected
        // promise stays cached forever: every hand-tracking feature in the
        // app (every lesson, every camera-input game) would be permanently
        // broken for the rest of the session after one bad network moment,
        // with no recovery short of a full reload. Clear the cache so the
        // next loadHandLandmarker() call retries; this caller still sees
        // the original rejection, so useHandTracking's existing modelError
        // handling is unaffected.
        landmarkerPromise = null
        throw err
      })
  }
  return landmarkerPromise
}
