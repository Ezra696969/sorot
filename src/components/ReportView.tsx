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
  Printer,
  Stethoscope,
  BarChart3,
  SlidersHorizontal,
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
  const maxImpact = Math.max(
    0.5,
    ...report.featureContributions.map((f) => Math.abs(f.impact))
  );

  return (
    <div className="report-container">
      <div className="report-header-card">
        <div className="report-top-badges">
          <div className="report-badge">
            ML Terlatih (HYPERAKTIV Clinical Data • N={report.mlModelMeta.samples} • 5-Fold CV Acc{' '}
            {report.mlModelMeta.accuracy}% • ROC-AUC {report.mlModelMeta.rocAuc})
          </div>
          <div
            className={`consistency-badge ${
              report.consistencyStatus === 'Konsisten' ? 'ok' : 'warn'
            }`}
            title={report.consistencyDetail}
          >
            Konsistensi: {report.consistencyStatus}
          </div>
        </div>
        <p className="panel-desc" style={{ marginTop: 0, marginBottom: 14, fontSize: '0.8rem' }}>
          Sumber data latih klinis asli:{' '}
          <a
            href="https://doi.org/10.17605/OSF.IO/3AGWR"
            target="_blank"
            rel="noreferrer"
            style={{ color: 'var(--accent)' }}
          >
            HYPERAKTIV (Hicks et al., 2021, OSF: 10.17605/OSF.IO/3AGWR)
          </a>
        </p>

        <div className="score-row">
          <div>
            <h2 className="report-band">{report.band}</h2>
            <p className="report-profile">
              Profil Dominan: <strong>{report.profile}</strong>
            </p>
          </div>
          <div className={`score-circle ${report.scorePercent >= 75 ? 'high-risk' : ''}`}>
            <span className="score-num">{report.scorePercent}%</span>
            <span className="score-denom">Risiko ML</span>
          </div>
        </div>

        {report.scorePercent >= 75 && (
          <div className="high-risk-callout">
            <Stethoscope size={18} />
            <div>
              <strong>Sangat Disarankan Konsultasi Dokter / Psikolog (≥ 75%):</strong> Kombinasi
              skala klinis dan performa fungsi eksekutif Anda menunjukkan indikasi kuat. Bawa
              ringkasan laporan ini ke psikolog klinis atau psikiater untuk evaluasi diagnostik
              resmi.
            </div>
          </div>
        )}

        <div className="metrics-strip">
          <div className="metric-pill">
            <span className="m-label">WHO ASRS Part A</span>
            <span className="m-val">{report.asrsPartAPositiveCount}/6</span>
          </div>
          <div className="metric-pill">
            <span className="m-label">Variabilitas (RTV)</span>
            <span className="m-val">±{metrics.reactionTimeVariabilityMs} ms</span>
          </div>
          <div className="metric-pill">
            <span className="m-label">Impulsif (CPT)</span>
            <span className="m-val">{metrics.commissionErrors}x</span>
          </div>
          <div className="metric-pill">
            <span className="m-label">Stroop Interferensi</span>
            <span className="m-val">{metrics.stroop.interferenceMs} ms</span>
          </div>
          <div className="metric-pill">
            <span className="m-label">Deviasi Waktu</span>
            <span className="m-val">{metrics.timeEstimation.meanAbsoluteErrorPercent}%</span>
          </div>
          <div className="metric-pill">
            <span className="m-label">Mouse Jitter</span>
            <span className="m-val">{metrics.mouseJitterEvents}x</span>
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

      <div className="card-panel">
        <div className="section-title">
          <BarChart3 size={18} />
          <h3>Pemetaan Profil Fungsi Eksekutif (5 Domain)</h3>
        </div>
        <p className="panel-desc">
          Skor kekuatan performa objektif di tiap domain eksekutif (semakin tinggi semakin stabil).
        </p>
        <div className="exec-grid">
          {report.executiveProfile.map((dom) => (
            <div key={dom.domain} className="exec-row">
              <div className="exec-row-head">
                <span>{dom.domain}</span>
                <span className={`exec-status status-${dom.status.replace(/\s+/g, '-').toLowerCase()}`}>
                  {dom.score}/100 • {dom.status}
                </span>
              </div>
              <div className="exec-bar-bg">
                <div
                  className={`exec-bar-fill status-${dom.status.replace(/\s+/g, '-').toLowerCase()}`}
                  style={{ width: `${dom.score}%` }}
                />
              </div>
            </div>
          ))}
        </div>
      </div>

      <div className="card-panel">
        <div className="section-title">
          <SlidersHorizontal size={18} />
          <h3>Kontribusi Fitur Model ML (SHAP-Style XAI)</h3>
        </div>
        <p className="panel-desc">
          Bobot model ML berasal murni dari 7 fitur klinis &amp; CPT pada pasien asli dataset{' '}
          <strong>HYPERAKTIV</strong> (tanpa data karangan/sintetik). Sementara itu, tes{' '}
          <strong>Stroop</strong>, <strong>Persepsi Waktu</strong>, <strong>Mouse Jitter</strong>,
          dan <strong>MediaPipe</strong> ditampilkan sebagai observasi suplemen fungsi eksekutif.
        </p>
        <div className="shap-list">
          {report.featureContributions.map((feat) => {
            const widthPct = Math.max(8, Math.round((Math.abs(feat.impact) / maxImpact) * 100));
            return (
              <div key={feat.label} className="shap-row">
                <div className="shap-label">{feat.label}</div>
                <div className="shap-bar-track">
                  <div
                    className={`shap-bar-fill ${feat.direction}`}
                    style={{ width: `${widthPct}%` }}
                  />
                </div>
                <div className={`shap-val ${feat.direction}`}>
                  {feat.impact >= 0 ? `+${feat.impact}` : feat.impact}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {validRtTrials.length > 1 && (
        <div className="card-panel">
          <h3>Grafik Konsistensi Waktu Reaksi CPT (ms)</h3>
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
          <h3>Mengapa AI Memberikan Hasil Ini? (Detail XAI)</h3>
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

      <div className="card-panel bridge-card">
        <div className="section-title">
          <Stethoscope size={18} />
          <h3>Jembatan Menuju Psikolog / Psikiater</h3>
        </div>
        <p className="panel-desc">
          Gunakan ringkasan objektif ini untuk mempercepat asesmen klinis. Berikut checklist
          persiapan sebelum konsultasi:
        </p>
        <ul className="bridge-checklist">
          <li>
            <strong>1. Bawa Bukti Onset Masa Kecil:</strong> Siapkan rapor SD/SMP atau catatan
            orang tua terkait kesulitan fokus sejak kecil (syarat evaluasi DSM-5).
          </li>
          <li>
            <strong>2. Lampirkan Laporan PDF Sorot:</strong> Klik tombol cetak/simpan PDF di bawah
            agar psikolog langsung melihat skor WHO ASRS v1.1 dan data performa eksekutif Anda.
          </li>
          <li>
            <strong>3. Pilihan Jalur Konsultasi di Indonesia:</strong> Poli Jiwa RSUD/RSJ via
            rujukan <strong>BPJS Kesehatan</strong>, direktori psikolog klinis resmi{' '}
            <strong>HIMPSI</strong>, atau telekonsultasi (Halodoc / Ibunda.id / Bicarakan.id).
          </li>
        </ul>
      </div>

      <div className="card-panel no-print">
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
          Hasil ini adalah <strong>pemetaan profil eksekutif &amp; skrining awal</strong> berbasis
          WHO ASRS v1.1, DSM-5, baterai kognitif, dan model ML terlatih — bukan diagnosis medis.
        </span>
      </div>

      <div className="report-actions no-print">
        <button className="primary-btn" onClick={() => window.print()}>
          <Printer size={16} />
          <span>Cetak / Simpan PDF Klinis</span>
        </button>
        <button className="secondary-btn" onClick={handleCopy}>
          {copied ? <Check size={16} /> : <Copy size={16} />}
          <span>{copied ? 'Ringkasan Disalin!' : 'Salin Teks Ringkasan'}</span>
        </button>
        <button className="secondary-btn" onClick={onRestart}>
          <RotateCcw size={16} />
          <span>Ulangi Tes</span>
        </button>
      </div>
    </div>
  );
}
