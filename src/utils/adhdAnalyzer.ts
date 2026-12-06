import { INDICATOR_RANGES as R, TEST_CONFIG } from '../config';
import { QUESTIONS } from '../data/triage';
import { runStage2 } from './stage2';
import type { ProfileKey } from '../data/profiles';
import type {
  AsrsStratum,
  Band,
  ExecutiveDomain,
  Finding,
  Level,
  Report,
  StroopResult,
  TestMetrics,
  TestResult,
  TimeResult,
  TriageAnswer,
  VisionSummary,
} from '../types/sorot';

/**
 * Logika penilaian Kilas, dua lapis:
 *
 * 1. HASIL SKRINING UTAMA = skoring resmi ASRS v1.1 Screener (pembaruan Harvard 2024):
 *    jumlah 0–24, ≥14 positif. Ini satu-satunya bagian yang sudah tervalidasi, jadi
 *    hanya ini yang menentukan tingkat indikasi.
 * 2. PROFIL FUNGSI EKSEKUTIF dari tes objektif (Go/No-Go + kamera, Stroop, estimasi waktu).
 *    Patokannya SEMENTARA (config.ts) dan belum divalidasi, jadi hanya bersifat deskriptif
 *    dan TIDAK mengubah hasil skrining.
 *
 * Tidak ada model ML di sini: belum ada data berlabel diagnosis untuk melatihnya.
 */

const mean = (xs: number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : 0);
const sd = (xs: number[]) => {
  if (xs.length < 2) return 0;
  const m = mean(xs);
  return Math.sqrt(xs.reduce((a, v) => a + (v - m) ** 2, 0) / (xs.length - 1));
};
const norm = (v: number, [lo, hi]: readonly [number, number]) => Math.max(0, Math.min(1, (v - lo) / (hi - lo)));
const level = (s: number): Level => (s >= 0.65 ? 'Tinggi' : s >= 0.4 ? 'Sedang' : 'Rendah');
const pct = (v: number) => `${Math.round(v * 100)}%`;

export function computeTestMetrics(result: TestResult): TestMetrics {
  const go = result.trials.filter((t) => t.stimulus === 'go');
  const nogo = result.trials.filter((t) => t.stimulus === 'nogo');
  const validRt = (ts: typeof go) =>
    ts.filter((t) => t.responded && !t.anticipatory && t.rtMs !== null).map((t) => t.rtMs as number);

  const rts = validRt(go);
  const meanRt = mean(rts);
  const sdRt = sd(rts);
  const half = Math.floor(go.length / 2);
  const firstMean = mean(validRt(go.slice(0, half)));
  const secondMean = mean(validRt(go.slice(half)));

  const minutes = new Map<number, typeof result.trials>();
  for (const t of result.trials) {
    const m = Math.floor(t.onsetMs / 60000);
    minutes.set(m, [...(minutes.get(m) ?? []), t]);
  }
  const perMinute = [...minutes.entries()]
    .sort((a, b) => a[0] - b[0])
    .map(([minute, ts]) => {
      const g = ts.filter((t) => t.stimulus === 'go');
      const r = validRt(g);
      const m = mean(r);
      return {
        minute,
        meanRt: Math.round(m),
        cv: m > 0 ? Math.round((sd(r) / m) * 100) / 100 : 0,
        omissions: g.filter((t) => !t.responded).length,
        commissions: ts.filter((t) => t.stimulus === 'nogo' && t.responded).length,
        offEvents: result.vision.perMinute.find((v) => v.minute === minute)?.offEvents ?? 0,
      };
    });

  return {
    goCount: go.length,
    nogoCount: nogo.length,
    meanRtMs: Math.round(meanRt),
    sdRtMs: Math.round(sdRt),
    rtCv: meanRt > 0 ? Math.round((sdRt / meanRt) * 100) / 100 : 0,
    omissionRate: go.length ? go.filter((t) => !t.responded).length / go.length : 0,
    commissionRate: nogo.length ? nogo.filter((t) => t.responded).length / nogo.length : 0,
    anticipatoryCount: result.trials.filter((t) => t.anticipatory).length + result.strayResponses,
    slowingPercent: firstMean > 0 ? Math.round(((secondMean - firstMean) / firstMean) * 100) : 0,
    perMinute,
  };
}

const sumOf = (answers: TriageAnswer[], instrument: TriageAnswer['instrument']) =>
  answers.filter((a) => a.instrument === instrument).reduce((s, a) => s + a.value, 0);
const countOf = (answers: TriageAnswer[], instrument: TriageAnswer['instrument']) =>
  answers.filter((a) => a.instrument === instrument).length;

