import { useEffect, useState } from 'react';
import { Check, Clock, Loader2, RotateCcw, X } from 'lucide-react';
import { CameraPreview } from './CameraPreview';
import { Mascot } from './Mascot';
import { TEST_CONFIG } from '../config';
import type { FaceTracker } from '../hooks/useFaceTracker';
import type { ResponseMethod, TestMode } from '../types/sorot';

interface CalibrationViewProps {
  tracker: FaceTracker;
  method: ResponseMethod;
  onMethodChange: (m: ResponseMethod) => void;
  mode: TestMode;
  onModeChange: (m: TestMode) => void;
  onDone: () => void;
}

const METHODS: { id: ResponseMethod; label: string }[] = [
  { id: 'spasi', label: 'Tombol spasi (disarankan)' },
  { id: 'klik', label: 'Klik mouse' },
  { id: 'sentuh', label: 'Sentuh layar' },
];

function Status({ ok, text }: { ok: boolean; text: string }) {
  return (
    <li className={ok ? 'ok' : 'warn'}>
      {ok ? <Check size={20} aria-hidden="true" /> : <X size={20} aria-hidden="true" />}
      {text}
    </li>
  );
}

type Phase = 'starting' | 'positioning' | 'calibrating' | 'done' | 'failed';

export function CalibrationView(props: CalibrationViewProps) {
  const { tracker, method, onMethodChange, mode, onModeChange, onDone } = props;
  const [phase, setPhase] = useState<Phase>(tracker.status === 'ready' ? 'positioning' : 'starting');

  useEffect(() => {
    if (tracker.status === 'idle') {
      tracker.start().then((ok) => setPhase(ok ? 'positioning' : 'starting'));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const runCalibration = async () => {
    setPhase('calibrating');
    const b = await tracker.calibrate();
    setPhase(b ? 'done' : 'failed');
  };

  const { live } = tracker;
  const ready = live.faceDetected && live.centered && live.brightnessOk;

  return (
    <div className="stack-lg">
      <div className="stage">
        {phase === 'calibrating' && <span className="target-dot" aria-hidden="true" />}
        {phase !== 'calibrating' && (
          <p className="stage-hint">
            {phase === 'done'
              ? 'Kalibrasi selesai. Saat tes, stimulus muncul di tengah area ini.'
              : 'Posisikan wajah di tengah kamera, jarak sekitar 50 cm dari layar.'}
          </p>
        )}
        <div className="pip">
          <CameraPreview stream={tracker.stream} className="pip-video" />
          <span className={`pip-status ${live.faceDetected ? 'on' : 'off'}`}>
            {tracker.status === 'loading' ? 'Memuat model…' : live.faceDetected ? 'Wajah terdeteksi' : 'Wajah belum terlihat'}
          </span>
        </div>
        {phase === 'calibrating' && (
          <div className="stage-progress">
            <strong>Tatap titik kuning</strong>
            <div className="bar"><div style={{ width: `${tracker.calibrationProgress * 100}%` }} /></div>
            <span className="muted">{Math.ceil(8 - tracker.calibrationProgress * 8)} detik</span>
          </div>
        )}
      </div>

      <div className="split split-top">
        <div className="stack-md">
          <div className="row-between wrap">
            <h1 className="h1">Kalibrasi kamera</h1>
            <Mascot
              size={110}
              bubbleSide="left"
              mood={phase === 'done' ? 'cheer' : 'focus'}
              message={
                phase === 'calibrating'
                  ? 'Tatap titik kuning, jangan ke aku dulu.'
                  : phase === 'done'
                  ? 'Mantap! Patokanmu sudah tersimpan.'
                  : 'Posisikan wajah di tengah ya.'
              }
            />
          </div>
          <p className="lead">
            Kami catat arah pandang dan posisi kepalamu saat menatap tengah layar. Itu jadi patokan pribadimu, jadi
            lirikan wajar ke keyboard tidak dihitung terdistraksi.
          </p>

          {tracker.status === 'error' ? (
            <div className="notice notice-error">
              <X size={20} aria-hidden="true" />
              <div className="stack-sm">
                <p>{tracker.error}</p>
                <button type="button" className="btn btn-outline self-start" onClick={() => tracker.start().then((ok) => ok && setPhase('positioning'))}>
                  <RotateCcw size={16} aria-hidden="true" /> Coba lagi
                </button>
              </div>
            </div>
          ) : (
            <ul className="status-list">
              {tracker.status === 'loading' ? (
                <li className="warn"><Loader2 size={20} className="spin" aria-hidden="true" />Menyalakan kamera & memuat model MediaPipe…</li>
              ) : (
                <>
                  <Status ok={live.faceDetected} text="Wajah terdeteksi" />
                  <Status ok={live.centered} text="Wajah di tengah dan tidak terlalu jauh" />
                  <Status ok={live.brightnessOk} text="Pencahayaan cukup" />
                  {phase === 'done' && <Status ok text={`Patokan arah pandang tersimpan (${tracker.baseline?.samples ?? 0} frame)`} />}
                  {phase === 'calibrating' && <li className="warn"><Clock size={20} aria-hidden="true" />Menyimpan patokan arah pandang…</li>}
                </>
              )}
            </ul>
          )}

          {phase === 'failed' && (
            <p className="notice notice-error">Wajah terlalu jarang terdeteksi selama kalibrasi. Perbaiki posisi atau cahaya, lalu ulangi.</p>
          )}

          {(phase === 'positioning' || phase === 'failed') && (
            <button type="button" className="btn btn-primary btn-lg self-start" disabled={!ready} onClick={runCalibration}>
              {ready ? 'Mulai kalibrasi 8 detik' : 'Menunggu posisi wajah…'}
            </button>
          )}
        </div>

        <div className="card stack-md">
          <fieldset className="stack-sm">
            <legend className="h3">Kamu akan merespons pakai</legend>
            <div className="row">
              {METHODS.map((m) => (
                <button key={m.id} type="button" aria-pressed={method === m.id} className={`chip ${method === m.id ? 'chip-on' : ''}`} onClick={() => onMethodChange(m.id)}>
                  {m.label}
                </button>
              ))}
            </div>
          </fieldset>
          <fieldset className="stack-sm">
            <legend className="h3">Durasi tes</legend>
            <div className="row">
              {(['demo', 'penuh'] as TestMode[]).map((m) => (
                <button key={m} type="button" aria-pressed={mode === m} className={`chip ${mode === m ? 'chip-on' : ''}`} onClick={() => onModeChange(m)}>
                  {TEST_CONFIG[m].label}
                </button>
              ))}
            </div>
            <p className="muted small">Mode penuh lebih stabil untuk mengukur daya tahan fokus. Mode demo untuk presentasi.</p>
          </fieldset>
          <button type="button" className="btn btn-primary btn-lg self-start" disabled={phase !== 'done'} onClick={onDone}>
            {phase === 'done' ? 'Lanjut: latihan 8 stimulus' : 'Selesaikan kalibrasi dulu'}
          </button>
        </div>
      </div>
    </div>
  );
}
