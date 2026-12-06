import { useCallback, useEffect, useRef, useState } from 'react';
import { STROOP_CONFIG as S } from '../config';
import { summarizeStroop } from '../utils/batteryMetrics';
import { CameraPreview } from './CameraPreview';
import { Mascot } from './Mascot';
import type { FaceTracker } from '../hooks/useFaceTracker';
import type { StroopResult, StroopTrial, StroopVariant, TestMode } from '../types/sorot';

// Sub-tes 2: tes interferensi (Stroop), dua versi:
// - "warna": Color-Word Stroop (diadaptasi dari versi Ezra). Pilih WARNA TINTA, abaikan arti kata.
// - "angka": Counting/Number Stroop untuk pengguna buta warna. Hitung JUMLAH angka, abaikan nilai angkanya.
// Keduanya mengukur hal yang sama: seberapa lambat kamu saat informasi saling bertentangan.

const COLORS = [
  { key: 'merah', label: 'MERAH', hex: '#EF4444' },
  { key: 'biru', label: 'BIRU', hex: '#3B82F6' },
  { key: 'hijau', label: 'HIJAU', hex: '#22C55E' },
  { key: 'kuning', label: 'KUNING', hex: '#EAB308' },
] as const;

interface Item {
  display: string; // teks yang ditampilkan
  color?: string; // warna tinta (versi warna)
  answer: number; // indeks jawaban benar 0..3
  congruent: boolean;
}

function shuffle<T>(xs: T[]): T[] {
  for (let i = xs.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [xs[i], xs[j]] = [xs[j], xs[i]];
  }
  return xs;
}

const pick = (n: number, except?: number) => {
  let v = Math.floor(Math.random() * n);
  while (v === except) v = Math.floor(Math.random() * n);
  return v;
};

function buildItems(n: number, variant: StroopVariant): Item[] {
  const nCong = Math.round(n * S.congruentRatio);
  const items: Item[] = [];
  for (let i = 0; i < n; i++) {
    const congruent = i < nCong;
    if (variant === 'warna') {
      const word = pick(4);
      const ink = congruent ? word : pick(4, word);
      items.push({ display: COLORS[word].label, color: COLORS[ink].hex, answer: ink, congruent });
    } else {
      const count = pick(4); // 0..3 → 1..4 buah
      const digit = congruent ? count : pick(4, count);
      items.push({ display: Array(count + 1).fill(String(digit + 1)).join(' '), answer: count, congruent });
    }
  }
  return shuffle(items);
}

interface StroopTestViewProps {
  mode: TestMode;
  tracker: FaceTracker;
  onComplete: (r: StroopResult) => void;
}

type Phase = 'intro' | 'practice' | 'practiceDone' | 'running';

