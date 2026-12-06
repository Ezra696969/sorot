import { Activity, Brain, ShieldCheck, Sparkles, ArrowRight } from 'lucide-react';

interface LandingViewProps {
  onStart: () => void;
}

export function LandingView({ onStart }: LandingViewProps) {
  return (
    <div className="hero-container">
      <div className="badge-pill">
        <Sparkles size={14} />
        <span>Skrining Atensi &amp; Fokus Dewasa Muda (19–35 Tahun)</span>
      </div>

      <h1 className="hero-title">
        Pahami Pola Fokus Anda dengan <span className="gradient-text">Sorot</span>
      </h1>

      <p className="hero-subtitle">
        Bukan sekadar kuesioner biasa. Sorot menggabungkan <strong>tes kognitif mikro</strong>,{' '}
        <strong>telemetri perilaku</strong>, dan <strong>triase AI adaptif</strong> untuk memetakan
        kecenderungan ADHD dewasa secara objektif dan transparan.
      </p>

      <div className="feature-grid">
        <div className="feature-card">
          <div className="feature-icon">
            <Activity size={20} />
          </div>
          <h3>1. Tes Fokus Mikro</h3>
          <p>
            Uji reaksi cepat (Go/No-Go) selama ~40 detik untuk mengukur konsistensi atensi dan
            kontrol impulsivitas.
          </p>
        </div>

        <div className="feature-card">
          <div className="feature-icon">
            <Brain size={20} />
          </div>
          <h3>2. Triase AI Adaptif</h3>
          <p>
            Pertanyaan lanjutan yang menyesuaikan hasil tes Anda untuk membedakan ADHD dari{' '}
            <em>burnout</em> atau kurang tidur.
          </p>
        </div>

        <div className="feature-card">
          <div className="feature-icon">
            <ShieldCheck size={20} />
          </div>
          <h3>3. Laporan Explainable AI</h3>
          <p>
            Ringkasan transparan berisi alasan di balik skor Anda, siap dibawa saat konsultasi ke
            psikolog/psikiater.
          </p>
        </div>
      </div>

      <button className="primary-btn" onClick={onStart}>
        <span>Mulai Skrining Sekarang</span>
        <ArrowRight size={18} />
      </button>

      <p className="disclaimer-text">
        <strong>Catatan Penting:</strong> Sorot adalah alat skrining awal berbasis riset perilaku,{' '}
        <strong>bukan</strong> alat diagnosis medis. Konsultasikan hasil dengan psikolog klinis
        atau psikiater.
      </p>
    </div>
  );
}
