import { useCallback, useEffect, useRef, useState } from 'react';
import { FaceLandmarker, FilesetResolver } from '@mediapipe/tasks-vision';
import type { VisionMetrics } from '../types/sorot';

export type TrackerStatus = 'idle' | 'loading' | 'ready' | 'error';

export interface LiveVisionState {
  faceDetected: boolean;
  lookingAway: boolean;
  gazeOffScreenEvents: number;
  headFidgetEvents: number;
  blinkCount: number;
}

const INITIAL_LIVE_STATE: LiveVisionState = {
  faceDetected: false,
  lookingAway: false,
  gazeOffScreenEvents: 0,
  headFidgetEvents: 0,
  blinkCount: 0,
};

const GAZE_BLENDSHAPE_KEYS = new Set([
  'eyeLookOutLeft',
  'eyeLookOutRight',
  'eyeLookInLeft',
  'eyeLookInRight',
  'eyeLookUpLeft',
  'eyeLookUpRight',
  'eyeLookDownLeft',
  'eyeLookDownRight',
]);

export function useMediaPipeTracker() {
  const [status, setStatus] = useState<TrackerStatus>('idle');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [liveState, setLiveState] = useState<LiveVisionState>(INITIAL_LIVE_STATE);

  const landmarkerRef = useRef<FaceLandmarker | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const rafRef = useRef<number | null>(null);

  const lastTickRef = useRef<number>(0);
  const lastVideoTimeRef = useRef<number>(0);
  const lastUiUpdateRef = useRef<number>(0);

  const framesAnalyzedRef = useRef<number>(0);
  const offScreenFramesRef = useRef<number>(0);
  const gazeOffScreenEventsRef = useRef<number>(0);
  const headFidgetEventsRef = useRef<number>(0);
  const blinkCountRef = useRef<number>(0);

  const wasLookingAwayRef = useRef<boolean>(false);
  const consecutiveOffFramesRef = useRef<number>(0);
  const wasBlinkingRef = useRef<boolean>(false);
  const prevNosePosRef = useRef<{ x: number; y: number } | null>(null);
  const baselineYawRef = useRef<number>(0);

  const releaseResources = useCallback(() => {
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    if (landmarkerRef.current) {
      landmarkerRef.current.close();
      landmarkerRef.current = null;
    }
  }, []);

  useEffect(() => {
    return () => {
      releaseResources();
    };
  }, [releaseResources]);

  const startCamera = useCallback(
    async (videoEl: HTMLVideoElement): Promise<boolean> => {
      setStatus('loading');
      setErrorMessage(null);

      try {
        if (!navigator.mediaDevices?.getUserMedia) {
          throw new Error('Browser tidak mendukung akses kamera.');
        }

        const stream = await navigator.mediaDevices.getUserMedia({
          video: { width: 320, height: 240, facingMode: 'user' },
          audio: false,
        });
        streamRef.current = stream;
        videoEl.srcObject = stream;
        await videoEl.play();

        const vision = await FilesetResolver.forVisionTasks(
          'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@latest/wasm'
        );

        const modelAssetPath =
          'https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task';

        let landmarker: FaceLandmarker;
        try {
          landmarker = await FaceLandmarker.createFromOptions(vision, {
            baseOptions: { modelAssetPath, delegate: 'GPU' },
            runningMode: 'VIDEO',
            numFaces: 1,
            outputFaceBlendshapes: true,
          });
        } catch {
          landmarker = await FaceLandmarker.createFromOptions(vision, {
            baseOptions: { modelAssetPath, delegate: 'CPU' },
            runningMode: 'VIDEO',
            numFaces: 1,
            outputFaceBlendshapes: true,
          });
        }

        landmarkerRef.current = landmarker;
        setStatus('ready');
        return true;
      } catch (err) {
        releaseResources();
        setStatus('error');
        const msg =
          err instanceof Error
            ? err.message
            : 'Gagal mengakses kamera atau memuat model MediaPipe.';
        setErrorMessage(msg);
        return false;
      }
    },
    [releaseResources]
  );

  const calibrateBaseline = useCallback(
    async (videoEl: HTMLVideoElement, durationMs = 1800): Promise<void> => {
      if (!landmarkerRef.current) return;
      const samples: number[] = [];
      const startTime = performance.now();

      await new Promise<void>((resolve) => {
        const sampleStep = () => {
          const now = performance.now();
          if (now - startTime >= durationMs) {
            baselineYawRef.current =
              samples.length > 0
                ? samples.reduce((acc, v) => acc + v, 0) / samples.length
                : 0;
            resolve();
            return;
          }

          if (
            videoEl.readyState >= 2 &&
            landmarkerRef.current &&
            now > lastVideoTimeRef.current
          ) {
            lastVideoTimeRef.current = now;
            const res = landmarkerRef.current.detectForVideo(videoEl, now);
            const lm = res.faceLandmarks?.[0];
            if (lm && lm.length >= 455) {
              const nose = lm[1];
              const leftCheek = lm[234];
              const rightCheek = lm[454];
              const faceWidth = Math.abs(rightCheek.x - leftCheek.x);
              const cheekMidX = (leftCheek.x + rightCheek.x) / 2;
              if (faceWidth > 0.01) {
                samples.push((nose.x - cheekMidX) / faceWidth);
              }
            }
          }

          window.setTimeout(sampleStep, 120);
        };
        sampleStep();
      });
    },
    []
  );

  const startTracking = useCallback((videoEl: HTMLVideoElement) => {
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
    }

    framesAnalyzedRef.current = 0;
    offScreenFramesRef.current = 0;
    gazeOffScreenEventsRef.current = 0;
    headFidgetEventsRef.current = 0;
    blinkCountRef.current = 0;
    wasLookingAwayRef.current = false;
    consecutiveOffFramesRef.current = 0;
    wasBlinkingRef.current = false;
    prevNosePosRef.current = null;
    lastTickRef.current = 0;
    lastUiUpdateRef.current = 0;
    setLiveState(INITIAL_LIVE_STATE);

    const loop = () => {
      const now = performance.now();

      if (
        now - lastTickRef.current >= 100 &&
        videoEl.readyState >= 2 &&
        landmarkerRef.current &&
        now > lastVideoTimeRef.current
      ) {
        lastTickRef.current = now;
        lastVideoTimeRef.current = now;

        const result = landmarkerRef.current.detectForVideo(videoEl, now);
        framesAnalyzedRef.current += 1;

        const landmarks = result.faceLandmarks?.[0];
        const blendshapes = result.faceBlendshapes?.[0]?.categories;

        let faceDetected = false;
        let rawLookingAway = false;

        if (!landmarks || landmarks.length < 455) {
          rawLookingAway = true;
          prevNosePosRef.current = null;
        } else {
          faceDetected = true;

          // 1. Check blink FIRST so eyelid closure never triggers false eyeLookDown alerts
          let eyeBlinkLeft = 0;
          let eyeBlinkRight = 0;
          if (blendshapes) {
            for (const cat of blendshapes) {
              if (cat.categoryName === 'eyeBlinkLeft') {
                eyeBlinkLeft = cat.score;
              } else if (cat.categoryName === 'eyeBlinkRight') {
                eyeBlinkRight = cat.score;
              }
            }
          }

          const isBlinking = eyeBlinkLeft > 0.5 || eyeBlinkRight > 0.5;
          const bothEyesClosed = eyeBlinkLeft > 0.55 && eyeBlinkRight > 0.55;
          if (!wasBlinkingRef.current && bothEyesClosed) {
            blinkCountRef.current += 1;
          }
          wasBlinkingRef.current = bothEyesClosed;

          // 2. Eye gaze blendshapes (only evaluated when NOT blinking)
          let gazeExceedsThreshold = false;
          if (!isBlinking && blendshapes) {
            for (const cat of blendshapes) {
              if (GAZE_BLENDSHAPE_KEYS.has(cat.categoryName) && cat.score > 0.55) {
                gazeExceedsThreshold = true;
                break;
              }
            }
          }

          // 3. Horizontal head yaw estimate from nose tip vs cheek midpoint
          const nose = landmarks[1];
          const leftCheek = landmarks[234];
          const rightCheek = landmarks[454];
          const faceWidth = Math.abs(rightCheek.x - leftCheek.x);
          const cheekMidX = (leftCheek.x + rightCheek.x) / 2;
          const yawOffset = faceWidth > 0.01 ? (nose.x - cheekMidX) / faceWidth : 0;

          if (gazeExceedsThreshold || Math.abs(yawOffset - baselineYawRef.current) > 0.25) {
            rawLookingAway = true;
          }

          // 4. Micro-fidgeting detection (nose movement between consecutive detected frames)
          if (prevNosePosRef.current) {
            const dx = nose.x - prevNosePosRef.current.x;
            const dy = nose.y - prevNosePosRef.current.y;
            const dist = Math.hypot(dx, dy);
            if (dist > 0.018) {
              headFidgetEventsRef.current += 1;
            }
          }
          prevNosePosRef.current = { x: nose.x, y: nose.y };
        }

        // 5. 400ms sustained distraction debounce (4 consecutive frames at ~100ms)
        if (rawLookingAway) {
          consecutiveOffFramesRef.current += 1;
        } else {
          consecutiveOffFramesRef.current = 0;
        }
        const lookingAway = consecutiveOffFramesRef.current >= 4;

        if (lookingAway) {
          offScreenFramesRef.current += 1;
          if (!wasLookingAwayRef.current) {
            gazeOffScreenEventsRef.current += 1;
          }
        }
        wasLookingAwayRef.current = lookingAway;

        if (now - lastUiUpdateRef.current >= 250) {
          lastUiUpdateRef.current = now;
          setLiveState({
            faceDetected,
            lookingAway,
            gazeOffScreenEvents: gazeOffScreenEventsRef.current,
            headFidgetEvents: headFidgetEventsRef.current,
            blinkCount: blinkCountRef.current,
          });
        }
      }

      rafRef.current = requestAnimationFrame(loop);
    };

    rafRef.current = requestAnimationFrame(loop);
  }, []);

  const stopTracking = useCallback((): VisionMetrics => {
    const framesAnalyzed = framesAnalyzedRef.current;
    const gazeOffScreenPercent = Math.round(
      (offScreenFramesRef.current / Math.max(1, framesAnalyzed)) * 100
    );

    const metrics: VisionMetrics = {
      enabled: true,
      framesAnalyzed,
      gazeOffScreenEvents: gazeOffScreenEventsRef.current,
      gazeOffScreenPercent,
      headFidgetEvents: headFidgetEventsRef.current,
      blinkCount: blinkCountRef.current,
    };

    releaseResources();
    setStatus('idle');
    return metrics;
  }, [releaseResources]);

  return {
    status,
    errorMessage,
    liveState,
    startCamera,
    calibrateBaseline,
    startTracking,
    stopTracking,
  };
}