export function StroopTestView({ mode, tracker, onComplete }: StroopTestViewProps) {
  const [phase, setPhase] = useState<Phase>('intro');
  const [variant, setVariant] = useState<StroopVariant>('warna');
  const [items, setItems] = useState<Item[]>([]);
  const [idx, setIdx] = useState(0);
  const [visible, setVisible] = useState(false);
  const [feedback, setFeedback] = useState<'benar' | 'salah' | null>(null);
  const startRef = useRef(0);
  const resultsRef = useRef<StroopTrial[]>([]);
  const lockRef = useRef(true);

  const show = useCallback((i: number) => {
    setIdx(i);
    setVisible(false);
    lockRef.current = true;
    window.setTimeout(() => {
      setVisible(true);
      setFeedback(null);
      startRef.current = performance.now();
      lockRef.current = false;
    }, 350);
  }, []);

  const begin = (p: Phase, v: StroopVariant = variant) => {
    setVariant(v);
    setItems(buildItems(p === 'practice' ? S.practiceTrials : S[mode], v));
    resultsRef.current = [];
    if (p === 'running') tracker.startRecording(); // kamera merekam selama tes inti
    setPhase(p);
    show(0);
  };

  const answer = useCallback(
    (choice: number) => {
      if (lockRef.current || (phase !== 'practice' && phase !== 'running')) return;
      lockRef.current = true;
      const item = items[idx];
      const correct = choice === item.answer;
      if (phase === 'running') {
        resultsRef.current.push({ congruent: item.congruent, correct, rtMs: Math.round(performance.now() - startRef.current) });
      } else {
        setFeedback(correct ? 'benar' : 'salah');
      }
      const next = idx + 1;
      window.setTimeout(() => {
        if (next >= items.length) {
          if (phase === 'practice') setPhase('practiceDone');
          else onComplete({ ...summarizeStroop(resultsRef.current), variant, vision: tracker.stopRecording() });
        } else {
          show(next);
        }
      }, phase === 'practice' ? 600 : 0);
    },
    [phase, items, idx, onComplete, show, variant, tracker]
  );

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const n = Number(e.key);
      if (n >= 1 && n <= 4) {
        e.preventDefault();
        answer(n - 1);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [answer]);

  const isColor = variant === 'warna';

  if (phase === 'intro' || phase === 'practiceDone') {
    return (
      <div className="card intro-card">
        <Mascot
          size={170}
          mood="cheer"
          bubbleSide="top"
          message={phase === 'intro' ? 'Satu tes beres! Pilih versi yang cocok buat matamu.' : 'Oke, kamu sudah paham. Gas!'}
        />
        <div className="stack-md">
          <span className="eyebrow">Sub-tes 2 dari 3{phase === 'intro' ? '' : isColor ? ' · versi warna' : ' · versi angka'}</span>
          <h1 className="h1">{phase === 'intro' ? 'Tes kata yang menipu (Stroop)' : 'Latihan selesai'}</h1>
          {phase === 'intro' ? (
            <div className="variant-grid">
              <button type="button" className="variant" onClick={() => begin('practice', 'warna')}>
                <span className="variant-demo"><span style={{ color: '#3B82F6' }}>MERAH</span></span>
                <strong>Versi warna</strong>
                <span className="muted small">Pilih warna tintanya, abaikan arti kata. Contoh di atas jawabannya BIRU.</span>
              </button>
              <button type="button" className="variant" onClick={() => begin('practice', 'angka')}>
                <span className="variant-demo">3 3</span>
                <strong>Versi angka (ramah buta warna)</strong>
                <span className="muted small">Hitung ada berapa angka, abaikan nilainya. Contoh di atas jawabannya 2.</span>
              </button>
            </div>
          ) : (
            <p className="lead">
              {isColor ? 'Pilih warna tinta, abaikan arti kata.' : 'Hitung jumlah angka yang muncul, abaikan nilainya.'} Jawab
              secepat dan setepat mungkin, pakai tombol 1–4 atau klik. Kamera kembali mencatat arah pandang.
            </p>
          )}
          {phase === 'practiceDone' && (
            <button type="button" className="btn btn-primary btn-lg self-start" onClick={() => begin('running')}>
              Mulai tes ({S[mode]} soal)
            </button>
          )}
        </div>
      </div>
    );
  }

  const item = items[idx];
  const labels = isColor ? COLORS.map((c) => c.label) : ['1', '2', '3', '4'];

  return (
    <div className="stack-md">
      <div className="row-between small">
        <strong>{phase === 'practice' ? 'Latihan' : 'Tes Stroop'} · {idx + 1} / {items.length}</strong>
        <span className="muted">{isColor ? 'Pilih warna tinta' : 'Hitung jumlah angka'}</span>
      </div>
      <div className="bar"><div style={{ width: `${((idx + 1) / items.length) * 100}%` }} /></div>
      <div className="arena stroop-arena">
        {visible && item && (
          <span className={`stroop-word ${isColor ? '' : 'stroop-digits'}`} style={item.color ? { color: item.color } : undefined}>
            {item.display}
          </span>
        )}
        {feedback && <span className={`feedback ${feedback === 'benar' ? 'good' : 'bad'}`}>{feedback === 'benar' ? 'Tepat' : 'Kurang tepat'}</span>}
        {phase === 'running' && (
          <div className="pip">
            <CameraPreview stream={tracker.stream} className="pip-video" />
            <span className={`pip-status ${tracker.live.faceDetected ? 'on' : 'off'}`}>{tracker.live.faceDetected ? 'Wajah terdeteksi' : 'Wajah tidak terlihat'}</span>
          </div>
        )}
      </div>
      <div className="stroop-buttons">
        {labels.map((label, i) => (
          <button key={label} type="button" className="btn btn-outline btn-lg" onClick={() => answer(i)}>
            {isColor && <span className="swatch" style={{ background: COLORS[i].hex }} aria-hidden="true" />}
            {isColor ? `${i + 1} · ${label}` : label}
          </button>
        ))}
      </div>
    </div>
  );
}
