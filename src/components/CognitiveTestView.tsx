import { useEffect, useRef, useState, useCallback } from 'react';
import type {
  CognitiveTrial,
  StimulusType,
  StroopMetrics,
  TelemetryMetrics,
  TimeEstimationMetrics,
  VisionMetrics,
} from '../types/sorot';
import { computeTelemetryMetrics } from '../utils/adhdAnalyzer';
import { useMediaPipeTracker } from '../hooks/useMediaPipeTracker';
import { Zap, AlertCircle, Camera, ShieldCheck, Loader2, Clock, Timer, Play, Square } from 'lucide-react';

interface CognitiveTestViewProps {
  onComplete: (metrics: TelemetryMetrics) => void;
}

type TestMode = 'standard' | 'quick';
type Phase =
  | 'ready'
  | 'calibrating'
  | 'cpt_running'
  | 'stroop_intro'
  | 'stroop_running'
  | 'time_intro'
  | 'time_running';

const CPT_STIMULUS_MS = 950;

const STROOP_COLORS = [
  { key: 'red', label: 'MERAH', hex: '#fb7185', shortcut: '1' },
  { key: 'blue', label: 'BIRU', hex: '#38bdf8', shortcut: '2' },
  { key: 'green', label: 'HIJAU', hex: '#34d399', shortcut: '3' },
  { key: 'yellow', label: 'KUNING', hex: '#fbbf24', shortcut: '4' },
] as const;

type ColorKey = (typeof STROOP_COLORS)[number]['key'];

interface StroopTrialItem {
  word: string;
  inkKey: ColorKey;
  inkHex: string;
  congruent: boolean;
}

function generateStroopTrial(): StroopTrialItem {
  const wordObj = STROOP_COLORS[Math.floor(Math.random() * STROOP_COLORS.length)];
  const congruent = Math.random() < 0.35;
  let inkObj = wordObj;
  if (!congruent) {
    const others = STROOP_COLORS.filter((c) => c.key !== wordObj.key);
    inkObj = others[Math.floor(Math.random() * others.length)];
  }
  return {
    word: wordObj.label,
    inkKey: inkObj.key,
    inkHex: inkObj.hex,
    congruent,
  };
}

