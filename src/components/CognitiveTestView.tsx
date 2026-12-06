import { useCallback, useEffect, useRef, useState } from 'react';
import { Pause, Play } from 'lucide-react';
import { CameraPreview } from './CameraPreview';
import { Mascot } from './Mascot';
import { TEST_CONFIG as T } from '../config';
import type { FaceTracker } from '../hooks/useFaceTracker';
import type { ResponseMethod, StimulusType, TestMode, TestResult, Trial } from '../types/sorot';

interface CognitiveTestViewProps {
  tracker: FaceTracker;
  method: ResponseMethod;
  mode: TestMode;
  onComplete: (result: TestResult) => void;
}

type Phase = 'intro' | 'practice' | 'practiceDone' | 'running' | 'paused';
type Feedback = 'benar' | 'terlewat' | 'harusnya-ditahan' | null;

// Urutan dengan proporsi No-Go yang pasti (bukan acak per trial),
// maksimal 2 No-Go berturut-turut, dan 3 stimulus pertama selalu Go.
function buildSequence(n: number): StimulusType[] {
  const nogo = Math.round(n * T.nogoRatio);
  for (let attempt = 0; attempt < 500; attempt++) {
    const seq: StimulusType[] = [...Array(nogo).fill('nogo'), ...Array(n - nogo).fill('go')];
    for (let i = seq.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [seq[i], seq[j]] = [seq[j], seq[i]];
    }
    if (seq.slice(0, 3).some((s) => s === 'nogo')) continue;
    let run = 0;
    let ok = true;
    for (const s of seq) {
      run = s === 'nogo' ? run + 1 : 0;
      if (run > T.maxNogoInRow) { ok = false; break; }
    }
    if (ok) return seq;
  }
  return Array.from({ length: n }, (_, i) => (i % 4 === 3 ? 'nogo' : 'go'));
}

const PRACTICE: StimulusType[] = ['go', 'go', 'nogo', 'go', 'go', 'nogo', 'go', 'go'];
const randIsi = () => T.isiMinMs + Math.random() * (T.isiMaxMs - T.isiMinMs);
const fmt = (ms: number) => {
  const s = Math.max(0, Math.round(ms / 1000));
  return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
};

