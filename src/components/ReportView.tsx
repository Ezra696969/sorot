import { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { Check, Copy, Download, ExternalLink, FileText, Printer, RotateCcw, Sparkles, X } from 'lucide-react';
import { generateReport } from '../utils/adhdAnalyzer';
import { llmEnabled, writeNarrative } from '../utils/llm';
import { clearAll, getReminder, saveToHistory, setReminder } from '../utils/history';
import { ASRS_ATTRIBUTION, PHQ_ATTRIBUTION, missingOfficialText } from '../data/officialItems';
import { STAGE2_CONFIG } from '../config';
import { Mascot } from './Mascot';
import { ReportDocument, type Identity } from './ReportDocument';
import { PROFILES, PROFILE_ORDER } from '../data/profiles';
import type { HistoryEntry, StroopResult, TestResult, TimeResult, TriageAnswer } from '../types/sorot';

interface ReportViewProps {
  cpt: TestResult;
  stroop: StroopResult | null;
  time: TimeResult;
  answers: TriageAnswer[];
  onRestart: () => void;
}

// Tautan ke kategori konsultasi Halodoc (bukan kerja sama resmi).
const HALODOC = {
  psikolog: 'https://www.halodoc.com/tanya-dokter/kategori/psikolog-klinis',
  psikiater: 'https://www.halodoc.com/tanya-dokter/kategori/psikiater',
};

const SEV_LABEL = { wajar: 'Wajar', perhatian: 'Perlu perhatian', tinggi: 'Menonjol' } as const;

export function ReportView({ cpt, stroop, time, answers, onRestart }: ReportViewProps) {
  const report = useMemo(() => generateReport(cpt, stroop, time, answers), [cpt, stroop, time, answers]);
  const [narrative, setNarrative] = useState(report.narrative);
  const [byAI, setByAI] = useState(false);
  const [copied, setCopied] = useState(false);
  // simpan ke riwayat sekali saat laporan dibuat (idempoten: entri yang sama ditimpa)
  const [history, setHistory] = useState<HistoryEntry[]>(() => saveToHistory(report));
  const [reminder, setReminderState] = useState<string | null>(getReminder());
  const missing = missingOfficialText();
  const profile = PROFILES[report.profileKey];
  const [docOpen, setDocOpen] = useState(false);
  const [identity, setIdentity] = useState<Identity>({ name: '', age: '', sex: '' });

  useEffect(() => {
    if (!docOpen) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setDocOpen(false);
    window.addEventListener('keydown', onKey);
    document.body.classList.add('doc-open');
    return () => {
      window.removeEventListener('keydown', onKey);
      document.body.classList.remove('doc-open');
    };
  }, [docOpen]);

  useEffect(() => {
    if (!llmEnabled) return;
    let alive = true;
    writeNarrative({
      hasil_skrining_resmi: `ASRS v1.1 Screener ${report.asrs.total}/24 (${report.asrs.stratum})`,
      phq2: report.phq2,
      gad2: report.gad2,
      profil_eksekutif: report.executive.map((d) => ({ domain: d.label, tingkat: d.level })),
      temuan: report.findings.map((f) => `${f.title}: ${f.detail}`),
      catatan: report.caveats,
    }).then((t) => {
      if (alive && t) {
        setNarrative(t);
        setByAI(true);
      }
    });
    return () => {
      alive = false;
    };
  }, [report]);

  const copy = async () => {
    await navigator.clipboard.writeText(report.clinicalSummary);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const download = () => {
    const blob = new Blob([report.clinicalSummary], { type: 'text/plain;charset=utf-8' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `ringkasan-kilas-${report.createdAt.slice(0, 10)}.txt`;
    a.click();
    URL.revokeObjectURL(a.href);
  };

  const m = report.metrics;
  const chartMax = Math.max(0.3, ...m.perMinute.map((p) => p.cv));
  const gazeMax = Math.max(1, ...m.perMinute.map((p) => p.offEvents));
  const lvl = (k: string) => report.executive.find((d) => d.key === k)?.level;

  const tips = [
    lvl('atensi') !== 'Rendah' && { title: 'Blok kerja pendek', text: 'Fokusmu menurun seiring waktu. Coba blok kerja 10–15 menit dengan jeda singkat.' },
    report.vision.offScreenEvents > 3 && { title: 'Kurangi pemicu visual', text: 'Taruh HP di luar jangkauan pandang dan tutup tab yang tidak dipakai.' },
    lvl('impuls') !== 'Rendah' && { title: 'Beri jeda sebelum merespons', text: 'Biasakan membaca ulang pesan sebelum menekan kirim.' },
    lvl('waktu') !== 'Rendah' && { title: 'Jam yang terlihat', text: 'Persepsi waktumu meleset. Pakai timer visual saat mengerjakan tugas.' },
    { title: 'Kerja ditemani', text: 'Belajar di samping teman atau lewat video call sunyi (body doubling).' },
    { title: 'Pengingat di luar kepala', text: 'Timer dan daftar tugas yang selalu terlihat di meja.' },
  ]
    .filter(Boolean)
    .slice(0, 3) as { title: string; text: string }[];

  return (
    <div className="stack-lg report">
      {missing.length > 0 && (
        <section className="notice notice-error">
          <p>
            <strong>Mode pengembangan:</strong> {missing.length} teks item PHQ-2/GAD-2 belum diisi, jadi skornya belum valid.
            Tempel teks resmi di <code>src/data/officialItems.ts</code>.
          </p>
        </section>
      )}

      <section className="profile-reveal">
        <div className="profile-stage">
          <span className="profile-ring" aria-hidden="true" />
          <img src={profile.image} alt={`Maskot ${profile.name}`} className="profile-img" />
        </div>
        <div className="stack-sm profile-copy">
          <span className="eyebrow">Profil fokusmu</span>
          <h1 className="display profile-name">{profile.name}</h1>
          <p className="lead"><strong>{profile.tagline}</strong> {profile.description}</p>
          <div className="row">
            {profile.strengths.map((x) => <span key={x} className="strength">{x}</span>)}
          </div>
          <div className="profile-strip" aria-label="Enam profil fokus">
            {PROFILE_ORDER.map((k) => (
              <span key={k} className={`profile-dot ${k === report.profileKey ? 'on' : ''}`} title={PROFILES[k].name}>
                <img src={PROFILES[k].image} alt="" />
              </span>
            ))}
          </div>
          <p className="muted small">Profil adalah ilustrasi pola, bukan diagnosis.</p>
        </div>
      </section>

      <section className="card split report-hero">
        <div className="stack-sm">
          <Mascot size={110} mood="cheer" bubbleSide="right" message="Kamu sudah menyelesaikan semuanya. Keren!" />
          <span className="muted small">Hasil skrining · {new Date(report.createdAt).toLocaleString('id-ID')}</span>
          <h1 className="h1">{report.band}</h1>
          <p className="lead">{report.headline}</p>
          <p>{narrative}</p>
          {byAI && (
            <span className="pill small">
              <Sparkles size={14} aria-hidden="true" /> Narasi ditulis AI dari angka di laporan ini
            </span>
          )}
          <div className="row no-print">
            <a className="btn btn-primary" href="#rujukan">Cari layanan lanjutan</a>
            <a className="btn btn-accent" href="#ringkasan">Ringkasan untuk psikolog</a>
          </div>
        </div>
        <div className="stack-md">
          <div className="score-box">
            <span className="eyebrow">ASRS v1.1 Screener · resmi</span>
            <div className="score-row">
              <span className="score-big">{report.asrs.total}</span>
              <span className="muted">/ 24 · {report.asrs.stratum}</span>
            </div>
            <div className="scale" aria-hidden="true">
              <span style={{ flex: 10 }}>0–9</span>
              <span style={{ flex: 4 }}>10–13</span>
              <span style={{ flex: 4 }} className="pos">14–17</span>
              <span style={{ flex: 7 }} className="pos">18–24</span>
            </div>
            <span className="muted small">Skoring pembaruan Harvard 2024: ≥14 = skrining positif.</span>
          </div>
          <div className="row">
            <div className="mini-score"><span className="muted small">PHQ-2 (suasana hati)</span><strong>{report.phq2 ?? '-'} / 6</strong></div>
            <div className="mini-score"><span className="muted small">GAD-2 (kecemasan)</span><strong>{report.gad2 ?? '-'} / 6</strong></div>
          </div>
        </div>
      </section>

      {report.caveats.length > 0 && (
        <section className="notice stack-xs">
          {report.caveats.map((c) => <p key={c}>{c}</p>)}
        </section>
      )}

      <section className="card stack-md">
        <div className="row-between wrap">
          <h2 className="h2">Profil fungsi eksekutif</h2>
          <span className="muted small">Dari 3 tes objektif · patokan sementara, tidak mengubah hasil skrining</span>
        </div>
        <div className="grid-exec">
          {report.executive.map((d) => (
            <div key={d.key} className="stack-xs">
              <div className="row-between"><span>{d.label}</span><strong>{d.level}</strong></div>
              <div className="bar bar-lg"><div style={{ width: `${Math.max(4, d.score * 100)}%` }} /></div>
              <span className="muted small">{d.basis}</span>
            </div>
          ))}
        </div>
      </section>

      <section className="card stack-md">
        <div className="row-between wrap">
          <h2 className="h2">Tahap 2 · Analisis faktor</h2>
          <span className="muted small">Hanya untuk skrining ASRS positif (≥{STAGE2_CONFIG.gate})</span>
        </div>
        {!report.stage2.ran ? (
          <p className="muted">{report.stage2.reason}</p>
        ) : (
          <div className="split split-top">
            <div className="stack-md">
              <div className="score-box">
                <span className="eyebrow">Kecocokan pola dengan kelompok pasien ADHD di data klinik</span>
                <span className="score-big">{report.stage2.matchLevel}</span>
                <span className="muted small">Bukan probabilitas atau diagnosis. Dipakai untuk melihat faktor mana yang paling berperan.</span>
              </div>
              <div className="stack-sm">
                {report.stage2.contributions.map((c) => (
                  <div key={c.key} className="contrib">
                    <span className="contrib-label">{c.label}</span>
                    <div className="contrib-track" aria-hidden="true">
                      <div className={c.impact >= 0 ? 'contrib-pos' : 'contrib-neg'} style={{ width: `${Math.min(50, Math.abs(c.impact) * 25)}%` }} />
                    </div>
                    <span className="contrib-val small">{c.impact > 0 ? '+' : ''}{c.impact}</span>
                  </div>
                ))}
                <p className="muted small">Ke kanan (biru) = mendorong ke pola kelompok ADHD. Ke kiri (kuning) = lebih mirip kelompok pasien lain.</p>
              </div>
            </div>
            <div className="stack-sm">
              <h3 className="h3">Arah rujukan</h3>
              <ul className="routing">
                {report.stage2.routing.map((r) => <li key={r}>{r}</li>)}
              </ul>
            </div>
          </div>
        )}
        <p className="muted tiny">
          Model regresi logistik dilatih pada {report.stage2.meta.samples} orang. {report.stage2.meta.population}. Sumber: {report.stage2.meta.source}.
          AUC validasi silang {report.stage2.meta.cvRocAuc} (ASRS saja {report.stage2.meta.asrsOnlyRocAuc}). Penyetaraan alat ukur masih pendekatan dan perlu divalidasi.
        </p>
      </section>

      <section className="card stack-md">
        <div className="row-between wrap">
          <h2 className="h2">Fokusmu per menit (Go/No-Go)</h2>
          <div className="legend small">
            <span><i className="sw blue" />Variasi waktu reaksi</span>
            <span><i className="sw accent round" />Pandangan keluar layar</span>
          </div>
        </div>
        <div className="minute-chart" role="img" aria-label="Grafik variasi waktu reaksi dan pandangan keluar layar per menit">
          {m.perMinute.map((p) => (
            <div key={p.minute} className="minute-col" title={`Menit ${p.minute + 1}: CV ${p.cv}, ${p.offEvents}x keluar layar, ${p.omissions} terlewat`}>
              <span className="gaze-dot" style={{ width: 8 + (p.offEvents / gazeMax) * 18, height: 8 + (p.offEvents / gazeMax) * 18, opacity: p.offEvents ? 1 : 0 }} />
              <div className="cv-bar" style={{ height: `${(p.cv / chartMax) * 150}px` }} />
              <span className="muted small">{p.minute + 1}</span>
            </div>
          ))}
        </div>
        <p className="muted small">Angka di bawah batang = menit ke-. Arahkan kursor ke batang untuk detail.</p>
      </section>

      <section className="grid-3">
        {report.findings.map((f) => (
          <div key={f.title} className="card stack-sm">
            <span className={`sev sev-${f.severity}`}>{SEV_LABEL[f.severity]}</span>
            <h3 className="h3">{f.title}</h3>
            <p className="muted">{f.detail}</p>
          </div>
        ))}
      </section>

      <section id="ringkasan" className="card card-navy split">
        <div className="stack-sm">
          <h2 className="h2">Formulir hasil untuk psikolog</h2>
          <p>Laporan berformat psikometri: identitas, skor instrumen terstandar, tes fungsi eksekutif, observasi kamera, profil fokus, rekomendasi, dan lampiran jawaban.</p>
        </div>
        <div className="row no-print">
          <button type="button" className="btn btn-accent" onClick={() => setDocOpen(true)}><FileText size={16} aria-hidden="true" /> Lihat & cetak formulir</button>
          <button type="button" className="btn btn-ghost" onClick={download}><Download size={16} aria-hidden="true" /> Unduh .txt</button>
          <button type="button" className="btn btn-ghost" onClick={copy}>
            {copied ? <Check size={16} aria-hidden="true" /> : <Copy size={16} aria-hidden="true" />} {copied ? 'Tersalin' : 'Salin'}
          </button>
        </div>
      </section>

      {docOpen && createPortal(
        <div className="doc-modal" role="dialog" aria-modal="true" aria-label="Formulir hasil skrining">
          <div className="doc-toolbar">
            <div className="doc-fields">
              <label>Nama / inisial<input value={identity.name} onChange={(e) => setIdentity({ ...identity, name: e.target.value })} placeholder="opsional" /></label>
              <label>Usia<input value={identity.age} inputMode="numeric" onChange={(e) => setIdentity({ ...identity, age: e.target.value.replace(/\D/g, '').slice(0, 3) })} placeholder="opsional" /></label>
              <label>Jenis kelamin
                <select value={identity.sex} onChange={(e) => setIdentity({ ...identity, sex: e.target.value })}>
                  <option value="">—</option><option>Perempuan</option><option>Laki-laki</option>
                </select>
              </label>
            </div>
            <div className="row">
              <button type="button" className="btn btn-primary" onClick={() => window.print()}><Printer size={16} aria-hidden="true" /> Cetak / simpan PDF</button>
              <button type="button" className="icon-btn icon-btn-ghost" aria-label="Tutup" onClick={() => setDocOpen(false)}><X size={20} aria-hidden="true" /></button>
            </div>
          </div>
          <p className="doc-hint">Identitas hanya dipakai untuk formulir ini dan tidak disimpan.</p>
          <div className="doc-scroll">
            <ReportDocument report={report} identity={identity} />
          </div>
        </div>,
        document.body
      )}

      <section id="rujukan" className="stack-md no-print">
        <h2 className="h2">Langkah berikutnya: asesmen lanjutan</h2>

        <div className="card online-consult">
          <div className="stack-sm">
            <span className="eyebrow">Konsultasi online</span>
            <h3 className="h3">Ngobrol dengan profesional lewat Halodoc</h3>
            <p className="muted">
              Bisa lewat chat, panggilan suara, atau video. Siapkan ringkasan Kilas di atas supaya sesi pertamamu lebih
              terarah.
            </p>
          </div>
          <div className="row">
            <a className="btn btn-primary" href={HALODOC.psikolog} target="_blank" rel="noopener noreferrer">
              Psikolog klinis di Halodoc <ExternalLink size={16} aria-hidden="true" />
            </a>
            <a className="btn btn-outline" href={HALODOC.psikiater} target="_blank" rel="noopener noreferrer">
              Psikiater di Halodoc <ExternalLink size={16} aria-hidden="true" />
            </a>
          </div>
          <p className="muted tiny">
            Membuka situs Halodoc di tab baru. Kilas tidak berafiliasi dengan Halodoc dan tidak mengirim datamu ke sana; biaya
            konsultasi mengikuti ketentuan Halodoc.
          </p>
        </div>

        <div className="grid-3">
          <div className="card stack-sm"><h3 className="h3">Konseling kampus atau kantor</h3><p className="muted">Banyak kampus dan perusahaan punya layanan konseling gratis yang bisa merujuk ke psikolog klinis.</p></div>
          <div className="card stack-sm"><h3 className="h3">Puskesmas dengan psikolog</h3><p className="muted">Titik awal dengan BPJS. Dari sini kamu bisa dirujuk ke poli jiwa rumah sakit.</p></div>
          <div className="card stack-sm"><h3 className="h3">Poli jiwa / psikiater</h3><p className="muted">Lewat rujukan BPJS berjenjang, atau langsung sebagai pasien umum.</p></div>
        </div>
        <p className="muted small">Saat konsultasi, bawa ringkasan ini dan kalau ada, rapor atau catatan sekolah dari masa SD sebagai bukti riwayat masa kecil.</p>
      </section>

      <section className="split split-top no-print">
        <div className="card stack-md">
          <h2 className="h3">Pantau perubahannya</h2>
          <label className="check">
            <input type="checkbox" checked={Boolean(reminder)} onChange={(e) => setReminderState(setReminder(e.target.checked))} />
            <span>Ingatkan aku tes ulang 4 minggu lagi{reminder ? ` (${new Date(reminder).toLocaleDateString('id-ID')})` : ''}</span>
          </label>
          <ul className="history">
            {history.map((h) => (
              <li key={h.createdAt} className="row-between">
                <span>{new Date(h.createdAt).toLocaleDateString('id-ID')}{h.createdAt === report.createdAt ? ' · tes ini' : ''}</span>
                <strong>{h.band}{h.asrsTotal !== undefined ? ` · ASRS ${h.asrsTotal}` : ''}</strong>
              </li>
            ))}
          </ul>
          <p className="muted small">Riwayat disimpan di perangkat ini saja.</p>
          <div className="row">
            <button type="button" className="btn btn-outline" onClick={() => { clearAll(); setHistory([]); setReminderState(null); }}>Hapus semua data</button>
            <button type="button" className="btn btn-outline" onClick={onRestart}><RotateCcw size={16} aria-hidden="true" /> Tes ulang</button>
          </div>
        </div>
        <div className="card stack-md">
          <h2 className="h3">Sambil menunggu konsultasi</h2>
          {tips.map((t) => (
            <div key={t.title} className="stack-xs">
              <strong className="accent-text">{t.title}</strong>
              <span className="muted">{t.text}</span>
            </div>
          ))}
        </div>
      </section>

      <footer className="stack-xs muted tiny">
        <p>Kilas adalah alat skrining awal, bukan alat diagnosis. Hasil dapat dipengaruhi kurang tidur, stres, kecemasan, dan kondisi perangkat.</p>
        <p>{ASRS_ATTRIBUTION}</p>
        <p>{PHQ_ATTRIBUTION}</p>
      </footer>
    </div>
  );
}
