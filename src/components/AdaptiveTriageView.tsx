import { useState, useMemo } from 'react';
import type { TelemetryMetrics, TriageAnswer } from '../types/sorot';
import { buildAdaptiveQuestions } from '../utils/adhdAnalyzer';
import { MessageSquare, ArrowRight } from 'lucide-react';

interface AdaptiveTriageViewProps {
  metrics: TelemetryMetrics;
  onComplete: (answers: TriageAnswer[]) => void;
}

export function AdaptiveTriageView({ metrics, onComplete }: AdaptiveTriageViewProps) {
  const questions = useMemo(() => buildAdaptiveQuestions(metrics), [metrics]);
  const [currentIdx, setCurrentIdx] = useState(0);
  const [answers, setAnswers] = useState<TriageAnswer[]>([]);

  const currentQ = questions[currentIdx];

  const handleSelect = (opt: (typeof currentQ.options)[number]) => {
    const updated: TriageAnswer[] = [
      ...answers,
      {
        questionId: currentQ.id,
        category: currentQ.category,
        value: opt.value,
        tag: opt.tag,
        label: opt.label,
      },
    ];

    if (currentIdx + 1 < questions.length) {
      setAnswers(updated);
      setCurrentIdx(currentIdx + 1);
    } else {
      onComplete(updated);
    }
  };

  return (
    <div className="card-panel">
      <div className="step-label">
        Langkah 2 dari 2 • Triase AI Adaptif ({currentIdx + 1}/{questions.length})
      </div>

      <div className="triage-context-chip">
        <MessageSquare size={14} />
        <span>{currentQ.contextHint}</span>
      </div>

      <h2 className="triage-question">{currentQ.question}</h2>

      <div className="options-list">
        {currentQ.options.map((opt, i) => (
          <button key={i} className="option-btn" onClick={() => handleSelect(opt)}>
            <span>{opt.label}</span>
            <ArrowRight size={16} className="option-arrow" />
          </button>
        ))}
      </div>
    </div>
  );
}
