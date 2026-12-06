import model from '../data/stage2Model.json';
import { STAGE2_CONFIG } from '../config';
import type { Level, Stage2Result, TestMetrics } from '../types/sorot';

/**
 * TAHAP 2: analisis faktor (hanya untuk yang lolos penyaring ASRS).
 *
 * Model dilatih pada pasien klinik HYPERAKTIV (ADHD vs gangguan psikiatri lain), jadi hanya
 * masuk akal dipakai pada orang yang sudah punya keluhan, yaitu skrining ASRS positif.
 * Output-nya BUKAN probabilitas ADHD, melainkan:
 *   - faktor mana yang paling mendorong / menahan pola mirip kelompok pasien ADHD
 *   - arah rujukan yang paling relevan
 * Dilatih ulang lewat: python3 scripts/train_stage2_model.py
 */

const sigmoid = (z: number) => 1 / (1 + Math.exp(-Math.max(-30, Math.min(30, z))));

interface Stage2Input {
  asrsTotal: number; // 0..24 (screener 6 item)
  phq2: number | null; // 0..6
  gad2: number | null; // 0..6
  onsetBefore12: boolean;
  metrics: TestMetrics;
}

export function runStage2(input: Stage2Input): Stage2Result {
  const meta = {
    samples: model.samples,
    cvRocAuc: model.cvRocAuc,
    asrsOnlyRocAuc: model.asrsOnlyRocAuc,
    source: model.datasetSource,
    population: model.population,
  };

  if (input.asrsTotal < STAGE2_CONFIG.gate) {
    return {
      ran: false,
      reason: `Skor ASRS ${input.asrsTotal} di bawah ambang ${STAGE2_CONFIG.gate}. Model tahap 2 dilatih pada data pasien klinik, jadi tidak dipakai untuk hasil skrining negatif.`,
      matchLevel: null,
      contributions: [],
      routing: [],
      meta,
    };
  }

  // Penyetaraan ke skala data latih (proporsi dari skor maksimal masing-masing alat)
  const raw: Record<string, number> = {
    asrs_prop: input.asrsTotal / 24,
    anx_prop: (input.gad2 ?? 0) / 6,
    dep_prop: (input.phq2 ?? 0) / 6,
    omission: input.metrics.omissionRate,
    rt_cv: input.metrics.rtCv,
  };

  let logit = model.bias;
  const contributions = model.features.map((f, i) => {
    const z = (raw[f.key] - model.means[i]) / (model.stds[i] || 1);
    const impact = model.weights[i] * z;
    logit += impact;
    return { key: f.key, label: f.label, impact: Math.round(impact * 100) / 100 };
  });
  contributions.sort((a, b) => Math.abs(b.impact) - Math.abs(a.impact));

  const p = sigmoid(logit);
  const matchLevel: Level = p >= 0.65 ? 'Tinggi' : p >= 0.4 ? 'Sedang' : 'Rendah';

  // Arah rujukan (aturan transparan, bukan keluaran model)
  const routing: string[] = [];
  if (input.onsetBefore12)
    routing.push('Minta asesmen ADHD dewasa ke psikolog klinis atau psikiater. Bawa ringkasan Kilas dan bukti masa kecil (rapor, cerita orang tua).');
  else
    routing.push('Keluhanmu dilaporkan muncul belakangan. Minta profesional menelusuri juga penyebab lain seperti stres, tidur, atau suasana hati.');
  if ((input.gad2 ?? 0) >= 3)
    routing.push('Sampaikan juga keluhan cemasmu. Kecemasan bisa membuat sulit fokus dan perlu dinilai bersamaan.');
  if ((input.phq2 ?? 0) >= 3)
    routing.push('Sampaikan juga soal suasana hatimu yang menurun. Ini bisa mirip gejala ADHD dan perlu dinilai bersamaan.');

  return { ran: true, reason: null, matchLevel, contributions, routing, meta };
}
