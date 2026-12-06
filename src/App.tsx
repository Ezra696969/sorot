import { useState } from 'react';
import { LandingView } from './components/LandingView';
import { CognitiveTestView } from './components/CognitiveTestView';
import { AdaptiveTriageView } from './components/AdaptiveTriageView';
import { ReportView } from './components/ReportView';
import type { ExplainableReport, TelemetryMetrics, TriageAnswer } from './types/sorot';
import { generateExplainableReport } from './utils/adhdAnalyzer';

type Step = 'landing' | 'cognitive' | 'triage' | 'report';

export function App() {
  const [step, setStep] = useState<Step>('landing');
  const [metrics, setMetrics] = useState<TelemetryMetrics | null>(null);
  const [report, setReport] = useState<ExplainableReport | null>(null);

  const handleCognitiveComplete = (m: TelemetryMetrics) => {
    setMetrics(m);
    setStep('triage');
  };

  const handleTriageComplete = (answers: TriageAnswer[]) => {
    if (!metrics) return;
    const generated = generateExplainableReport(metrics, answers);
    setReport(generated);
    setStep('report');
  };

  const handleRestart = () => {
    setMetrics(null);
    setReport(null);
    setStep('landing');
  };

  return (
    <div className="app-shell">
      <header className="top-nav">
        <div className="brand" onClick={handleRestart} role="button" tabIndex={0}>
          <span className="brand-dot" />
          <span className="brand-name">SOROT</span>
        </div>
        <span className="brand-tag">Adult ADHD Pre-Screening AI</span>
      </header>

      <main className="main-content">
        {step === 'landing' && <LandingView onStart={() => setStep('cognitive')} />}
        {step === 'cognitive' && <CognitiveTestView onComplete={handleCognitiveComplete} />}
        {step === 'triage' && metrics && (
          <AdaptiveTriageView metrics={metrics} onComplete={handleTriageComplete} />
        )}
        {step === 'report' && metrics && report && (
          <ReportView metrics={metrics} report={report} onRestart={handleRestart} />
        )}
      </main>
    </div>
  );
}

export default App;
