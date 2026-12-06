import { useCallback, useEffect, useRef, useState } from 'react';
import { FaceLandmarker, FilesetResolver } from '@mediapipe/tasks-vision';
import { VISION_CONFIG as C } from '../config';
import type { FaceFrame, GazeBaseline, LiveFaceState, VisionMinute, VisionSummary } from '../types/sorot';

export type TrackerStatus = 'idle' | 'loading' | 'ready' | 'error';
type Mode = 'idle' | 'calibrating' | 'recording';

const INITIAL_LIVE: LiveFaceState = {
  faceDetected: false,
  offScreen: false,
  brightnessOk: true,
  centered: false,
};

function median(values: number[]): number {
  if (values.length === 0) return 0;
  const s = [...values].sort((a, b) => a - b);
  const mid = Math.floor(s.length / 2);
  return s.length % 2 ? s[mid] : (s[mid - 1] + s[mid]) / 2;
}

export interface FaceTracker {
  status: TrackerStatus;
  error: string | null;
  stream: MediaStream | null;
  live: LiveFaceState;
  calibrationProgress: number;
  baseline: GazeBaseline | null;
  start: () => Promise<boolean>;
  calibrate: () => Promise<GazeBaseline | null>;
  startRecording: () => void;
  stopRecording: () => VisionSummary;
  stop: () => void;
}

