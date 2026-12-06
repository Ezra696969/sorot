import { useEffect, useRef, useState, useCallback } from 'react';
import type { CognitiveTrial, StimulusType, TelemetryMetrics } from '../types/sorot';
import { computeTelemetryMetrics } from '../utils/adhdAnalyzer';
import { Zap, AlertCircle } from 'lucide-react';

interface CognitiveTestViewProps {
  onComplete: (metrics: TelemetryMetrics) => void;
}

const TOTAL_TRIALS = 20;
const STIMULUS_DURATION_MS = 950;
const ISI_MS = 450;

export function CognitiveTestView({ onComplete }: CognitiveTestViewProps) {
  const [phase, setPhase] = useState<'ready' | 'running'>('ready');
  const [trialIndex, setTrialIndex] = useState(0);
  const [currentStimulus, setCurrentStimulus] = useState<{
    type: StimulusType;
    symbol: string;
  } | null>(null);
  const [feedback, setFeedback] = useState<'hit' | 'false_alarm' | null>(null);

  const trialsRef = useRef<CognitiveTrial[]>([]);
  const trialStartRef = useRef<number>(0);
  const respondedRef = useRef<boolean>(false);
  const currentTrialDataRef = useRef<{ type: StimulusType; symbol: string; id: number } | null>(
    null
  );
  const jitterCountRef = useRef<number>(0);
  const lastMousePosRef = useRef<{ x: number; y: number } | null>(null);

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
      if (idx >= TOTAL_TRIALS) {
        const metrics = computeTelemetryMetrics(trialsRef.current, jitterCountRef.current);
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
        // Record omission or correct rejection if user did not respond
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
  }, [phase, onComplete]);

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

  if (phase === 'ready') {
    return (
      <div className="card-panel">
        <div className="step-label">Langkah 1 dari 2 • Tes Kognitif Mikro</div>
        <h2>Aturan Main (Go / No-Go)</h2>
        <p className="panel-desc">
          Tes ini berlangsung sekitar <strong>30 detik</strong> ({TOTAL_TRIALS} stimulus). AI akan
          mengukur konsistensi waktu reaksi dan kontrol impulsivitas Anda.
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

        <button className="primary-btn" onClick={() => setPhase('running')}>
          <Zap size={18} />
          <span>Saya Siap, Mulai Tes</span>
        </button>
      </div>
    );
  }

  return (
    <div className="card-panel" onMouseMove={handleMouseMove}>
      <div className="progress-header">
        <span>
          Stimulus {trialIndex} / {TOTAL_TRIALS}
        </span>
        <div className="progress-bar">
          <div
            className="progress-fill"
            style={{ width: `${(trialIndex / TOTAL_TRIALS) * 100}%` }}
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
    </div>
  );
}