export function CognitiveTestView({ onComplete }: CognitiveTestViewProps) {
  const [phase, setPhase] = useState<Phase>('ready');
  const [testMode, setTestMode] = useState<TestMode>('standard');
  const [cameraEnabled, setCameraEnabled] = useState<boolean>(true);
  const [cameraActive, setCameraActive] = useState<boolean>(false);
  const [isPreparingCamera, setIsPreparingCamera] = useState<boolean>(false);
  const [cameraWarning, setCameraWarning] = useState<string | null>(null);

  // Stage 1: CPT Go/No-Go
  const [trialIndex, setTrialIndex] = useState(0);
  const [currentStimulus, setCurrentStimulus] = useState<{
    type: StimulusType;
    symbol: string;
  } | null>(null);
  const [feedback, setFeedback] = useState<'hit' | 'false_alarm' | null>(null);

  // Stage 2: Stroop
  const [stroopIndex, setStroopIndex] = useState(0);
  const [stroopTrial, setStroopTrial] = useState<StroopTrialItem>(() => generateStroopTrial());

  // Stage 3: Time Estimation
  const [timeRoundIdx, setTimeRoundIdx] = useState(0);
  const [timeCounting, setTimeCounting] = useState(false);

  const cptTotalTrials = testMode === 'standard' ? 48 : 16;
  const stroopTotalTrials = testMode === 'standard' ? 16 : 8;
  const timeTargets = testMode === 'standard' ? [5, 7, 9] : [5, 7];

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const cameraActiveRef = useRef<boolean>(false);
  const visionMetricsRef = useRef<VisionMetrics | null>(null);

  const trialsRef = useRef<CognitiveTrial[]>([]);
  const trialStartRef = useRef<number>(0);
  const respondedRef = useRef<boolean>(false);
  const currentTrialDataRef = useRef<{ type: StimulusType; symbol: string; id: number } | null>(
    null
  );
  const jitterCountRef = useRef<number>(0);
  const lastMousePosRef = useRef<{ x: number; y: number } | null>(null);

  const stroopResultsRef = useRef<{ congruent: boolean; correct: boolean; rtMs: number }[]>([]);
  const stroopStartRef = useRef<number>(0);

  const timeStartRef = useRef<number>(0);
  const timeResultsRef = useRef<{ targetSec: number; actualSec: number }[]>([]);

  const {
    status: trackerStatus,
    errorMessage,
    liveState,
    startCamera,
    calibrateBaseline,
    startTracking,
    stopTracking,
  } = useMediaPipeTracker();

  const handleStartBattery = async () => {
    setCameraWarning(null);
    trialsRef.current = [];
    jitterCountRef.current = 0;
    visionMetricsRef.current = null;
    stroopResultsRef.current = [];
    timeResultsRef.current = [];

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
        setPhase('cpt_running');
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
    setPhase('cpt_running');
  };

  const handleStartWithoutCamera = () => {
    setCameraEnabled(false);
    setCameraWarning(null);
    cameraActiveRef.current = false;
    setCameraActive(false);
    trialsRef.current = [];
    jitterCountRef.current = 0;
    visionMetricsRef.current = null;
    stroopResultsRef.current = [];
    timeResultsRef.current = [];
    setPhase('cpt_running');
  };

  const handleCptResponse = useCallback(() => {
    if (phase !== 'cpt_running' || !currentTrialDataRef.current || respondedRef.current) return;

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

  const handleStroopAnswer = useCallback(
    (chosenKey: ColorKey) => {
      if (phase !== 'stroop_running') return;
      const rtMs = Math.round(performance.now() - stroopStartRef.current);
      const correct = chosenKey === stroopTrial.inkKey;

      stroopResultsRef.current.push({
        congruent: stroopTrial.congruent,
        correct,
        rtMs,
      });

      const nextIdx = stroopIndex + 1;
      if (nextIdx >= stroopTotalTrials) {
        setTimeRoundIdx(0);
        setTimeCounting(false);
        setPhase('time_intro');
      } else {
        setStroopIndex(nextIdx);
        setStroopTrial(generateStroopTrial());
        stroopStartRef.current = performance.now();
      }
    },
    [phase, stroopTrial, stroopIndex, stroopTotalTrials]
  );

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (phase === 'cpt_running' && e.code === 'Space') {
        e.preventDefault();
        handleCptResponse();
      } else if (phase === 'stroop_running') {
        const match = STROOP_COLORS.find((c) => c.shortcut === e.key);
        if (match) {
          e.preventDefault();
          handleStroopAnswer(match.key);
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [phase, handleCptResponse, handleStroopAnswer]);

  // Stage 1 CPT Loop with Variable ISI (350ms vs 1050ms)
  useEffect(() => {
    if (phase !== 'cpt_running') return;

    let cancelled = false;
    let timer1: number;
    let timer2: number;

    const runTrial = (idx: number) => {
      if (cancelled) return;
      if (idx >= cptTotalTrials) {
        if (cameraActiveRef.current) {
          visionMetricsRef.current = stopTracking();
          cameraActiveRef.current = false;
          setCameraActive(false);
        }
        setPhase('stroop_intro');
        return;
      }

      setTrialIndex(idx + 1);
      setFeedback(null);
      respondedRef.current = false;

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

        // Variable ISI (fast 350ms vs slow 1050ms) to expose sustained attention lapses
        const nextIsi = idx % 2 === 0 ? 350 : 1050;
        timer2 = window.setTimeout(() => {
          runTrial(idx + 1);
        }, nextIsi);
      }, CPT_STIMULUS_MS);
    };

    runTrial(0);

    return () => {
      cancelled = true;
      window.clearTimeout(timer1);
      window.clearTimeout(timer2);
    };
  }, [phase, cptTotalTrials, stopTracking]);

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    if (phase !== 'cpt_running' && phase !== 'stroop_running') return;
    if (lastMousePosRef.current) {
      const dx = Math.abs(e.clientX - lastMousePosRef.current.x);
      const dy = Math.abs(e.clientY - lastMousePosRef.current.y);
      if (dx + dy > 35) {
        jitterCountRef.current += 1;
      }
    }
    lastMousePosRef.current = { x: e.clientX, y: e.clientY };
  };

  const startStroopStage = () => {
    setStroopIndex(0);
    setStroopTrial(generateStroopTrial());
    stroopStartRef.current = performance.now();
    setPhase('stroop_running');
  };

  const finalizeBattery = () => {
    const stroopRows = stroopResultsRef.current;
    const correctCount = stroopRows.filter((r) => r.correct).length;
    const congRts = stroopRows.filter((r) => r.congruent && r.correct).map((r) => r.rtMs);
    const incongRts = stroopRows.filter((r) => !r.congruent && r.correct).map((r) => r.rtMs);

    const avg = (arr: number[]) =>
      arr.length > 0 ? arr.reduce((a, b) => a + b, 0) / arr.length : 0;

    const congruentMeanRtMs = Math.round(avg(congRts));
    const incongruentMeanRtMs = Math.round(avg(incongRts));
    const stroopMetrics: StroopMetrics = {
      totalTrials: stroopRows.length,
      accuracyPercent:
        stroopRows.length > 0 ? Math.round((correctCount / stroopRows.length) * 100) : 100,
      congruentMeanRtMs,
      incongruentMeanRtMs,
      interferenceMs:
        congRts.length > 0 && incongRts.length > 0
          ? Math.max(0, incongruentMeanRtMs - congruentMeanRtMs)
          : 0,
    };

    const tRows = timeResultsRef.current;
    const absErrors = tRows.map(
      (r) => (Math.abs(r.actualSec - r.targetSec) / r.targetSec) * 100
    );
    const signedErrors = tRows.map((r) => r.actualSec - r.targetSec);
    const meanAbsErr = Math.round(avg(absErrors));
    const meanSigned = avg(signedErrors);

    const timeMetrics: TimeEstimationMetrics = {
      rounds: tRows.length,
      meanAbsoluteErrorPercent: meanAbsErr,
      biasDirection:
        meanAbsErr < 10
          ? 'accurate'
          : meanSigned < 0
          ? 'underestimate'
          : 'overestimate',
    };

    const metrics = computeTelemetryMetrics(
      trialsRef.current,
      jitterCountRef.current,
      visionMetricsRef.current,
      stroopMetrics,
      timeMetrics
    );
    onComplete(metrics);
  };

  const handleToggleTimeButton = () => {
    if (!timeCounting) {
      timeStartRef.current = performance.now();
      setTimeCounting(true);
      return;
    }

    const elapsedSec = (performance.now() - timeStartRef.current) / 1000;
    const targetSec = timeTargets[timeRoundIdx];
    timeResultsRef.current.push({ targetSec, actualSec: elapsedSec });
    setTimeCounting(false);

    if (timeRoundIdx + 1 >= timeTargets.length) {
      finalizeBattery();
    } else {
      setTimeRoundIdx((prev) => prev + 1);
    }
  };

  return (
    <div className="card-panel" onMouseMove={handleMouseMove}>
      {/* Keep video element mounted across phases so srcObject never drops */}
      <div className={phase === 'cpt_running' && cameraActive ? 'pip-camera-box' : 'pip-hidden'}>
        <video ref={videoRef} muted playsInline className="pip-video" />
        {phase === 'cpt_running' && cameraActive && (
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
          <div className="step-label">Tahap 1 dari 2 • Baterai Fungsi Eksekutif (3 Sub-tes)</div>
          <h2>Pemetaan Perilaku Kognitif</h2>
          <p className="panel-desc">
            Anda akan menyelesaikan 3 mini-tes singkat: <strong>(1) Go/No-Go CPT</strong>,{' '}
            <strong>(2) Stroop Test</strong>, dan <strong>(3) Persepsi Waktu</strong>.
          </p>

          <div className="rules-box">
            <div className="rule-item">
              <span className="stim-preview go">●</span>
              <div>
                <strong>Sub-tes 1 — Lingkaran Biru (GO):</strong> Tekan <strong>Spasi</strong> atau{' '}
                <strong>klik area tes</strong> secepat mungkin.
              </div>
            </div>
            <div className="rule-item">
              <span className="stim-preview nogo">▲</span>
              <div>
                <strong>Sub-tes 1 — Segitiga Oranye (NO-GO):</strong> <strong>Jangan</strong> tekan
                apa pun! Tahan impuls Anda.
              </div>
            </div>
          </div>

          <div className="mode-selector-block">
            <div className="mode-selector-label">
              <Clock size={15} />
              <span>Pilih Mode Durasi Baterai Tes</span>
            </div>
            <div className="mode-grid">
              <button
                type="button"
                className={`mode-card ${testMode === 'standard' ? 'active' : ''}`}
                onClick={() => setTestMode('standard')}
              >
                <div className="mode-card-head">
                  <strong>Standar (~2 Menit)</strong>
                  <span className="mode-badge">Direkomendasikan</span>
                </div>
                <p>48 Go/No-Go (tempo bervariasi) + 16 Stroop + 3 ronde Estimasi Waktu.</p>
              </button>
              <button
                type="button"
                className={`mode-card ${testMode === 'quick' ? 'active' : ''}`}
                onClick={() => setTestMode('quick')}
              >
                <div className="mode-card-head">
                  <strong>Demo Cepat (~45 Detik)</strong>
                </div>
                <p>16 Go/No-Go + 8 Stroop + 2 ronde Estimasi Waktu untuk uji coba singkat.</p>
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
                Aktif selama Sub-tes 1 dengan kalibrasi 2 detik, debounce 400ms, dan filter kedipan
                mata agar akurat.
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
            onClick={handleStartBattery}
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
                <span>Saya Siap, Mulai Sub-tes 1</span>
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

      {phase === 'cpt_running' && (
        <>
          <div className="progress-header">
            <span>
              Sub-tes 1/3 (Go/No-Go) • {trialIndex} / {cptTotalTrials}
            </span>
            <div className="progress-bar">
              <div
                className="progress-fill"
                style={{ width: `${(trialIndex / cptTotalTrials) * 100}%` }}
              />
            </div>
          </div>

          <div
            className={`stimulus-arena ${feedback ? `feedback-${feedback}` : ''}`}
            onClick={handleCptResponse}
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

      {phase === 'stroop_intro' && (
        <>
          <div className="step-label">Sub-tes 2 dari 3 • Kontrol Interferensi (Stroop Test)</div>
          <h2>Pilih WARNA TINTA, Bukan Tulisannya!</h2>
          <p className="panel-desc">
            Akan muncul kata warna (misalnya tulisan <strong>MERAH</strong> yang dicetak dengan
            tinta <strong style={{ color: '#38bdf8' }}>BIRU</strong>). Tugas Anda adalah menekan
            tombol sesuai <strong>WARNA TINTANYA</strong> secepat dan setepat mungkin ({stroopTotalTrials}{' '}
            soal).
          </p>
          <button type="button" className="primary-btn" onClick={startStroopStage}>
            <Zap size={18} />
            <span>Mulai Sub-tes 2 (Stroop)</span>
          </button>
        </>
      )}

      {phase === 'stroop_running' && (
        <>
          <div className="progress-header">
            <span>
              Sub-tes 2/3 (Stroop) • {stroopIndex + 1} / {stroopTotalTrials}
            </span>
            <div className="progress-bar">
              <div
                className="progress-fill"
                style={{ width: `${((stroopIndex + 1) / stroopTotalTrials) * 100}%` }}
              />
            </div>
          </div>

          <div className="stroop-arena">
            <div className="stroop-word" style={{ color: stroopTrial.inkHex }}>
              {stroopTrial.word}
            </div>
            <p className="stroop-sub">Pilih warna tinta kata di atas (atau tekan angka 1–4)</p>
          </div>

          <div className="stroop-btn-grid">
            {STROOP_COLORS.map((c) => (
              <button
                key={c.key}
                type="button"
                className="stroop-color-btn"
                style={{ borderColor: c.hex, color: c.hex }}
                onClick={() => handleStroopAnswer(c.key)}
              >
                <span className="stroop-shortcut">{c.shortcut}</span>
                <span>{c.label}</span>
              </button>
            ))}
          </div>
        </>
      )}

      {phase === 'time_intro' && (
        <>
          <div className="step-label">Sub-tes 3 dari 3 • Persepsi Waktu (Time Blindness)</div>
          <h2>Estimasi Waktu Tanpa Jam</h2>
          <p className="panel-desc">
            Tekan <strong>Mulai Hitung</strong>, lalu hitung dalam hati tanpa melihat jam. Tekan{' '}
            <strong>Berhenti</strong> ketika Anda merasa target detik sudah tercapai ({timeTargets.length}{' '}
            ronde singkat).
          </p>
          <button
            type="button"
            className="primary-btn"
            onClick={() => setPhase('time_running')}
          >
            <Timer size={18} />
            <span>Mulai Sub-tes 3</span>
          </button>
        </>
      )}

      {phase === 'time_running' && (
        <div className="time-arena">
          <div className="step-label">
            Sub-tes 3/3 • Ronde {timeRoundIdx + 1} dari {timeTargets.length}
          </div>
          <div className="time-target-display">
            Target: <span>{timeTargets[timeRoundIdx]} Detik</span>
          </div>
          <p className="panel-desc">
            {timeCounting
              ? 'Sedang berjalan... Hitung dalam hati dan tekan Berhenti saat Anda merasa waktunya pas.'
              : 'Tekan Mulai Hitung saat Anda siap mengestimasi durasi di atas.'}
          </p>

          <button
            type="button"
            className={`time-action-btn ${timeCounting ? 'counting' : ''}`}
            onClick={handleToggleTimeButton}
          >
            {timeCounting ? (
              <>
                <Square size={20} />
                <span>Berhenti Sekarang!</span>
              </>
            ) : (
              <>
                <Play size={20} />
                <span>Mulai Hitung</span>
              </>
            )}
          </button>
        </div>
      )}
    </div>
  );
}
