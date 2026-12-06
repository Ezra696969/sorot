import { useState } from 'react';
import { ASRS_LIKERT_OPTIONS, WHO_ASRS_ITEMS } from '../data/clinicalScales';
import type { ClinicalScaleResponses } from '../types/sorot';
import { ArrowLeft, ArrowRight, ClipboardCheck } from 'lucide-react';

interface ClinicalScaleViewProps {
  onComplete: (responses: ClinicalScaleResponses) => void;
}

const ONSET_OPTIONS: { value: ClinicalScaleResponses['dsmOnsetUnder12']; label: string }[] = [
  { value: 'yes', label: 'Ya, sudah terlihat sejak SD / sebelum usia 12 tahun' },
  { value: 'unsure', label: 'Kurang ingat / tidak yakin' },
  { value: 'no', label: 'Tidak, baru muncul saat remaja akhir atau dewasa' },
];

const IMPAIRMENT_OPTIONS = [
  { value: 0, label: 'Tidak mengganggu aktivitas sehari-hari' },
  { value: 1, label: 'Mengganggu 1 area saja (misal hanya kerja/kuliah)' },
  { value: 2, label: 'Mengganggu 2 area (misal kerja/kuliah dan rumah)' },
  { value: 3, label: 'Mengganggu 3+ area (kerja/kuliah, rumah, dan relasi sosial)' },
];

const DIFFERENTIAL_OPTIONS = [
  { value: 0, label: 'Tidak pernah / sangat jarang' },
  { value: 1, label: 'Beberapa hari' },
  { value: 2, label: 'Lebih dari separuh minggu' },
  { value: 3, label: 'Hampir setiap hari' },
];

