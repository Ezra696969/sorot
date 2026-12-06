import { PROFILES } from '../data/profiles';
import { ASRS_ATTRIBUTION, PHQ_ATTRIBUTION, provisionalText } from '../data/officialItems';
import { QUESTIONS } from '../data/triage';
import { STAGE2_CONFIG } from '../config';
import type { Report, VisionSummary } from '../types/sorot';

export interface Identity {
  name: string;
  age: string;
  sex: string;
}

const fmtDate = (iso: string) => new Date(iso).toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' });
const fmtTime = (iso: string) => new Date(iso).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' });
const pct = (v: number) => `${(v * 100).toFixed(1)}%`;

/**
 * Formulir laporan hasil skrining bergaya laporan psikometri (siap cetak A4 / simpan PDF).
 * Dipakai di pratinjau dan saat dicetak.
 */
export function ReportDocument({ report: r, identity }: { report: Report; identity: Identity }) {
  const profile = PROFILES[r.profileKey];
  const provisional = provisionalText();
  const camRows: [string, VisionSummary | undefined][] = [
    ['Go/No-Go', r.vision],
    ['Stroop', r.stroop.vision],
    ['Estimasi waktu', r.time.vision],
  ];

  return (
    <article className="print-doc">
      <header className="doc-head">
        <div className="doc-brand">
          <img src="/mascot/sorot-mascot-head.webp" alt="" />
          <div>
            <strong>KILAS</strong>
            <span>Deteksi Dini ADHD Dewasa</span>
          </div>
        </div>
        <div className="doc-title">
          <h1>Laporan Hasil Skrining Awal</h1>
          <p>Pemeriksaan fungsi atensi & eksekutif berbasis kuesioner terstandar dan tes objektif</p>
        </div>
        <div className="doc-stamp">RAHASIA</div>
      </header>

      <table className="doc-meta">
        <tbody>
          <tr>
            <th>No. sesi</th><td>KLS-{r.sessionId}</td>
            <th>Tanggal</th><td>{fmtDate(r.createdAt)}, {fmtTime(r.createdAt)} WIB</td>
          </tr>
        </tbody>
      </table>

      <section>
        <h2>I. Identitas peserta</h2>
        <table className="doc-table doc-kv">
          <tbody>
            <tr><th>Nama / inisial</th><td>{identity.name || '—'}</td><th>Usia</th><td>{identity.age ? `${identity.age} tahun` : '—'}</td></tr>
            <tr><th>Jenis kelamin</th><td>{identity.sex || '—'}</td><th>Mode tes</th><td>{r.mode === 'penuh' ? 'Penuh' : 'Demo (singkat)'}</td></tr>
            <tr><th>Cara merespons</th><td>{r.method === 'spasi' ? 'Tombol spasi' : r.method === 'klik' ? 'Klik mouse' : 'Sentuh layar'}</td><th>Versi Stroop</th><td>{r.stroop.trials.length ? (r.stroop.variant === 'warna' ? 'Warna' : 'Angka (ramah buta warna)') : '—'}</td></tr>
          </tbody>
        </table>
      </section>

      <section>
        <h2>II. Tujuan dan prosedur</h2>
        <p>
          Pemeriksaan ini bertujuan mendeteksi secara dini kecenderungan gejala ADHD pada orang dewasa dan menyiapkan
          informasi untuk asesmen lanjutan oleh psikolog klinis atau psikiater. Prosedur terdiri dari kuesioner skrining
          terstandar, tiga tes fungsi eksekutif berbasis komputer, dan observasi perilaku melalui kamera yang diproses di
          perangkat peserta (video tidak disimpan).
        </p>
      </section>

      <section>
        <h2>III. Hasil instrumen skrining terstandar</h2>
        <table className="doc-table">
          <thead>
            <tr><th>Instrumen</th><th>Skor</th><th>Rentang</th><th>Batas</th><th>Kategori</th></tr>
          </thead>
          <tbody>
            <tr>
              <td>ASRS v1.1 Screener (6 item)</td>
              <td className="num">{r.asrs.total}</td><td>0–24</td><td>≥ 14 positif</td>
              <td><strong>{r.asrs.stratum}</strong></td>
            </tr>
            <tr>
              <td className="sub">· Subskala atensi (item 1–4)</td>
              <td className="num">{r.asrs.inattention}</td><td>0–16</td><td>—</td><td>—</td>
            </tr>
            <tr>
              <td className="sub">· Subskala hiperaktif-impulsif (item 5–6)</td>
              <td className="num">{r.asrs.hyperactivity}</td><td>0–8</td><td>—</td><td>—</td>
            </tr>
            <tr>
              <td>PHQ-2 (suasana hati)</td>
              <td className="num">{r.phq2 ?? '—'}</td><td>0–6</td><td>≥ 3</td>
              <td>{r.phq2 === null ? '—' : r.phq2 >= 3 ? 'Perlu evaluasi lanjutan' : 'Di bawah batas'}</td>
            </tr>
            <tr>
              <td>GAD-2 (kecemasan)</td>
              <td className="num">{r.gad2 ?? '—'}</td><td>0–6</td><td>≥ 3</td>
              <td>{r.gad2 === null ? '—' : r.gad2 >= 3 ? 'Perlu evaluasi lanjutan' : 'Di bawah batas'}</td>
            </tr>
          </tbody>
        </table>
        <p className="doc-note">Skoring ASRS mengikuti pembaruan Harvard (2024): 0–9 negatif rendah, 10–13 negatif tinggi, 14–17 positif rendah, 18–24 positif tinggi.</p>
      </section>

      <section>
        <h2>IV. Hasil tes fungsi eksekutif</h2>
        <table className="doc-table">
          <thead>
            <tr><th>Sub-tes</th><th>Indikator</th><th>Hasil</th></tr>
          </thead>
          <tbody>
            <tr><td rowSpan={4}>Go/No-Go ({r.metrics.goCount + r.metrics.nogoCount} stimulus)</td><td>Rata-rata waktu reaksi (SD; CV)</td><td className="num">{r.metrics.meanRtMs} ms (±{r.metrics.sdRtMs}; {r.metrics.rtCv})</td></tr>
            <tr><td>Respons terlewat (omission)</td><td className="num">{pct(r.metrics.omissionRate)}</td></tr>
            <tr><td>Respons pada pengecoh (commission)</td><td className="num">{pct(r.metrics.commissionRate)}</td></tr>
            <tr><td>Perlambatan paruh kedua</td><td className="num">{r.metrics.slowingPercent}%</td></tr>
            {r.stroop.trials.length > 0 && (
              <>
                <tr><td rowSpan={2}>Stroop ({r.stroop.variant})</td><td>Efek interferensi</td><td className="num">{r.stroop.interferenceMs} ms</td></tr>
                <tr><td>Akurasi soal inkongruen</td><td className="num">{r.stroop.incongruentAccuracyPercent}%</td></tr>
              </>
            )}
            <tr><td>Estimasi waktu ({r.time.rounds.length} putaran)</td><td>Rata-rata selisih dari target</td><td className="num">{r.time.meanAbsErrorPercent}% ({r.time.bias})</td></tr>
          </tbody>
        </table>

        <h3>Profil fungsi eksekutif</h3>
        <table className="doc-table">
          <thead>
            <tr><th>Domain</th><th>Dasar pengukuran</th><th>Tingkat</th></tr>
          </thead>
          <tbody>
            {r.executive.map((d) => (
              <tr key={d.key}><td>{d.label}</td><td>{d.basis}</td><td><strong>{d.level}</strong></td></tr>
            ))}
          </tbody>
        </table>
        <p className="doc-note">Tingkat dibandingkan patokan sementara yang belum dinormakan pada populasi Indonesia; bersifat deskriptif dan tidak mengubah hasil skrining.</p>
      </section>

      <section>
        <h2>V. Observasi perilaku (kamera)</h2>
        <table className="doc-table">
          <thead>
            <tr><th>Saat sub-tes</th><th>Pandangan keluar layar</th><th>Gerak kepala / menit</th><th>Wajah tak terdeteksi</th></tr>
          </thead>
          <tbody>
            {camRows.map(([name, v]) => (
              <tr key={name}>
                <td>{name}</td>
                <td className="num">{v ? `${v.offScreenEvents}× (${v.offScreenPercent}%)` : '—'}</td>
                <td className="num">{v ? v.headMovementPerMin : '—'}</td>
                <td className="num">{v ? `${v.faceMissingPercent}%` : '—'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>

      <section>
        <h2>VI. Konteks klinis (laporan diri)</h2>
        <table className="doc-table doc-kv">
          <tbody>
            <tr><th>Gejala sebelum usia 12 tahun</th><td>{r.dsmContext.onsetBefore12 ? 'Ya / kemungkinan ya' : 'Tidak atau ragu'}</td></tr>
            <tr><th>Bidang kehidupan terdampak</th><td>{r.dsmContext.impactAreas.join(', ') || 'Tidak disebutkan'}</td></tr>
          </tbody>
        </table>
      </section>

      <section className="doc-keep">
        <h2>VII. Analisis faktor (tahap 2)</h2>
        {r.stage2.ran ? (
          <>
            <p>
              Kecocokan pola dengan kelompok pasien ADHD pada data klinis: <strong>{r.stage2.matchLevel}</strong>. Faktor yang paling
              berperan:
            </p>
            <table className="doc-table">
              <thead><tr><th>Faktor</th><th>Kontribusi</th><th>Arah</th></tr></thead>
              <tbody>
                {r.stage2.contributions.map((c) => (
                  <tr key={c.key}><td>{c.label}</td><td className="num">{c.impact > 0 ? '+' : ''}{c.impact}</td><td>{c.impact >= 0 ? 'Ke pola ADHD' : 'Ke pola kondisi lain'}</td></tr>
                ))}
              </tbody>
            </table>
            <p className="doc-note">Regresi logistik, data HYPERAKTIV (n={r.stage2.meta.samples}), AUC validasi silang {r.stage2.meta.cvRocAuc}. Hanya dijalankan bila ASRS ≥ {STAGE2_CONFIG.gate}.</p>
          </>
        ) : (
          <p>Tidak dijalankan: skor ASRS di bawah ambang {STAGE2_CONFIG.gate}.</p>
        )}
      </section>

      <section className="doc-keep doc-profile">
        <img src={profile.image} alt={profile.name} />
        <div>
          <h2>VIII. Profil fokus: {profile.name}</h2>
          <p><em>{profile.tagline}</em> {profile.description}</p>
          <p className="doc-note">Profil adalah ilustrasi pola untuk memudahkan pemahaman, bukan kategori diagnosis. Dasar penentuan: {profile.rule}.</p>
        </div>
      </section>

      <section className="doc-keep">
        <h2>IX. Kesimpulan dan rekomendasi</h2>
        <p className="doc-conclusion"><strong>{r.band}.</strong> {r.headline}</p>
        <ul>
          {(r.stage2.ran ? r.stage2.routing : profile.tips).map((t) => <li key={t}>{t}</li>)}
          {r.caveats.map((c) => <li key={c}>{c}</li>)}
        </ul>
      </section>

      <section className="doc-keep">
        <h2>X. Batasan</h2>
        <p className="doc-note">
          Laporan ini adalah hasil skrining awal, bukan diagnosis. Diagnosis ADHD hanya dapat ditegakkan oleh psikolog klinis
          atau psikiater melalui asesmen komprehensif. Hasil dapat dipengaruhi kurang tidur, stres, kecemasan, kondisi
          perangkat, dan pencahayaan.{provisional.length > 0 ? ` ${provisional.length} butir kuesioner masih memakai terjemahan tim yang belum divalidasi.` : ''}
        </p>
      </section>

      <section className="doc-sign doc-keep">
        <div><span>Peserta</span><i /><small>Nama & tanda tangan</small></div>
        <div><span>Ditinjau oleh (psikolog/psikiater)</span><i /><small>Nama, SIP & tanda tangan</small></div>
      </section>

      <section className="doc-appendix">
        <h2>Lampiran: jawaban per butir</h2>
        <table className="doc-table doc-small">
          <thead><tr><th>#</th><th>Instrumen</th><th>Butir</th><th>Jawaban</th><th>Skor</th></tr></thead>
          <tbody>
            {r.answers.map((a, i) => {
              const q = QUESTIONS.find((x) => x.id === a.questionId);
              return (
                <tr key={a.questionId}>
                  <td>{i + 1}</td><td>{a.instrument.toUpperCase()}</td>
                  <td>{q?.text || a.questionId}{a.freeText ? <em> — “{a.freeText}”</em> : null}</td>
                  <td>{a.labels.join(', ') || '—'}</td><td className="num">{a.value}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </section>

      <footer className="doc-foot">
        <p>{ASRS_ATTRIBUTION}</p>
        <p>{PHQ_ATTRIBUTION}</p>
        <p>Dibuat oleh Kilas (prototipe Hackvidia, Arkavidia 11.0) · KLS-{r.sessionId}</p>
      </footer>
    </article>
  );
}
