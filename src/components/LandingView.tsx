import { Activity, Brain, ShieldCheck, Sparkles, ArrowRight } from 'lucide-react';

interface LandingViewProps {
  onStart: () => void;
}

export function LandingView({ onStart }: LandingViewProps) {
  return (
    <div className="hero-container">
      <div className="badge-pill">
        <Sparkles size={14} />
        <span>Pemetaan Profil Fungsi Eksekutif &amp; Skrining Risiko ADHD Dewasa Muda</span>
      </div>

      <h1 className="hero-title">
        Pahami Pola Fokus Anda dengan <span className="gradient-text">Sorot</span>
      </h1>

      <p className="hero-subtitle">
        Bukan sekadar kuesioner biasa. Sorot memadukan{' '}
        <strong>baterai 3 tes fungsi eksekutif</strong>,{' '}
        <strong>Computer Vision MediaPipe</strong>, <strong>skala klinis WHO ASRS v1.1 + DSM-5</strong>,
        dan <strong>Machine Learning terlatih</strong> untuk memetakan risiko ADHD dewasa secara
        objektif dan transparan.
      </p>

      <div className="feature-grid">
        <div className="feature-card">
          <div className="feature-icon">
            <Activity size={20} />
          </div>
          <h3>1. Baterai Fungsi Eksekutif</h3>
          <p>
            Kombinasi Go/No-Go CPT, Stroop Test, dan Persepsi Waktu plus pelacakan kursor &amp;
            kamera MediaPipe lokal.
          </p>
        </div>

        <div className="feature-card">
          <div className="feature-icon">
            <Brain size={20} />
          </div>
          <h3>2. Skala WHO ASRS &amp; ML Terlatih</h3>
          <p>
            18 item standar WHO + validasi DSM-5 + penyaring tidur/kecemasan yang dianalisis oleh
            model ML klasifikasi terlatih.
          </p>
        </div>

        <div className="feature-card">
          <div className="feature-icon">
            <ShieldCheck size={20} />
          </div>
          <h3>3. Jembatan ke Psikolog</h3>
          <p>
            Peta 5 domain eksekutif, penjelasan SHAP-style XAI, dan ringkasan siap cetak PDF untuk
            konsultasi dokter/psikolog.
          </p>
        </div>
      </div>

      <button className="primary-btn" onClick={onStart}>
        <span>Mulai Pemetaan Sekarang</span>
        <ArrowRight size={18} />
      </button>

      <p className="disclaimer-text">
        <strong>Catatan Penting:</strong> Sorot adalah alat pemetaan fungsi eksekutif &amp;
        skrining awal berbasis riset, <strong>bukan</strong> alat diagnosis medis. Skor{' '}
        <strong>≥ 75%</strong> sangat disarankan untuk ditindaklanjuti dengan konsultasi psikolog
        klinis atau psikiater.
      </p>
    </div>
  );
}