function asrsStratum(total: number): AsrsStratum {
  if (total >= 18) return 'Positif tinggi';
  if (total >= 14) return 'Positif rendah';
  if (total >= 10) return 'Negatif tinggi';
  return 'Negatif rendah';
}

const EMPTY_STROOP: StroopResult = {
  variant: 'warna',
  trials: [],
  congruentMeanRtMs: 0,
  incongruentMeanRtMs: 0,
  interferenceMs: 0,
  accuracyPercent: 0,
  incongruentAccuracyPercent: 0,
};

export function generateReport(
  result: TestResult,
  stroop: StroopResult | null,
  time: TimeResult,
  answers: TriageAnswer[]
): Report {
  const m = computeTestMetrics(result);
  const v = result.vision;

  // ---------- 1. skrining resmi ----------
  const asrsTotal = sumOf(answers, 'asrs');
  const asrsComplete = countOf(answers, 'asrs') === 6;
  const stratum = asrsStratum(asrsTotal);
  const asrsPositive = asrsTotal >= 14;
  const phq2 = countOf(answers, 'phq2') === 2 ? sumOf(answers, 'phq2') : null;
  const gad2 = countOf(answers, 'gad2') === 2 ? sumOf(answers, 'gad2') : null;
  const onset = answers.find((a) => a.questionId === 'ctx_onset')?.value ?? 1;
  const impactAreas = answers.find((a) => a.questionId === 'ctx_impact')?.labels ?? [];
  const sleep = answers.find((a) => a.questionId === 'ctx_sleep')?.value ?? 0;

  const band: Band =
    stratum === 'Positif tinggi'
      ? 'Indikasi tinggi'
      : asrsPositive || stratum === 'Negatif tinggi'
      ? 'Indikasi sedang'
      : 'Indikasi rendah';

  // ---------- 2. profil fungsi eksekutif (deskriptif) ----------
  const visionUsable = v.framesAnalyzed > 0 && v.faceMissingPercent <= 40;
  const sustained = mean([
    norm(m.omissionRate, R.omissionRate),
    norm(m.rtCv, R.rtCv),
    norm(m.slowingPercent, R.slowingPercent),
    ...(visionUsable ? [norm(v.offScreenPercent, R.offScreenPercent)] : []),
  ]);
  const impulse = norm(m.commissionRate, R.commissionRate);
  const interference = stroop
    ? mean([
        norm(stroop.interferenceMs, R.stroopInterferenceMs),
        norm(1 - stroop.incongruentAccuracyPercent / 100, R.stroopIncongruentErrorRate),
      ])
    : null;
  const timing = norm(time.meanAbsErrorPercent, R.timeErrorPercent);
  // Kamera menyala di ketiga tes. Aktivitas motorik = rata-rata gerak kepala dari semua segmen
  // yang datanya cukup (dibobot jumlah frame).
  const usable = (x?: VisionSummary) => Boolean(x && x.framesAnalyzed > 0 && x.faceMissingPercent <= 40);
  const segments = [v, stroop?.vision, time.vision].filter(usable) as VisionSummary[];
  const totalFrames = segments.reduce((a, x) => a + x.framesAnalyzed, 0);
  const headAll = totalFrames ? segments.reduce((a, x) => a + x.headMovementPerMin * x.framesAnalyzed, 0) / totalFrames : 0;
  const motor = segments.length ? norm(headAll, R.headMovementPerMin) : null;

  const exec: ExecutiveDomain[] = [
    {
      key: 'atensi',
      label: 'Atensi berkelanjutan',
      score: sustained,
      level: level(sustained),
      basis: 'Go/No-Go: terlewat, variasi RT, perlambatan' + (visionUsable ? ', arah pandang' : ''),
    },
    { key: 'impuls', label: 'Kontrol impuls', score: impulse, level: level(impulse), basis: 'Go/No-Go: respons ke stimulus pengecoh' },
  ];
  if (interference !== null)
    exec.push({
      key: 'interferensi',
      label: 'Kontrol interferensi',
      score: interference,
      level: level(interference),
      basis: 'Stroop: selisih waktu & akurasi soal inkongruen',
    });
  exec.push({ key: 'waktu', label: 'Persepsi waktu', score: timing, level: level(timing), basis: 'Estimasi waktu: selisih dari target' });
  if (motor !== null)
    exec.push({ key: 'motorik', label: 'Aktivitas motorik', score: motor, level: level(motor), basis: `Kamera: gerak kepala per menit di ${segments.length} tes` });

  // ---------- temuan ----------
  const findings: Finding[] = [];
  const sev = (s: number): Finding['severity'] => (s >= 0.65 ? 'tinggi' : s >= 0.35 ? 'perhatian' : 'wajar');

  findings.push({
    title: 'ASRS v1.1 Screener (resmi)',
    detail: asrsComplete
      ? `Skor ${asrsTotal}/24, kategori ${stratum.toLowerCase()} (batas positif ≥14).`
      : 'Kuesioner belum lengkap, jadi hasil skrining resmi tidak bisa dihitung.',
    severity: asrsTotal >= 18 ? 'tinggi' : asrsTotal >= 10 ? 'perhatian' : 'wajar',
  });

  const worstMinute = [...m.perMinute].sort((a, b) => b.cv - a.cv)[0];
  const decayDetail =
    m.slowingPercent > 5
      ? `Waktu reaksimu melambat ${m.slowingPercent}% di paruh kedua tes. Variasi terbesar di menit ke-${(worstMinute?.minute ?? 0) + 1}.`
      : `Kecepatan responmu relatif terjaga sampai akhir (perubahan ${m.slowingPercent}%).`;
  findings.push({ title: 'Daya tahan fokus', detail: decayDetail, severity: sev(norm(m.slowingPercent, R.slowingPercent)) });
  findings.push({
    title: 'Konsistensi & kelalaian',
    detail: `Rata-rata ${m.meanRtMs} ms (variasi ±${m.sdRtMs} ms, CV ${m.rtCv}). ${pct(m.omissionRate)} lingkaran biru terlewat.`,
    severity: sev(mean([norm(m.rtCv, R.rtCv), norm(m.omissionRate, R.omissionRate)])),
  });
  findings.push({
    title: 'Kontrol impuls',
    detail: `${Math.round(m.commissionRate * m.nogoCount)} dari ${m.nogoCount} segitiga oranye tetap direspons (${pct(m.commissionRate)}).${
      m.anticipatoryCount ? ` ${m.anticipatoryCount} respons terlalu cepat (menebak).` : ''
    }`,
    severity: sev(impulse),
  });
  if (stroop)
    findings.push({
      title: `Kontrol interferensi (Stroop ${stroop.variant})`,
      detail: `${stroop.variant === 'warna' ? 'Kata yang warnanya tidak cocok' : 'Angka yang nilainya tidak cocok dengan jumlahnya'} membuatmu ${stroop.interferenceMs} ms lebih lambat, dengan akurasi ${stroop.incongruentAccuracyPercent}% pada soal tersebut.${
        usable(stroop.vision) && stroop.vision!.offScreenEvents > 0 ? ` Pandangan keluar layar ${stroop.vision!.offScreenEvents} kali selama tes ini.` : ''
      }`,
      severity: sev(interference ?? 0),
    });
  findings.push({
    title: 'Persepsi waktu',
    detail: `Rata-rata meleset ${time.meanAbsErrorPercent}% dari target (${time.bias}).${
      usable(time.vision) ? ` Gerak kepala saat menunggu: ${time.vision!.headMovementPerMin} lebar wajah/menit.` : ''
    }`,
    severity: sev(timing),
  });
  if (visionUsable) {
    const peak = [...v.perMinute].sort((a, b) => b.offEvents - a.offEvents)[0];
    findings.push({
      title: 'Arah pandang & gerak kepala',
      detail: `${
        v.offScreenEvents > 0
          ? `Pandangan keluar layar ${v.offScreenEvents} kali (${v.offScreenPercent}% durasi), terbanyak di menit ke-${(peak?.minute ?? 0) + 1}.`
          : 'Pandangan tetap di layar sepanjang tes.'
      } Gerak kepala ${v.headMovementPerMin} lebar wajah/menit.`,
      severity: sev(mean([norm(v.offScreenPercent, R.offScreenPercent), motor ?? 0])),
    });
  } else {
    findings.push({
      title: 'Data kamera',
      detail: `Wajah tidak terdeteksi di ${v.faceMissingPercent}% waktu tes, jadi data kamera tidak dipakai.`,
      severity: 'perhatian',
    });
  }

  // ---------- catatan kehati-hatian ----------
  const caveats: string[] = [];
  if (asrsPositive && onset === 0)
    caveats.push('Kamu menyebut gejala baru muncul belakangan. DSM-5 mensyaratkan gejala sudah ada sebelum usia 12 tahun, jadi penyebab lain perlu dipertimbangkan.');
  if (asrsPositive && impactAreas.length < 2)
    caveats.push('DSM-5 mensyaratkan gejala berdampak di minimal 2 bidang kehidupan. Kamu memilih kurang dari 2.');
  if (phq2 !== null && phq2 >= 3)
    caveats.push(`Skor PHQ-2 kamu ${phq2}/6 (≥3). Suasana hati yang menurun bisa mirip gejala ADHD dan juga perlu dibicarakan dengan profesional.`);
  if (gad2 !== null && gad2 >= 3)
    caveats.push(`Skor GAD-2 kamu ${gad2}/6 (≥3). Kecemasan bisa mengganggu fokus dan perlu dievaluasi juga.`);
  if (sleep >= 2) caveats.push('Kamu melaporkan sering kurang tidur. Ini bisa meniru pola sulit fokus; pertimbangkan ulangi tes setelah tidur cukup.');
  const notableTests = exec.filter((d) => d.level === 'Tinggi').length >= 1 || exec.filter((d) => d.level === 'Sedang').length >= 2;
  if (!asrsPositive && notableTests)
    caveats.push(
      `Jawaban kuesionermu tidak menunjukkan indikasi kuat, tapi hasil tes cukup menonjol di bagian ${exec
        .filter((d) => d.level !== 'Rendah')
        .map((d) => d.label.toLowerCase())
        .join(', ')}. Pertimbangkan tes ulang dalam beberapa minggu, dan diskusikan dengan profesional bila keluhan sehari-hari berlanjut.`
    );
  if (!visionUsable) caveats.push('Data kamera tidak cukup (wajah sering tidak terdeteksi). Ulangi dengan cahaya lebih terang dan wajah di tengah.');
  if (result.paused) caveats.push('Tes sempat dijeda, sehingga ukuran daya tahan fokus kurang akurat.');
  if (!stroop) caveats.push('Tes Stroop dilewati.');
  if (result.mode === 'demo')
    caveats.push(`Ini mode demo (${TEST_CONFIG.demo.trials} stimulus Go/No-Go). Gunakan mode penuh untuk hasil yang lebih stabil.`);

  const headline =
    band === 'Indikasi tinggi'
      ? 'Skrining positif. Sangat disarankan asesmen lanjutan oleh psikolog klinis atau psikiater.'
      : band === 'Indikasi sedang'
      ? asrsPositive
        ? 'Skrining positif. Disarankan asesmen lanjutan oleh profesional.'
        : 'Skrining negatif, tapi mendekati batas. Pantau dan diskusikan bila keluhan berlanjut.'
      : 'Skrining negatif. Pola yang kamu laporkan tidak menunjukkan indikasi kuat.';

  const topDomain = [...exec].sort((a, b) => b.score - a.score)[0];
  const narrative = `Berdasarkan ASRS v1.1 Screener, skormu ${asrsTotal}/24 (${stratum.toLowerCase()}). Dari tes objektif, area yang paling menonjol adalah ${topDomain.label.toLowerCase()} (${topDomain.level.toLowerCase()}). ${decayDetail} ${
    caveats[0] ?? ''
  } Hasil ini skrining awal, bukan diagnosis.`.replace(/\s+/g, ' ');

  const stage2 = runStage2({ asrsTotal, phq2, gad2, onsetBefore12: onset >= 2, metrics: m });

  // ---------- profil fokus (6 hewan; ilustrasi, bukan diagnosis) ----------
  const asrsInatt = answers.filter((a) => a.instrument === 'asrs' && a.domain === 'inatensi').reduce((x, a) => x + a.value, 0); // 0..16
  const asrsHi = answers.filter((a) => a.instrument === 'asrs' && a.domain === 'hiperaktif').reduce((x, a) => x + a.value, 0); // 0..8
  const situational = (phq2 ?? 0) >= 3 || (gad2 ?? 0) >= 3 || sleep >= 2;
  const inP = 0.7 * (asrsInatt / 16) + 0.3 * sustained;
  const hiP = 0.7 * (asrsHi / 8) + 0.3 * mean([impulse, motor ?? impulse]);
  let profileKey: ProfileKey;
  if (!asrsPositive) profileKey = asrsTotal < 10 && !notableTests && !situational ? 'stabil' : 'gelisah';
  else if (inP >= 0.55 && hiP >= 0.55) profileKey = asrsTotal >= 18 ? 'topan' : 'badai';
  else profileKey = inP >= hiP ? 'pengembara' : 'kilat';

  const base: Omit<Report, 'clinicalSummary'> = {
    createdAt: new Date().toISOString(),
    band,
    headline,
    asrs: { total: asrsTotal, stratum, positive: asrsPositive, complete: asrsComplete, inattention: asrsInatt, hyperactivity: asrsHi },
    profileKey,
    sessionId: Math.random().toString(36).slice(2, 8).toUpperCase(),
    mode: result.mode,
    method: result.method,
    phq2,
    gad2,
    dsmContext: { onsetBefore12: onset >= 2, impactAreas },
    executive: exec,
    stage2,
    findings,
    caveats,
    narrative,
    metrics: m,
    vision: v,
    stroop: stroop ?? EMPTY_STROOP,
    time,
    answers,
  };
  return { ...base, clinicalSummary: buildClinicalSummary(base, result, stroop) };
}