export function ClinicalScaleView({ onComplete }: ClinicalScaleViewProps) {
  const [page, setPage] = useState<number>(0); // 0..3
  const [asrs, setAsrs] = useState<Record<string, number>>({});
  const [dsmOnsetUnder12, setDsmOnsetUnder12] = useState<
    ClinicalScaleResponses['dsmOnsetUnder12'] | null
  >(null);
  const [dsmImpairmentAreas, setDsmImpairmentAreas] = useState<number | null>(null);
  const [sleepBurnout, setSleepBurnout] = useState<number | null>(null);
  const [gad2Item1, setGad2Item1] = useState<number | null>(null);
  const [gad2Item2, setGad2Item2] = useState<number | null>(null);
  const [phq2Item1, setPhq2Item1] = useState<number | null>(null);
  const [phq2Item2, setPhq2Item2] = useState<number | null>(null);

  const pageItems =
    page === 0
      ? WHO_ASRS_ITEMS.slice(0, 6)
      : page === 1
      ? WHO_ASRS_ITEMS.slice(6, 12)
      : page === 2
      ? WHO_ASRS_ITEMS.slice(12, 18)
      : [];

  const isCurrentPageComplete =
    page < 3
      ? pageItems.every((item) => asrs[item.id] !== undefined)
      : dsmOnsetUnder12 !== null &&
        dsmImpairmentAreas !== null &&
        sleepBurnout !== null &&
        gad2Item1 !== null &&
        gad2Item2 !== null &&
        phq2Item1 !== null &&
        phq2Item2 !== null;

  const pageTitles = [
    'WHO ASRS v1.1 • Bagian A (6 Indikator Inti)',
    'WHO ASRS v1.1 • Bagian B1 (Atensi & Organisasi)',
    'WHO ASRS v1.1 • Bagian B2 (Kegelisahan & Impulsivitas)',
    'Kriteria DSM-5 & Penyaring Pembanding',
  ];

  const handleNext = () => {
    if (!isCurrentPageComplete) return;
    if (page < 3) {
      setPage((prev) => prev + 1);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } else if (
      dsmOnsetUnder12 !== null &&
      dsmImpairmentAreas !== null &&
      sleepBurnout !== null &&
      gad2Item1 !== null &&
      gad2Item2 !== null &&
      phq2Item1 !== null &&
      phq2Item2 !== null
    ) {
      onComplete({
        asrs,
        dsmOnsetUnder12,
        dsmImpairmentAreas,
        sleepBurnout,
        gad2Item1,
        gad2Item2,
        phq2Item1,
        phq2Item2,
        anxiety: gad2Item1 + gad2Item2,
        mood: phq2Item1 + phq2Item2,
      });
    }
  };

  return (
    <div className="card-panel">
      <div className="step-label">
        Langkah 2 dari 2 • Halaman {page + 1}/4
      </div>
      <h2>{pageTitles[page]}</h2>
      <p className="panel-desc">
        {page < 3
          ? 'Pilih seberapa sering Anda mengalami kondisi berikut dalam 6 bulan terakhir.'
          : 'Pertanyaan berikut membantu memvalidasi riwayat gejala sesuai standar DSM-5 dan menyaring faktor stres/tidur.'}
      </p>

      {page < 3 ? (
        <div className="asrs-list">
          {pageItems.map((item) => (
            <div key={item.id} className="asrs-item-card">
              <div className="asrs-question-text">
                <span className="asrs-num">#{item.number}</span>
                <span>{item.text}</span>
              </div>
              <div className="likert-row">
                {ASRS_LIKERT_OPTIONS.map((opt) => {
                  const selected = asrs[item.id] === opt.value;
                  return (
                    <button
                      key={opt.value}
                      type="button"
                      className={`likert-btn ${selected ? 'selected' : ''}`}
                      onClick={() =>
                        setAsrs((prev) => ({
                          ...prev,
                          [item.id]: opt.value,
                        }))
                      }
                    >
                      {opt.label}
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      ) : (
        <div className="asrs-list">
          <div className="asrs-item-card">
            <div className="asrs-question-text">
              <span className="asrs-num">DSM-1</span>
              <span>
                Apakah pola kesulitan fokus atau kegelisahan seperti ini sudah mulai terlihat sejak
                masa kanak-kanak (sebelum usia 12 tahun)?
              </span>
            </div>
            <div className="choice-col">
              {ONSET_OPTIONS.map((opt) => (
                <button
                  key={opt.value}
                  type="button"
                  className={`choice-btn ${dsmOnsetUnder12 === opt.value ? 'selected' : ''}`}
                  onClick={() => setDsmOnsetUnder12(opt.value)}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          <div className="asrs-item-card">
            <div className="asrs-question-text">
              <span className="asrs-num">DSM-2</span>
              <span>
                Di berapa banyak area kehidupan gejala tersebut menimbulkan hambatan nyata?
              </span>
            </div>
            <div className="choice-col">
              {IMPAIRMENT_OPTIONS.map((opt) => (
                <button
                  key={opt.value}
                  type="button"
                  className={`choice-btn ${dsmImpairmentAreas === opt.value ? 'selected' : ''}`}
                  onClick={() => setDsmImpairmentAreas(opt.value)}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          <div className="asrs-item-card">
            <div className="asrs-question-text">
              <span className="asrs-num">Tidur</span>
              <span>
                Dalam 2 minggu terakhir, seberapa sering Anda mengalami kurang tidur berat atau
                kelelahan kerja (burnout)?
              </span>
            </div>
            <div className="likert-row">
              {DIFFERENTIAL_OPTIONS.map((opt) => (
                <button
                  key={opt.value}
                  type="button"
                  className={`likert-btn ${sleepBurnout === opt.value ? 'selected' : ''}`}
                  onClick={() => setSleepBurnout(opt.value)}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          <div className="asrs-item-card">
            <div className="asrs-question-text">
              <span className="asrs-num">GAD-2 #1</span>
              <span>
                Dalam 2 minggu terakhir, seberapa sering Anda merasa gugup, cemas, atau sangat
                tegang?
              </span>
            </div>
            <div className="likert-row">
              {DIFFERENTIAL_OPTIONS.map((opt) => (
                <button
                  key={opt.value}
                  type="button"
                  className={`likert-btn ${gad2Item1 === opt.value ? 'selected' : ''}`}
                  onClick={() => setGad2Item1(opt.value)}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          <div className="asrs-item-card">
            <div className="asrs-question-text">
              <span className="asrs-num">GAD-2 #2</span>
              <span>
                Dalam 2 minggu terakhir, seberapa sering Anda tidak mampu menghentikan atau
                mengendalikan rasa khawatir?
              </span>
            </div>
            <div className="likert-row">
              {DIFFERENTIAL_OPTIONS.map((opt) => (
                <button
                  key={opt.value}
                  type="button"
                  className={`likert-btn ${gad2Item2 === opt.value ? 'selected' : ''}`}
                  onClick={() => setGad2Item2(opt.value)}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          <div className="asrs-item-card">
            <div className="asrs-question-text">
              <span className="asrs-num">PHQ-2 #1</span>
              <span>
                Dalam 2 minggu terakhir, seberapa sering Anda kurang berminat atau kurang bergairah
                dalam melakukan berbagai hal?
              </span>
            </div>
            <div className="likert-row">
              {DIFFERENTIAL_OPTIONS.map((opt) => (
                <button
                  key={opt.value}
                  type="button"
                  className={`likert-btn ${phq2Item1 === opt.value ? 'selected' : ''}`}
                  onClick={() => setPhq2Item1(opt.value)}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          <div className="asrs-item-card">
            <div className="asrs-question-text">
              <span className="asrs-num">PHQ-2 #2</span>
              <span>
                Dalam 2 minggu terakhir, seberapa sering Anda merasa murung, tertekan, atau putus
                asa?
              </span>
            </div>
            <div className="likert-row">
              {DIFFERENTIAL_OPTIONS.map((opt) => (
                <button
                  key={opt.value}
                  type="button"
                  className={`likert-btn ${phq2Item2 === opt.value ? 'selected' : ''}`}
                  onClick={() => setPhq2Item2(opt.value)}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      <div className="form-nav-row">
        {page > 0 ? (
          <button
            type="button"
            className="secondary-btn"
            onClick={() => {
              setPage((prev) => prev - 1);
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
          >
            <ArrowLeft size={16} />
            <span>Sebelumnya</span>
          </button>
        ) : (
          <div />
        )}

        <button
          type="button"
          className="primary-btn"
          disabled={!isCurrentPageComplete}
          onClick={handleNext}
        >
          {page < 3 ? (
            <>
              <span>Lanjut ({page + 1}/4)</span>
              <ArrowRight size={16} />
            </>
          ) : (
            <>
              <ClipboardCheck size={16} />
              <span>Lihat Laporan XAI</span>
            </>
          )}
        </button>
      </div>
    </div>
  );
}
