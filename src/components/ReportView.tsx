import { useState } from 'react';
import type { ExplainableReport, TelemetryMetrics } from '../types/sorot';
import { generateLocalLlmSynthesis } from '../utils/localLlmClient';
import {
  Check,
  Copy,
  RotateCcw,
  Brain,
  Lightbulb,
  ShieldAlert,
  Cpu,
  Loader2,
  AlertCircle,
} from 'lucide-react';

interface ReportViewProps {
  metrics: TelemetryMetrics;
  report: ExplainableReport;
  onRestart: () => void;
}

export function ReportView({ metrics, report, onRestart }: ReportViewProps) {
  const [copied, setCopied] = useState(false);
  const [ollamaModel, setOllamaModel] = useState('llama3.2:3b');
  const [llmLoading, setLlmLoading] = useState(false);
  const [llmText, setLlmText] = useState<string | null>(null);
  const [llmError, setLlmError] = useState<string | null>(null);

  const handleCopy = async () => {
    await navigator.clipboard.writeText(report.clinicalSummaryText);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleRunLocalLlm = async () => {
    setLlmLoading(true);
    setLlmError(null);
    try {
      const text = await generateLocalLlmSynthesis(metrics, report, ollamaModel);
      setLlmText(text);
    } catch (err) {
      setLlmError(
        err instanceof Error ? err.message : 'Gagal menghubungi server Ollama lokal.'
      );
    } finally {
      setLlmLoading(false);
    }
  };

  const validRtTrials = metrics.trials.filter(
    (t) => t.stimulus === 'go' && t.responded && t.reactionTimeMs !== null
  );

  const maxRt = Math.max(600, ...validRtTrials.map((t) => t.reactionTimeMs || 0));

  return (
    <div className="report-container">
      <div className="report-header-card">
        <div className="report-badge">Hasil Skrining Sorot (Explainable AI)</div>
        <div className="score-row">
          <div>
            <h2 className="report-band">{report.band}</h2>
            <p className="report-profile">
              Profil Dominan: <strong>{report.profile}</strong>
            </p>
          </div>
          <div className="score-circle">
            <span className="score-num">{report.scorePercent}</span>
            <span className="score-denom">/100</span>
          </div>
        </div>

        <div className="metrics-strip">
          <div className="metric-pill">
            <span className="m-label">WHO ASRS Part A</span>
            <span className="m-val">{report.asrsPartAPositiveCount}/6</span>
          </div>
          <div className="metric-pill">
            <span className="m-label">Rata-rata Reaksi</span>
            <span className="m-val">{metrics.meanReactionTimeMs} ms</span>
          </div>
          <div className="metric-pill">
            <span className="m-label">Variabilitas (RTV)</span>
            <span className="m-val">±{metrics.reactionTimeVariabilityMs} ms</span>
          </div>
          <div className="metric-pill">
            <span className="m-label">Kesalahan Impulsif</span>
            <span className="m-val">{metrics.commissionErrors}x</span>
          </div>
          <div className="metric-pill">
            <span className="m-label">Mouse Jitter</span>
            <span className="m-val">{metrics.mouseJitterEvents}x</span>
          </div>
          <div className="metric-pill">
            <span className="m-label">Focus Decay</span>
            <span className="m-val">{metrics.focusDecayPercent}%</span>
          </div>
          {metrics.visionMetrics?.enabled && (
            <>
              <div className="metric-pill">
                <span className="m-label">Gaze Off-Screen</span>
                <span className="m-val">
                  {metrics.visionMetrics.gazeOffScreenEvents}x (
                  {metrics.visionMetrics.gazeOffScreenPercent}%)
                </span>
              </div>
              <div className="metric-pill">
                <span className="m-label">Head Fidget</span>
                <span className="m-val">{metrics.visionMetrics.headFidgetEvents}x</span>
              </div>
            </>
          )}
        </div>
      </div>

      {validRtTrials.length > 1 && (
        <div className="card-panel">
          <h3>Grafik Konsistensi Waktu Reaksi (ms)</h3>
          <p className="panel-desc">
            Lonjakan grafik menunjukkan momen ketika fokus sempat melambat atau terdistraksi.
          </p>
          <div className="chart-box">
            <svg viewBox="0 0 400 110" className="rt-svg">
              <polyline
                fill="none"
                stroke="#38bdf8"
                strokeWidth="2.5"
                points={validRtTrials
                  .map((t, idx) => {
                    const x = (idx / Math.max(1, validRtTrials.length - 1)) * 380 + 10;
                    const y = 100 - ((t.reactionTimeMs || 0) / maxRt) * 85;
                    return `${x},${y}`;
                  })
                  .join(' ')}
              />
              {validRtTrials.map((t, idx) => {
                const x = (idx / Math.max(1, validRtTrials.length - 1)) * 380 + 10;
                const y = 100 - ((t.reactionTimeMs || 0) / maxRt) * 85;
                return <circle key={t.id} cx={x} cy={y} r="3.5" fill="#818cf8" />;
              })}
            </svg>
          </div>
        </div>
      )}

      <div className="card-panel">
        <div className="section-title">
          <Brain size={18} />
          <h3>Mengapa AI Memberikan Hasil Ini? (XAI)</h3>
        </div>
        <div className="xai-list">
          {report.xaiFindings.map((item, idx) => (
            <div key={idx} className={`xai-item severity-${item.severity}`}>
              <strong>{item.title}</strong>
              <p>{item.detail}</p>
            </div>
          ))}
        </div>
      </div>

      <div className="card-panel">
        <div className="section-title">
          <Cpu size={18} />
          <h3>Sintesis Naratif Local AI (Ollama — Gratis Tanpa API Berbayar)</h3>
        </div>
        <p className="panel-desc">
          Opsional untuk prototipe: jalankan LLM lokal di perangkat Anda agar ringkasan klinis
          disusun oleh AI generatif tanpa biaya token. Ketika aplikasi sudah masuk tahap produksi
          dan memiliki revenue, endpoint ini dapat diganti ke Cloud LLM API (Gemini / OpenAI).
        </p>

        <div className="ollama-controls">
          <input
            type="text"
            className="ollama-input"
            value={ollamaModel}
            onChange={(e) => setOllamaModel(e.target.value)}
            placeholder="llama3.2:3b"
            aria-label="Nama model Ollama"
          />
          <button
            type="button"
            className="secondary-btn"
            onClick={handleRunLocalLlm}
            disabled={llmLoading}
          >
            {llmLoading ? (
              <>
                <Loader2 size={16} className="spin-icon" />
                <span>Menganalisis dengan Local AI...</span>
              </>
            ) : (
              <>
                <Cpu size={16} />
                <span>Analisis Naratif dengan Local AI (Ollama)</span>
              </>
            )}
          </button>
        </div>

        {llmText && <div className="ollama-output">{llmText}</div>}

        {llmError && (
          <div className="camera-warning-box" style={{ marginTop: 12, marginBottom: 0 }}>
            <AlertCircle size={16} />
            <div className="camera-warning-content">
              <span>{llmError}</span>
              <code className="ollama-cmd-hint">
                OLLAMA_ORIGINS=* ollama serve &amp;&amp; ollama run {ollamaModel || 'llama3.2:3b'}
              </code>
            </div>
          </div>
        )}
      </div>

      <div className="card-panel">
        <div className="section-title">
          <Lightbulb size={18} />
          <h3>Rekomendasi Strategi Fokus Personal</h3>
        </div>
        <div className="rec-grid">
          {report.recommendations.map((rec, idx) => (
            <div key={idx} className="rec-card">
              <span className="rec-tag">{rec.tag}</span>
              <h4>{rec.title}</h4>
              <p>{rec.description}</p>
            </div>
          ))}
        </div>
      </div>

      <div className="disclaimer-banner">
        <ShieldAlert size={18} />
        <span>
          Hasil ini adalah <strong>skrining awal</strong> berbasis WHO ASRS v1.1, DSM-5, dan
          telemetri perilaku, bukan diagnosis medis. Anda dapat menyalin ringkasan di bawah untuk
          dibawa ke psikolog atau psikiater.
        </span>
      </div>

      <div className="report-actions">
        <button className="primary-btn" onClick={handleCopy}>
          {copied ? <Check size={16} /> : <Copy size={16} />}
          <span>{copied ? 'Ringkasan Disalin!' : 'Salin Ringkasan untuk Psikolog'}</span>
        </button>
        <button className="secondary-btn" onClick={onRestart}>
          <RotateCcw size={16} />
          <span>Ulangi Tes</span>
        </button>
      </div>
    </div>
  );
}