function buildClinicalSummary(r: Omit<Report, 'clinicalSummary'>, result: TestResult, stroop: StroopResult | null): string {
  const L = [
    'RINGKASAN SKRINING KILAS (pre-screening, bukan diagnosis)',
    `Tanggal: ${new Date(r.createdAt).toLocaleString('id-ID')}`,
    '',
    'INSTRUMEN TERVALIDASI',
    `- ASRS v1.1 Screener (6Q), skoring Harvard 2024: ${r.asrs.total}/24 → ${r.asrs.stratum}${r.asrs.complete ? '' : ' (TIDAK LENGKAP)'}`,
    `- PHQ-2: ${r.phq2 ?? '-'}/6 | GAD-2: ${r.gad2 ?? '-'}/6 (≥3 perlu evaluasi lanjutan)`,
    `- Konteks DSM-5 (laporan diri): onset <12 th: ${r.dsmContext.onsetBefore12 ? 'ya' : 'tidak/ragu'}; bidang terdampak: ${r.dsmContext.impactAreas.join(', ') || '-'}`,
    '',
    `TES OBJEKTIF (patokan sementara, belum divalidasi) — mode ${result.mode}, respons via ${result.method}`,
    `- Go/No-Go: ${r.metrics.goCount + r.metrics.nogoCount} stimulus; mean RT ${r.metrics.meanRtMs} ms, SD ${r.metrics.sdRtMs}, CV ${r.metrics.rtCv}; omission ${(r.metrics.omissionRate * 100).toFixed(1)}%; commission ${(r.metrics.commissionRate * 100).toFixed(1)}%; antisipatif ${r.metrics.anticipatoryCount}; perlambatan paruh kedua ${r.metrics.slowingPercent}%`,
    stroop
      ? `- Stroop (versi ${stroop.variant}): interferensi ${stroop.interferenceMs} ms; akurasi total ${stroop.accuracyPercent}%, inkongruen ${stroop.incongruentAccuracyPercent}%`
      : '- Stroop: dilewati',
    `- Estimasi waktu: rata-rata selisih ${r.time.meanAbsErrorPercent}% (${r.time.bias}); ${r.time.rounds.map((x) => `${x.targetSec}s→${x.actualSec}s`).join(', ')}`,
    ...([
      ['Go/No-Go', r.vision],
      ['Stroop', r.stroop.vision],
      ['Estimasi waktu', r.time.vision],
    ] as const)
      .filter(([, x]) => x)
      .map(
        ([name, x]) =>
          `- Kamera saat ${name} (MediaPipe, di perangkat): keluar layar ${x!.offScreenEvents}x (${x!.offScreenPercent}%); gerak kepala ${x!.headMovementPerMin}/menit; wajah tak terdeteksi ${x!.faceMissingPercent}%`
      ),
    '',
    'PROFIL FUNGSI EKSEKUTIF',
    ...r.executive.map((d) => `- ${d.label}: ${d.level} (${d.basis})`),
    '',
    `TAHAP 2 (model faktor, data klinis HYPERAKTIV n=${r.stage2.meta.samples}, CV AUC ${r.stage2.meta.cvRocAuc})`,
    ...(r.stage2.ran
      ? [
          `- Kecocokan pola dengan kelompok pasien ADHD di data klinik: ${r.stage2.matchLevel}`,
          ...r.stage2.contributions.map((c) => `- ${c.label}: ${c.impact > 0 ? '+' : ''}${c.impact}`),
          ...r.stage2.routing.map((x) => `- Arah rujukan: ${x}`),
        ]
      : [`- Tidak dijalankan: ${r.stage2.reason}`]),
    '',
    'JAWABAN',
  ];
  for (const a of r.answers) {
    const q = QUESTIONS.find((x) => x.id === a.questionId);
    L.push(
      `- [${a.instrument.toUpperCase()}] ${q?.text || a.questionId}: ${a.labels.join(', ') || '-'} (${a.value})${
        a.freeText ? ` | kata-kata pengguna: "${a.freeText}"` : ''
      }`
    );
  }
  if (r.caveats.length) {
    L.push('', 'CATATAN');
    r.caveats.forEach((c) => L.push(`- ${c}`));
  }
  return L.join('\n');
}
