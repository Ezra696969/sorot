import { useEffect, useRef, useState, useCallback } from 'react';
import type { CognitiveTrial, StimulusType, TelemetryMetrics } from '../types/sorot';
import { computeTelemetryMetrics } from '../utils/adhdAnalyzer';
import { useMediaPipeTracker } from '../hooks/useMediaPipeTracker';
import { Zap, AlertCircle, Camera, ShieldCheck, Loader2, Clock } from 'lucide-react';

interface CognitiveTestViewProps {
  onComplete: (metrics: TelemetryMetrics) => void;
}

type TestMode = 'standard' | 'quick';

const STIMULUS_DURATION_MS = 950;
const ISI_MS = 450;

export function CognitiveTestView({ onComplete }: CognitiveTestViewProps) {
  const [phase, setPhase] = useState<'ready' | 'calibrating' | 'running'>('ready');
  const [testMode, setTestMode] = useState<TestMode>('standard');
  const [cameraEnabled, setCameraEnabled] = useState<boolean>(true);
  const [cameraActive, setCameraActive] = useState<boolean>(false);
  const [isPreparingCamera, setIsPreparingCamera] = useState<boolean>(false);
  const [cameraWarning, setCameraWarning] = useState<string | null>(null);

  const [trialIndex, setTrialIndex] = useState(0);
  const [currentStimulus, setCurrentStimulus] = useState<{
    type: StimulusType;
    symbol: string;
  } | null>(null);
  const [feedback, setFeedback] = useState<'hit' | 'false_alarm' | null>(null);

  const totalTrials = testMode === 'standard' ? 80 : 20;

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const cameraActiveRef = useRef<boolean>(false);

  const trialsRef = useRef<CognitiveTrial[]>([]);
  const trialStartRef = useRef<number>(0);
  const respondedRef = useRef<boolean>(false);
  const currentTrialDataRef = useRef<{ type: StimulusType; symbol: string; id: number } | null>(
    null
  );
  const jitterCountRef = useRef<number>(0);
  const lastMousePosRef = useRef<{ x: number; y: number } | null>(null);

  const {
    status: trackerStatus,
    errorMessage,
    liveState,
    startCamera,
    calibrateBaseline,
    startTracking,
    stopTracking,
  } = useMediaPipeTracker();

  const handleStartTest = async () => {
    setCameraWarning(null);
    trialsRef.current = [];
    jitterCountRef.current = 0;

    if (cameraEnabled && videoRef.current) {
      setIsPreparingCamera(true);
      const ok = await startCamera(videoRef.current);
      setIsPreparingCamera(false);

      if (ok && videoRef.current) {
        cameraActiveRef.current = true;
        setCameraActive(true);
        setPhase('calibrating');
        await calibrateBaseline(videoRef.current, 1800);
        if (videoRef.current) {
          startTracking(videoRef.current);
        }
        setPhase('running');
      } else {
        cameraActiveRef.current = false;
        setCameraActive(false);
        setCameraWarning(
          errorMessage ||
            'Kamera atau model MediaPipe gagal dimuat. Anda tetap dapat melanjutkan tes tanpa kamera.'
        );
      }
      return;
    }

    cameraActiveRef.current = false;
    setCameraActive(false);
    setPhase('running');
  };

  const handleStartWithoutCamera = () => {
    setCameraEnabled(false);
    setCameraWarning(null);
    cameraActiveRef.current = false;
    setCameraActive(false);
    trialsRef.current = [];
    jitterCountRef.current = 0;
    setPhase('running');
  };

  const handleResponse = useCallback(() => {
    if (phase !== 'running' || !currentTrialDataRef.current || respondedRef.current) return;

    respondedRef.current = true;
    const rt = Math.round(performance.now() - trialStartRef.current);
    const { type, symbol, id } = currentTrialDataRef.current;
    const isCorrect = type === 'go';

    setFeedback(isCorrect ? 'hit' : 'false_alarm');

    trialsRef.current.push({
      id,
      stimulus: type,
      symbol,
      responded: true,
      reactionTimeMs: rt,
      correct: isCorrect,
      timestamp: Date.now(),
    });
  }, [phase]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code === 'Space') {
        e.preventDefault();
        handleResponse();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleResponse]);

  useEffect(() => {
    if (phase !== 'running') return;

    let cancelled = false;
    let timer1: number;
    let timer2: number;

    const runTrial = (idx: number) => {
      if (cancelled) return;
      if (idx >= totalTrials) {
        const visionMetrics = cameraActiveRef.current ? stopTracking() : null;
        const metrics = computeTelemetryMetrics(
          trialsRef.current,
          jitterCountRef.current,
          visionMetrics
        );
        onComplete(metrics);
        return;
      }

      setTrialIndex(idx + 1);
      setFeedback(null);
      respondedRef.current = false;

      // 75% Go (Target: Lingkaran Biru), 25% No-Go (Pengecoh: Segitiga Oranye)
      const isGo = Math.random() < 0.75;
      const stim = isGo
        ? { type: 'go' as const, symbol: '●' }
        : { type: 'nogo' as const, symbol: '▲' };

      currentTrialDataRef.current = { ...stim, id: idx + 1 };
      setCurrentStimulus(stim);
      trialStartRef.current = performance.now();

      timer1 = window.setTimeout(() => {
        if (cancelled) return;
        if (!respondedRef.current && currentTrialDataRef.current) {
          const { type, symbol, id } = currentTrialDataRef.current;
          trialsRef.current.push({
            id,
            stimulus: type,
            symbol,
            responded: false,
            reactionTimeMs: null,
            correct: type === 'nogo',
            timestamp: Date.now(),
          });
        }
        currentTrialDataRef.current = null;
        setCurrentStimulus(null);
        setFeedback(null);

        timer2 = window.setTimeout(() => {
          runTrial(idx + 1);
        }, ISI_MS);
      }, STIMULUS_DURATION_MS);
    };

    runTrial(0);

    return () => {
      cancelled = true;
      window.clearTimeout(timer1);
      window.clearTimeout(timer2);
    };
  }, [phase, totalTrials, onComplete, stopTracking]);

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    if (phase !== 'running') return;
    if (lastMousePosRef.current) {
      const dx = Math.abs(e.clientX - lastMousePosRef.current.x);
      const dy = Math.abs(e.clientY - lastMousePosRef.current.y);
      if (dx + dy > 35) {
        jitterCountRef.current += 1;
      }
    }
    lastMousePosRef.current = { x: e.clientX, y: e.clientY };
  };

  return (
    <div className="card-panel" onMouseMove={handleMouseMove}>
      {/* Keep video element mounted across all phases so srcObject never drops */}
      <div className={phase === 'running' && cameraActive ? 'pip-camera-box' : 'pip-hidden'}>
        <video ref={videoRef} muted playsInline className="pip-video" />
        {phase === 'running' && cameraActive && (
          <div
            className={`pip-status-pill ${
              !liveState.faceDetected || liveState.lookingAway ? 'distracted' : 'focused'
            }`}
          >
            <span className="pip-dot" />
            <span>
              {!liveState.faceDetected
                ? 'MediaPipe AI • Wajah Tidak Terlihat'
                : liveState.lookingAway
                ? 'MediaPipe AI • Pandangan Terdistraksi'
                : 'MediaPipe AI • Fokus Terdeteksi'}
            </span>
          </div>
        )}
      </div>

      {phase === 'ready' && (
        <>
          <div className="step-label">Langkah 1 dari 2 • Tes Kognitif Mikro (CPT)</div>
          <h2>Aturan Main (Go / No-Go)</h2>
          <p className="panel-desc">
            AI akan mengukur konsistensi waktu reaksi, kontrol impulsivitas, stabilitas kursor, dan
            fokus visual Anda selama tugas berlangsung.
          </p>

          <div className="rules-box">
            <div className="rule-item">
              <span className="stim-preview go">●</span>
              <div>
                <strong>Lingkaran Biru (GO):</strong> Tekan <strong>Spasi</strong> atau{' '}
                <strong>klik area tes</strong> secepat mungkin.
              </div>
            </div>
            <div className="rule-item">
              <span className="stim-preview nogo">▲</span>
              <div>
                <strong>Segitiga Oranye (NO-GO):</strong> <strong>Jangan</strong> tekan apa pun!
                Tahan impuls Anda.
              </div>
            </div>
          </div>

          <div className="mode-selector-block">
            <div className="mode-selector-label">
              <Clock size={15} />
              <span>Pilih Mode Durasi Tes</span>
            </div>
            <div className="mode-grid">
              <button
                type="button"
                className={`mode-card ${testMode === 'standard' ? 'active' : ''}`}
                onClick={() => setTestMode('standard')}
              >
                <div className="mode-card-head">
                  <strong>Standar (2 Menit)</strong>
                  <span className="mode-badge">Direkomendasikan</span>
                </div>
                <p>80 stimulus • Lebih akurat memicu dan mendeteksi penurunan fokus (focus decay).</p>
              </button>
              <button
                type="button"
                className={`mode-card ${testMode === 'quick' ? 'active' : ''}`}
                onClick={() => setTestMode('quick')}
              >
                <div className="mode-card-head">
                  <strong>Demo Cepat (30 Detik)</strong>
                </div>
                <p>20 stimulus • Cocok untuk mencoba alur aplikasi atau presentasi singkat.</p>
              </button>
            </div>
          </div>

          <div
            className={`camera-toggle-card ${cameraEnabled ? 'active' : ''}`}
            onClick={() => !isPreparingCamera && setCameraEnabled((prev) => !prev)}
            role="button"
            tabIndex={0}
          >
            <div className="camera-toggle-info">
              <div className="camera-toggle-title">
                <Camera size={18} />
                <span>Aktifkan AI Kamera (MediaPipe FaceLandmarker)</span>
              </div>
              <p className="camera-toggle-desc">
                Termasuk kalibrasi netral 2 detik untuk melacak pergeseran pandangan, kegelisahan
                kepala, dan kedipan secara real-time.
              </p>
              <div className="privacy-badge">
                <ShieldCheck size={13} />
                <span>100% lokal di browser, video tidak pernah dikirim ke server</span>
              </div>
            </div>
            <div className={`toggle-switch ${cameraEnabled ? 'on' : ''}`}>
              <div className="toggle-knob" />
            </div>
          </div>

          {cameraWarning && (
            <div className="camera-warning-box">
              <AlertCircle size={16} />
              <div className="camera-warning-content">
                <span>{cameraWarning}</span>
                <button
                  type="button"
                  className="text-link-btn"
                  onClick={handleStartWithoutCamera}
                >
                  Lanjutkan Tanpa Kamera →
                </button>
              </div>
            </div>
          )}

          <button
            className="primary-btn"
            onClick={handleStartTest}
            disabled={isPreparingCamera || trackerStatus === 'loading'}
          >
            {isPreparingCamera || trackerStatus === 'loading' ? (
              <>
                <Loader2 size={18} className="spin-icon" />
                <span>Memuat model MediaPipe...</span>
              </>
            ) : (
              <>
                <Zap size={18} />
                <span>Saya Siap, Mulai Tes</span>
              </>
            )}
          </button>
        </>
      )}

      {phase === 'calibrating' && (
        <div className="calibration-box">
          <div className="step-label">Kalibrasi MediaPipe (2 Detik)</div>
          <div className="calibration-crosshair">+</div>
          <p className="calibration-hint">
            Tatap titik tengah layar dengan posisi kepala netral dan santai...
          </p>
        </div>
      )}

      {phase === 'running' && (
        <>
          <div className="progress-header">
            <span>
              Stimulus {trialIndex} / {totalTrials}
            </span>
            <div className="progress-bar">
              <div
                className="progress-fill"
                style={{ width: `${(trialIndex / totalTrials) * 100}%` }}
              />
            </div>
          </div>

          <div
            className={`stimulus-arena ${feedback ? `feedback-${feedback}` : ''}`}
            onClick={handleResponse}
            role="button"
            tabIndex={0}
          >
            {currentStimulus ? (
              <div className={`stimulus-shape ${currentStimulus.type}`}>{currentStimulus.symbol}</div>
            ) : (
              <div className="stimulus-fixation">+</div>
            )}
          </div>

          <div className="arena-hint">
            <AlertCircle size={14} />
            <span>Tekan Spasi atau klik kotak di atas saat muncul ● (Lingkaran Biru)</span>
          </div>
        </>
      )}
    </div>
  );
}