export function CognitiveTestView({ tracker, method, mode, onComplete }: CognitiveTestViewProps) {
  const total = T[mode].trials;
  const estMs = total * (T.stimulusMs + (T.isiMinMs + T.isiMaxMs) / 2);

  const [phase, setPhase] = useState<Phase>('intro');
  const [shown, setShown] = useState<StimulusType | null>(null);
  const [trialNo, setTrialNo] = useState(0);
  const [feedback, setFeedback] = useState<Feedback>(null);
  const [elapsed, setElapsed] = useState(0);

  const phaseRef = useRef<Phase>('intro');
  const seqRef = useRef<StimulusType[]>([]);
  const nextIndexRef = useRef(0);
  const trialsRef = useRef<Trial[]>([]);
  const strayRef = useRef(0);
  const pausedOnceRef = useRef(false);
  const startAbsRef = useRef(0);
  const timersRef = useRef<number[]>([]);
  const currentRef = useRef<{
    index: number;
    stimulus: StimulusType;
    onsetAbs: number;
    responded: boolean;
    rt: number | null;
  } | null>(null);

  const setPhaseBoth = (p: Phase) => {
    phaseRef.current = p;
    setPhase(p);
  };

  const clearTimers = () => {
    timersRef.current.forEach((t) => window.clearTimeout(t));
    timersRef.current = [];
  };
  useEffect(() => clearTimers, []);

  const finish = useCallback(() => {
    clearTimers();
    const vision = tracker.stopRecording();
    onComplete({
      mode,
      method,
      durationMs: performance.now() - startAbsRef.current,
      trials: trialsRef.current,
      strayResponses: strayRef.current,
      paused: pausedOnceRef.current,
      vision,
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode, method, onComplete]);

  const runTrial = useCallback(
    function run(i: number) {
      const practice = phaseRef.current === 'practice';
      const seq = seqRef.current;
      if (i >= seq.length) {
        currentRef.current = null;
        setShown(null);
        if (practice) setPhaseBoth('practiceDone');
        else finish();
        return;
      }
      nextIndexRef.current = i;
      setTrialNo(i + 1);
      setFeedback(null);
      setShown(seq[i]);
      currentRef.current = { index: i, stimulus: seq[i], onsetAbs: performance.now(), responded: false, rt: null };

      timersRef.current.push(
        window.setTimeout(() => setShown(null), T.stimulusMs),
        window.setTimeout(() => {
          const c = currentRef.current;
          if (!c) return;
          if (practice) {
            setFeedback(
              c.stimulus === 'go' ? (c.responded ? 'benar' : 'terlewat') : c.responded ? 'harusnya-ditahan' : 'benar'
            );
          } else {
            trialsRef.current.push({
              index: c.index,
              stimulus: c.stimulus,
              onsetMs: c.onsetAbs - startAbsRef.current,
              responded: c.responded,
              rtMs: c.rt,
              anticipatory: c.rt !== null && c.rt < T.anticipatoryMs,
            });
          }
          currentRef.current = null;
        }, T.responseWindowMs),
        window.setTimeout(() => run(i + 1), T.stimulusMs + randIsi() + (practice ? 300 : 0))
      );
    },
    [finish]
  );

  const respond = useCallback(() => {
    const p = phaseRef.current;
    if (p !== 'running' && p !== 'practice') return;
    const now = performance.now();
    const c = currentRef.current;
    if (c && !c.responded && now - c.onsetAbs <= T.responseWindowMs) {
      c.responded = true;
      c.rt = Math.round(now - c.onsetAbs);
    } else if (p === 'running') {
      strayRef.current += 1; // respons di luar jendela stimulus
    }
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.code !== 'Space') return;
      e.preventDefault();
      if (!e.repeat) respond();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [respond]);

  // jeda otomatis kalau tab ditinggalkan
  useEffect(() => {
    const onVis = () => {
      if (document.hidden && phaseRef.current === 'running') pause();
    };
    document.addEventListener('visibilitychange', onVis);
    return () => document.removeEventListener('visibilitychange', onVis);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // jam tes
  useEffect(() => {
    if (phase !== 'running') return;
    const id = window.setInterval(() => setElapsed(performance.now() - startAbsRef.current), 500);
    return () => window.clearInterval(id);
  }, [phase]);

  const startPractice = () => {
    seqRef.current = PRACTICE;
    setPhaseBoth('practice');
    timersRef.current.push(window.setTimeout(() => runTrial(0), 800));
  };

  const startTest = () => {
    seqRef.current = buildSequence(total);
    trialsRef.current = [];
    strayRef.current = 0;
    startAbsRef.current = performance.now() + 1000;
    tracker.startRecording();
    setPhaseBoth('running');
    timersRef.current.push(window.setTimeout(() => runTrial(0), 1000));
  };

  function pause() {
    clearTimers();
    currentRef.current = null; // trial yang sedang berjalan dibuang
    setShown(null);
    pausedOnceRef.current = true;
    setPhaseBoth('paused');
  }

  const resume = () => {
    setPhaseBoth('running');
    timersRef.current.push(window.setTimeout(() => runTrial(nextIndexRef.current + 1), 1000));
  };

  const camera = (
    <div className="pip">
      <CameraPreview stream={tracker.stream} className="pip-video" />
      <span className={`pip-status ${tracker.live.faceDetected ? 'on' : 'off'}`}>
        {tracker.live.faceDetected ? 'Wajah terdeteksi' : 'Wajah tidak terlihat'}
      </span>
    </div>
  );

  if (phase === 'intro' || phase === 'practiceDone') {
    return (
      <div className="stack-lg">
        <div className="card intro-card">
          <Mascot size={180} mood={phase === 'intro' ? 'focus' : 'cheer'} bubbleSide="top" message={phase === 'intro' ? 'Biru: tekan. Oranye: tahan!' : 'Latihan beres. Sekarang serius ya!'} />
          <div className="stack-md">
          <span className="eyebrow">Sub-tes 1 dari 3 · Go/No-Go</span>
          <h1 className="h1">{phase === 'intro' ? 'Aturan tes' : 'Latihan selesai'}</h1>
          <div className="rules">
            <div><span className="stim stim-go stim-sm" aria-hidden="true" /><p><strong>Lingkaran biru:</strong> tekan <kbd>spasi</kbd> (atau klik/sentuh area tes) secepat mungkin.</p></div>
            <div><span className="stim stim-nogo stim-sm" aria-hidden="true" /><p><strong>Segitiga oranye:</strong> jangan tekan apa pun.</p></div>
          </div>
          <p className="muted">
            {phase === 'intro'
              ? 'Mulai dengan 8 stimulus latihan yang tidak dihitung. Kamu akan diberi tahu benar atau salah.'
              : `Tes sebenarnya berisi ${total} stimulus (±${Math.round(estMs / 60000)} menit) tanpa umpan balik. Tetap tatap tengah layar sampai selesai.`}
          </p>
          <button type="button" className="btn btn-primary btn-lg self-start" onClick={phase === 'intro' ? startPractice : startTest}>
            {phase === 'intro' ? 'Mulai latihan' : 'Mulai tes'}
          </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="stack-md">
      <div className="test-head">
        <div className="test-progress">
          <div className="row-between small">
            <strong>{phase === 'practice' ? 'Latihan' : 'Tes fokus'} · {trialNo} / {phase === 'practice' ? PRACTICE.length : total}</strong>
            {phase !== 'practice' && <span className="muted">{fmt(elapsed)} / ±{fmt(estMs)}</span>}
          </div>
          <div className="bar"><div style={{ width: `${(trialNo / (phase === 'practice' ? PRACTICE.length : total)) * 100}%` }} /></div>
        </div>
        {phase === 'running' && (
          <button type="button" className="btn btn-outline" onClick={pause}><Pause size={16} aria-hidden="true" /> Jeda</button>
        )}
        {phase === 'paused' && (
          <button type="button" className="btn btn-primary" onClick={resume}><Play size={16} aria-hidden="true" /> Lanjutkan</button>
        )}
      </div>

      <div className="arena" onPointerDown={(e) => { e.preventDefault(); respond(); }} role="application" aria-label="Area tes">
        {phase === 'paused' ? (
          <p className="stage-hint">Tes dijeda. Jeda membuat ukuran daya tahan fokus kurang akurat.</p>
        ) : shown === 'go' ? (
          <span className="stim stim-go" />
        ) : shown === 'nogo' ? (
          <span className="stim stim-nogo" />
        ) : (
          <span className="fixation">+</span>
        )}
        {phase === 'practice' && feedback && (
          <span className={`feedback ${feedback === 'benar' ? 'good' : 'bad'}`}>
            {feedback === 'benar' ? 'Tepat' : feedback === 'terlewat' ? 'Terlewat, tekan saat biru' : 'Harusnya ditahan'}
          </span>
        )}
        {camera}
      </div>
      <p className="muted small center">Skor tidak ditampilkan selama tes supaya kamu tidak terpengaruh.</p>
    </div>
  );
}
