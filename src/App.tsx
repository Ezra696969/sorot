import { useEffect, useState } from 'react';
import { LandingView } from './components/LandingView';
import { ConsentView } from './components/ConsentView';
import { CalibrationView } from './components/CalibrationView';
import { CognitiveTestView } from './components/CognitiveTestView';
import { StroopTestView } from './components/StroopTestView';
import { TimeEstimationView } from './components/TimeEstimationView';
import { TriageChatView } from './components/TriageChatView';
import { ReportView } from './components/ReportView';
import { useFaceTracker } from './hooks/useFaceTracker';
import { CursorSpotlight } from './components/Effects';
import { markTourSeen, tourSeen } from './utils/history';
import type { ResponseMethod, Step, StroopResult, TestMode, TestResult, TimeResult, TriageAnswer } from './types/sorot';

const STEPS: { keys: Step[]; label: string }[] = [
  { keys: ['consent'], label: 'Persetujuan' },
  { keys: ['calibration'], label: 'Kalibrasi' },
  { keys: ['cpt', 'stroop', 'time'], label: 'Tes' },
  { keys: ['triage'], label: 'Kuesioner' },
  { keys: ['report'], label: 'Laporan' },
];

export function App() {
  const [step, setStep] = useState<Step>('landing');
  const [method, setMethod] = useState<ResponseMethod>('spasi');
  const [mode, setMode] = useState<TestMode>('demo');
  const [cpt, setCpt] = useState<TestResult | null>(null);
  const [stroop, setStroop] = useState<StroopResult | null>(null);
  const [time, setTime] = useState<TimeResult | null>(null);
  const [answers, setAnswers] = useState<TriageAnswer[] | null>(null);
  const tracker = useFaceTracker();
  const [tourOpen, setTourOpen] = useState(false);

  // tutorial otomatis muncul di kunjungan pertama
  useEffect(() => {
    if (step !== 'landing' || tourSeen()) return;
    const t = window.setTimeout(() => setTourOpen(true), 900);
    return () => window.clearTimeout(t);
  }, [step]);

  const goHome = () => {
    tracker.stop();
    setCpt(null);
    setStroop(null);
    setTime(null);
    setAnswers(null);
    setStep('landing');
  };

  const stepIndex = STEPS.findIndex((s) => s.keys.includes(step));
  const focusMode = step === 'cpt' || step === 'stroop' || step === 'time';

  return (
    <div className={`app ${focusMode ? 'focus-mode' : ''}`}>
      {focusMode ? <div className="focus-veil" aria-hidden="true" /> : <CursorSpotlight />}
      <header className="topbar">
        <button type="button" className="brand" onClick={goHome} aria-label="Kembali ke beranda">
          <span className="brand-dot" />
          kilas
        </button>
        {step !== 'landing' && (
          <ol className="steps" aria-label="Tahapan skrining">
            {STEPS.map((s, i) => (
              <li key={s.label} className={i === stepIndex ? 'active' : i < stepIndex ? 'done' : ''}>
                {i + 1} {s.label}
              </li>
            ))}
          </ol>
        )}
        {step === 'landing' ? (
          <div className="row">
            <button type="button" id="tour-help" className="btn btn-outline" onClick={() => setTourOpen(true)}>
              Tutorial
            </button>
            <button type="button" className="btn btn-primary" onClick={() => setStep('consent')}>
              Mulai skrining
            </button>
          </div>
        ) : (
          <button type="button" className="link-btn" onClick={goHome}>
            {step === 'report' ? 'Ke beranda' : 'Keluar'}
          </button>
        )}
      </header>

      <main className="main">
        {step === 'landing' && (
          <LandingView
            onStart={() => setStep('consent')}
            tourOpen={tourOpen}
            onTourClose={() => {
              setTourOpen(false);
              markTourSeen();
            }}
          />
        )}
        {step === 'consent' && <ConsentView onAgree={() => setStep('calibration')} />}
        {step === 'calibration' && (
          <CalibrationView
            tracker={tracker}
            method={method}
            onMethodChange={setMethod}
            mode={mode}
            onModeChange={setMode}
            onDone={() => setStep('cpt')}
          />
        )}
        {step === 'cpt' && (
          <CognitiveTestView
            tracker={tracker}
            method={method}
            mode={mode}
            onComplete={(r) => {
              setCpt(r);
              setStep('stroop');
            }}
          />
        )}
        {step === 'stroop' && (
          <StroopTestView
            mode={mode}
            tracker={tracker}
            onComplete={(r) => {
              setStroop(r);
              setStep('time');
            }}
          />
        )}
        {step === 'time' && (
          <TimeEstimationView
            mode={mode}
            tracker={tracker}
            onComplete={(r) => {
              tracker.stop(); // kamera dimatikan setelah tes terakhir
              setTime(r);
              setStep('triage');
            }}
          />
        )}
        {step === 'triage' && (
          <TriageChatView
            onComplete={(a) => {
              setAnswers(a);
              setStep('report');
            }}
          />
        )}
        {step === 'report' && cpt && time && answers && (
          <ReportView cpt={cpt} stroop={stroop} time={time} answers={answers} onRestart={goHome} />
        )}
      </main>
    </div>
  );
}

export default App;
