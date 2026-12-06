import { useRef, useState } from 'react';
import { TIME_CONFIG } from '../config';
import { summarizeTime } from '../utils/batteryMetrics';
import { CameraPreview } from './CameraPreview';
import { Mascot } from './Mascot';
import type { FaceTracker } from '../hooks/useFaceTracker';
import type { TestMode, TimeResult, TimeRound } from '../types/sorot';

// Sub-tes 3: Estimasi waktu (produksi durasi), diadaptasi dari versi Ezra.
// User menekan Mulai, lalu Berhenti saat merasa durasi target sudah lewat, tanpa melihat jam.
// Kamera tetap merekam: gerak kepala saat menunggu jadi indikator kegelisahan motorik.

interface TimeEstimationViewProps {
  mode: TestMode;
  tracker: FaceTracker;
  onComplete: (r: TimeResult) => void;
}

export function TimeEstimationView({ mode, tracker, onComplete }: TimeEstimationViewProps) {
  const targets = TIME_CONFIG[mode];
  const [started, setStarted] = useState(false);
  const [round, setRound] = useState(0);
  const [counting, setCounting] = useState(false);
  const startRef = useRef(0);
  const roundsRef = useRef<TimeRound[]>([]);

  const begin = () => {
    tracker.startRecording();
    setStarted(true);
  };

  const toggle = () => {
    if (!counting) {
      startRef.current = performance.now();
      setCounting(true);
      return;
    }
    const actualSec = Math.round(((performance.now() - startRef.current) / 1000) * 100) / 100;
    roundsRef.current.push({ targetSec: targets[round], actualSec });
    setCounting(false);
    if (round + 1 >= targets.length) onComplete({ ...summarizeTime(roundsRef.current), vision: tracker.stopRecording() });
    else setRound(round + 1);
  };

  if (!started) {
    return (
      <div className="card intro-card">
        <Mascot size={170} mood="cheer" bubbleSide="top" message="Tes terakhir! Rasakan waktunya tanpa lihat jam." />
        <div className="stack-md">
          <span className="eyebrow">Sub-tes 3 dari 3</span>
          <h1 className="h1">Tes perkiraan waktu</h1>
          <p className="lead">
            Tekan <strong>Mulai</strong>, lalu tekan <strong>Berhenti</strong> saat kamu merasa durasi yang diminta sudah
            lewat. Jangan menghitung dalam hati dan jangan lihat jam. Ada {targets.length} putaran.
          </p>
          <button type="button" className="btn btn-primary btn-lg self-start" onClick={begin}>
            Siap
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="stack-md">
      <div className="row-between small">
        <strong>Perkiraan waktu · putaran {round + 1} / {targets.length}</strong>
        <span className="muted">Klik atau tap tombol</span>
      </div>
      <div className="arena time-arena">
        <p className="time-target">{targets[round]} detik</p>
        <p className="muted">{counting ? 'Waktu berjalan… tekan Berhenti saat kamu rasa sudah pas.' : 'Tekan Mulai saat siap.'}</p>
        <button type="button" className={`btn btn-lg ${counting ? 'btn-accent' : 'btn-primary'}`} onClick={toggle}>
          {counting ? 'Berhenti' : 'Mulai'}
        </button>
        <div className="pip">
          <CameraPreview stream={tracker.stream} className="pip-video" />
          <span className={`pip-status ${tracker.live.faceDetected ? 'on' : 'off'}`}>{tracker.live.faceDetected ? 'Wajah terdeteksi' : 'Wajah tidak terlihat'}</span>
        </div>
      </div>
    </div>
  );
}