export function useFaceTracker(): FaceTracker {
  const [status, setStatus] = useState<TrackerStatus>('idle');
  const [error, setError] = useState<string | null>(null);
  const [stream, setStream] = useState<MediaStream | null>(null);
  const [live, setLive] = useState<LiveFaceState>(INITIAL_LIVE);
  const [calibrationProgress, setCalibrationProgress] = useState(0);
  const [baseline, setBaseline] = useState<GazeBaseline | null>(null);

  const landmarkerRef = useRef<FaceLandmarker | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const rafRef = useRef<number | null>(null);
  const lastSampleRef = useRef(0);
  const lastLiveUpdateRef = useRef(0);
  const lastBrightnessRef = useRef(0);
  const brightnessOkRef = useRef(true);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const t0Ref = useRef(0);

  const modeRef = useRef<Mode>('idle');
  const baselineRef = useRef<GazeBaseline | null>(null);
  const calibFramesRef = useRef<FaceFrame[]>([]);

  // akumulator rekaman
  const minutesRef = useRef<Map<number, VisionMinute>>(new Map());
  const offRunRef = useRef(0);
  const downRunRef = useRef(0);
  const wasOffRef = useRef(false);
  const lastNoseRef = useRef<{ x: number; y: number } | null>(null);
  const wasBlinkRef = useRef(false);
  const blinkCountRef = useRef(0);
  const faceMissingRef = useRef(0);
  const framesRef = useRef(0);
  const offFramesRef = useRef(0);
  const recordStartRef = useRef(0);

  const release = useCallback(() => {
    if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
    rafRef.current = null;
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
    landmarkerRef.current?.close();
    landmarkerRef.current = null;
    if (videoRef.current) {
      videoRef.current.srcObject = null;
      videoRef.current.remove();
      videoRef.current = null;
    }
    modeRef.current = 'idle';
    setStream(null);
  }, []);

  useEffect(() => release, [release]);

  const checkBrightness = (video: HTMLVideoElement) => {
    if (!canvasRef.current) {
      canvasRef.current = document.createElement('canvas');
      canvasRef.current.width = 32;
      canvasRef.current.height = 24;
    }
    const ctx = canvasRef.current.getContext('2d', { willReadFrequently: true });
    if (!ctx) return;
    ctx.drawImage(video, 0, 0, 32, 24);
    const data = ctx.getImageData(0, 0, 32, 24).data;
    let sum = 0;
    for (let i = 0; i < data.length; i += 4) {
      sum += 0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2];
    }
    brightnessOkRef.current = sum / (data.length / 4) > 55;
  };

  const extractFrame = (now: number): FaceFrame | null => {
    const video = videoRef.current;
    const lm = landmarkerRef.current;
    if (!video || !lm || video.readyState < 2) return null;

    const result = lm.detectForVideo(video, now);
    const points = result.faceLandmarks?.[0];
    const shapes = result.faceBlendshapes?.[0]?.categories ?? [];
    const t = now - t0Ref.current;

    if (!points || points.length < 455) {
      return { t, faceDetected: false, yaw: 0, pitch: 0, gazeH: 0, gazeV: 0, noseX: 0, noseY: 0, faceWidth: 0, blink: false };
    }

    const score = (name: string) => shapes.find((c) => c.categoryName === name)?.score ?? 0;
    const nose = points[1];
    const leftCheek = points[234];
    const rightCheek = points[454];
    const faceWidth = Math.max(0.01, Math.abs(rightCheek.x - leftCheek.x));
    const yaw = (nose.x - (leftCheek.x + rightCheek.x) / 2) / faceWidth;
    const eyeMidY = (points[33].y + points[263].y) / 2;
    const chinY = points[152].y;
    const pitch = (nose.y - eyeMidY) / Math.max(0.01, chinY - eyeMidY);
    const gazeH =
      (score('eyeLookOutLeft') + score('eyeLookInRight') - score('eyeLookInLeft') - score('eyeLookOutRight')) / 2;
    const gazeV =
      (score('eyeLookUpLeft') + score('eyeLookUpRight') - score('eyeLookDownLeft') - score('eyeLookDownRight')) / 2;
    const blink = score('eyeBlinkLeft') > 0.55 && score('eyeBlinkRight') > 0.55;

    return { t, faceDetected: true, yaw, pitch, gazeH, gazeV, noseX: nose.x, noseY: nose.y, faceWidth, blink };
  };

  const classifyOff = (f: FaceFrame): { off: boolean } => {
    const b = baselineRef.current;
    let candidate = !f.faceDetected;
    let down = false;
    if (f.faceDetected && b) {
      const horizontal = Math.abs(f.yaw - b.yaw) > C.yawThreshold || Math.abs(f.gazeH - b.gazeH) > C.gazeHThreshold;
      const up = f.pitch - b.pitch < -C.pitchUpThreshold || f.gazeV - b.gazeV > 0.35;
      down = f.pitch - b.pitch > C.downwardThreshold || f.gazeV - b.gazeV < -0.35;
      candidate = horizontal || up;
    }
    offRunRef.current = candidate ? offRunRef.current + 1 : 0;
    downRunRef.current = down && !candidate ? downRunRef.current + 1 : 0;
    return { off: offRunRef.current >= C.offScreenMinFrames || downRunRef.current >= C.downwardMinFrames };
  };

  const record = (f: FaceFrame, off: boolean) => {
    const minute = Math.floor((f.t - recordStartRef.current) / 60000);
    let m = minutesRef.current.get(minute);
    if (!m) {
      m = { minute, frames: 0, offFrames: 0, offEvents: 0, headPath: 0 };
      minutesRef.current.set(minute, m);
    }
    m.frames += 1;
    framesRef.current += 1;
    if (!f.faceDetected) faceMissingRef.current += 1;
    if (off) {
      m.offFrames += 1;
      offFramesRef.current += 1;
      if (!wasOffRef.current) m.offEvents += 1;
    }
    wasOffRef.current = off;

    if (f.faceDetected) {
      if (lastNoseRef.current) {
        const d = Math.hypot(f.noseX - lastNoseRef.current.x, f.noseY - lastNoseRef.current.y) / f.faceWidth;
        if (d > C.headNoiseFloor) m.headPath += d;
      }
      lastNoseRef.current = { x: f.noseX, y: f.noseY };
      if (f.blink && !wasBlinkRef.current) blinkCountRef.current += 1;
      wasBlinkRef.current = f.blink;
    } else {
      lastNoseRef.current = null;
    }
  };

  const loop = useCallback(function tick() {
    const now = performance.now();
    const video = videoRef.current;

    if (video && now - lastSampleRef.current >= C.sampleEveryMs) {
      lastSampleRef.current = now;
      if (now - lastBrightnessRef.current > 1000) {
        lastBrightnessRef.current = now;
        checkBrightness(video);
      }
      const f = extractFrame(now);
      if (f) {
        let off = false;
        if (modeRef.current === 'calibrating' && f.faceDetected) calibFramesRef.current.push(f);
        if (modeRef.current === 'recording') {
          off = classifyOff(f).off;
          record(f, off);
        } else if (baselineRef.current) {
          off = classifyOff(f).off;
        }
        if (now - lastLiveUpdateRef.current > 250) {
          lastLiveUpdateRef.current = now;
          setLive({
            faceDetected: f.faceDetected,
            offScreen: off,
            brightnessOk: brightnessOkRef.current,
            centered: f.faceDetected && f.noseX > 0.32 && f.noseX < 0.68 && f.faceWidth > 0.15,
          });
        }
      }
    }
    rafRef.current = requestAnimationFrame(tick);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const start = useCallback(async (): Promise<boolean> => {
    if (streamRef.current) return true;
    setStatus('loading');
    setError(null);
    try {
      if (!navigator.mediaDevices?.getUserMedia) throw new Error('Browser ini tidak mendukung akses kamera.');
      const s = await navigator.mediaDevices.getUserMedia({
        video: { width: 640, height: 480, facingMode: 'user' },
        audio: false,
      });
      streamRef.current = s;

      const video = document.createElement('video');
      video.muted = true;
      video.playsInline = true;
      video.setAttribute('aria-hidden', 'true');
      video.style.cssText = 'position:fixed;left:0;top:0;width:2px;height:2px;opacity:0;pointer-events:none';
      document.body.appendChild(video);
      video.srcObject = s;
      await video.play();
      videoRef.current = video;

      const fileset = await FilesetResolver.forVisionTasks(C.wasmUrl);
      const options = (delegate: 'GPU' | 'CPU') => ({
        baseOptions: { modelAssetPath: C.modelUrl, delegate },
        runningMode: 'VIDEO' as const,
        numFaces: 1,
        outputFaceBlendshapes: true,
      });
      try {
        landmarkerRef.current = await FaceLandmarker.createFromOptions(fileset, options('GPU'));
      } catch {
        landmarkerRef.current = await FaceLandmarker.createFromOptions(fileset, options('CPU'));
      }

      t0Ref.current = performance.now();
      setStream(s);
      setStatus('ready');
      rafRef.current = requestAnimationFrame(loop);
      return true;
    } catch (err) {
      release();
      setStatus('error');
      const name = err instanceof DOMException ? err.name : '';
      setError(
        name === 'NotAllowedError'
          ? 'Izin kamera ditolak. Izinkan kamera lewat ikon gembok di address bar, lalu coba lagi.'
          : name === 'NotFoundError'
          ? 'Kamera tidak ditemukan di perangkat ini.'
          : err instanceof Error
          ? err.message
          : 'Kamera atau model MediaPipe gagal dimuat. Pastikan internet tersambung.'
      );
      return false;
    }
  }, [loop, release]);

  const calibrate = useCallback(async (): Promise<GazeBaseline | null> => {
    calibFramesRef.current = [];
    baselineRef.current = null;
    setBaseline(null);
    modeRef.current = 'calibrating';
    const begin = performance.now();

    await new Promise<void>((resolve) => {
      const tick = () => {
        const p = Math.min(1, (performance.now() - begin) / C.calibrationMs);
        setCalibrationProgress(p);
        if (p >= 1) resolve();
        else setTimeout(tick, 100);
      };
      tick();
    });

    modeRef.current = 'idle';
    const frames = calibFramesRef.current;
    if (frames.length < 20) return null; // wajah terlalu jarang terdeteksi
    const b: GazeBaseline = {
      yaw: median(frames.map((f) => f.yaw)),
      pitch: median(frames.map((f) => f.pitch)),
      gazeH: median(frames.map((f) => f.gazeH)),
      gazeV: median(frames.map((f) => f.gazeV)),
      samples: frames.length,
    };
    baselineRef.current = b;
    setBaseline(b);
    return b;
  }, []);

  const startRecording = useCallback(() => {
    minutesRef.current = new Map();
    offRunRef.current = 0;
    downRunRef.current = 0;
    wasOffRef.current = false;
    lastNoseRef.current = null;
    wasBlinkRef.current = false;
    blinkCountRef.current = 0;
    faceMissingRef.current = 0;
    framesRef.current = 0;
    offFramesRef.current = 0;
    recordStartRef.current = performance.now() - t0Ref.current;
    modeRef.current = 'recording';
  }, []);

  const stopRecording = useCallback((): VisionSummary => {
    modeRef.current = 'idle';
    const perMinute = [...minutesRef.current.values()].sort((a, b) => a.minute - b.minute);
    const frames = Math.max(1, framesRef.current);
    const minutes = Math.max(1, (framesRef.current * C.sampleEveryMs) / 60000);
    const totalHead = perMinute.reduce((a, m) => a + m.headPath, 0);
    return {
      framesAnalyzed: framesRef.current,
      faceMissingPercent: Math.round((faceMissingRef.current / frames) * 100),
      offScreenPercent: Math.round((offFramesRef.current / frames) * 1000) / 10,
      offScreenEvents: perMinute.reduce((a, m) => a + m.offEvents, 0),
      headMovementPerMin: Math.round((totalHead / minutes) * 100) / 100,
      blinkCount: blinkCountRef.current,
      perMinute,
    };
  }, []);

  const stop = useCallback(() => {
    release();
    setStatus('idle');
    setLive(INITIAL_LIVE);
  }, [release]);

  return {
    status,
    error,
    stream,
    live,
    calibrationProgress,
    baseline,
    start,
    calibrate,
    startRecording,
    stopRecording,
    stop,
  };
}
