import type {
  ClinicalScaleResponses,
  CognitiveTrial,
  DominantProfile,
  ExplainableReport,
  StroopMetrics,
  TelemetryMetrics,
  TimeEstimationMetrics,
  VisionMetrics,
} from '../types/sorot';
import { predictAdhdRisk } from './mlClassifier';

export function computeTelemetryMetrics(
  trials: CognitiveTrial[],
  mouseJitterEvents: number,
  visionMetrics: VisionMetrics | null,
  stroop: StroopMetrics,
  timeEstimation: TimeEstimationMetrics
): TelemetryMetrics {
  const goTrials = trials.filter((t) => t.stimulus === 'go');
  const nogoTrials = trials.filter((t) => t.stimulus === 'nogo');

  const validRts = trials
    .filter((t) => t.stimulus === 'go' && t.responded && t.reactionTimeMs !== null)
    .map((t) => t.reactionTimeMs as number);

  const meanRt =
    validRts.length > 0
      ? validRts.reduce((acc, v) => acc + v, 0) / validRts.length
      : 0;

  const variance =
    validRts.length > 1
      ? validRts.reduce((acc, v) => acc + Math.pow(v - meanRt, 2), 0) /
        (validRts.length - 1)
      : 0;
  const rtv = Math.sqrt(variance);

  const omissionErrors = goTrials.filter((t) => !t.responded).length;
  const commissionErrors = nogoTrials.filter((t) => t.responded).length;

  const omissionRate = goTrials.length > 0 ? omissionErrors / goTrials.length : 0;
  const commissionRate = nogoTrials.length > 0 ? commissionErrors / nogoTrials.length : 0;

  const mid = Math.floor(trials.length / 2);
  const firstHalfRts = trials
    .slice(0, mid)
    .filter((t) => t.stimulus === 'go' && t.responded && t.reactionTimeMs !== null)
    .map((t) => t.reactionTimeMs as number);
  const secondHalfRts = trials
    .slice(mid)
    .filter((t) => t.stimulus === 'go' && t.responded && t.reactionTimeMs !== null)
    .map((t) => t.reactionTimeMs as number);

  const firstHalfMean =
    firstHalfRts.length > 0
      ? firstHalfRts.reduce((a, b) => a + b, 0) / firstHalfRts.length
      : meanRt;
  const secondHalfMean =
    secondHalfRts.length > 0
      ? secondHalfRts.reduce((a, b) => a + b, 0) / secondHalfRts.length
      : meanRt;

  const focusDecayPercent =
    firstHalfMean > 0 ? ((secondHalfMean - firstHalfMean) / firstHalfMean) * 100 : 0;

  return {
    totalTrials: trials.length,
    meanReactionTimeMs: Math.round(meanRt),
    reactionTimeVariabilityMs: Math.round(rtv),
    omissionErrors,
    commissionErrors,
    omissionRate,
    commissionRate,
    firstHalfMeanRtMs: Math.round(firstHalfMean),
    secondHalfMeanRtMs: Math.round(secondHalfMean),
    focusDecayPercent: Math.round(focusDecayPercent),
    mouseJitterEvents,
    trials,
    visionMetrics,
    stroop,
    timeEstimation,
  };
}

function computeConsistencyCheck(asrs: Record<string, number>): {
  consistencyStatus: ExplainableReport['consistencyStatus'];
  consistencyDetail: string;
} {
  const pairs: [string, string][] = [
    ['q1', 'q7'],
    ['q2', 'q10'],
    ['q5', 'q13'],
    ['q16', 'q18'],
  ];

  let largeDiscrepancies = 0;
  for (const [a, b] of pairs) {
    const diff = Math.abs((asrs[a] ?? 0) - (asrs[b] ?? 0));
    if (diff >= 3) largeDiscrepancies += 1;
  }

  const values = Object.values(asrs);
  const allIdenticalExtreme =
    values.length >= 18 &&
    values.every((v) => v === values[0]) &&
    (values[0] === 0 || values[0] === 4);

  if (allIdenticalExtreme) {
    return {
      consistencyStatus: 'Perlu Verifikasi (Jawaban Kurang Konsisten)',
      consistencyDetail:
        'Semua 18 jawaban WHO ASRS identik di nilai ekstrem. Pertimbangkan mengulang jika terburu-buru.',
    };
  }

  if (largeDiscrepancies >= 2) {
    return {
      consistencyStatus: 'Perlu Verifikasi (Jawaban Kurang Konsisten)',
      consistencyDetail: `Terdeteksi ${largeDiscrepancies} pasangan item serupa pada WHO ASRS dengan selisih skor tinggi (ala CAARS Inconsistency Index).`,
    };
  }

  return {
    consistencyStatus: 'Konsisten',
    consistencyDetail:
      'Pola jawaban pada item-item berpasangan di WHO ASRS v1.1 konsisten dan reliabel.',
  };
}

function getRecommendationsByProfile(
  profile: DominantProfile
): ExplainableReport['recommendations'] {
  switch (profile) {
    case 'Cenderung Impulsif':
      return [
        {
          title: 'Aturan Jeda 5 Detik (Pause-Before-Send)',
          description:
            'Latih kebiasaan menahan respons 5 detik sebelum mengirim pesan penting atau menjawab rapat untuk memberi waktu kontrol inhibisi bekerja.',
          tag: 'Kontrol Impuls',
        },
        {
          title: 'Pisahkan Ide di "Parking Lot" Catatan',
          description:
            'Saat ide mendadak muncul di tengah rapat atau tugas, tulis cepat di catatan terpisah agar tidak memicu task-switching impulsif.',
          tag: 'Regulasi Tugas',
        },
        {
          title: 'Batching Notifikasi & Pesan',
          description:
            'Matikan pop-up notifikasi real-time dan cek pesan hanya pada jam tertentu agar refleks impulsif tidak terus terpancing.',
          tag: 'Lingkungan Digital',
        },
      ];
    case 'Kombinasi (Inattentive & Impulsif)':
      return [
        {
          title: 'Micro-Sprint 15 Menit + Body Doubling',
          description:
            'Gabungkan blok kerja pendek 15 menit dengan kehadiran rekan kerja (atau video call sunyi) untuk menjaga fokus sekaligus menahan distraksi.',
          tag: 'Fokus & Akuntabilitas',
        },
        {
          title: 'Aturan Satu Tab & Visual Timer',
          description:
            'Tutup tab yang tidak berkaitan dengan tugas aktif dan letakkan timer fisik di meja untuk melawan time blindness dan impuls berpindah tugas.',
          tag: 'Fungsi Eksekutif',
        },
        {
          title: 'Checklist Mikro 3 Langkah',
          description:
            'Pecah tugas besar menjadi maksimal 3 langkah kecil yang langsung bisa dicentang agar dopamin tetap terjaga tanpa kewalahan.',
          tag: 'Struktur Kerja',
        },
      ];
    case 'Kelelahan Situasional / Burnout':
      return [
        {
          title: 'Audit Utang Tidur & Pemulihan 7 Hari',
          description:
            'Prioritaskan jam tidur konsisten 7–8 jam selama seminggu ke depan sebelum menyimpulkan gangguan atensi kronis.',
          tag: 'Pemulihan Fisik',
        },
        {
          title: 'Kurangi Beban Kognitif (Cognitive Offloading)',
          description:
            'Pindahkan semua jadwal dan pengingat ke kalender eksternal agar otak yang lelah tidak terbebani memori kerja.',
          tag: 'Manajemen Energi',
        },
        {
          title: 'Evaluasi Ulang Setelah Kondisi Pulih',
          description:
            'Lakukan skrining ulang di Sorot ketika kualitas tidur dan stres kerja sudah stabil untuk melihat baseline fokus Anda yang sebenarnya.',
          tag: 'Observasi Lanjutan',
        },
      ];
    case 'Cenderung Inattentive (Mudah Terdistraksi)':
      return [
        {
          title: 'Teknik Micro-Sprint (15–20 Menit)',
          description:
            'Bagi tugas menjadi blok pendek 15 menit dengan jeda 3 menit untuk menjaga energi atensi sebelum terjadi attention lapse.',
          tag: 'Manajemen Fokus',
        },
        {
          title: 'Terapkan Body Doubling',
          description:
            'Bekerja atau belajar bersama teman (langsung atau virtual) membantu dewasa muda tipe inattentive tetap bertahan di tugas monoton.',
          tag: 'Lingkungan Kerja',
        },
        {
          title: 'Eksternalisasi Memori (Visual Cue)',
          description:
            'Gunakan timer fisik, sticky notes di monitor, atau pengingat bertahap untuk mengatasi time blindness dan kebiasaan lupa janji.',
          tag: 'Fungsi Eksekutif',
        },
      ];
    default:
      return [
        {
          title: 'Pertahankan Ritme Deep Work 45–60 Menit',
          description:
            'Konsistensi atensi Anda tergolong stabil. Manfaatkan blok waktu terstruktur untuk pekerjaan analitis mendalam.',
          tag: 'Optimasi Fokus',
        },
        {
          title: 'Jaga Higienitas Tidur & Jeda Layar',
          description:
            'Terapkan aturan 20-20-20 untuk mata dan jaga jadwal tidur agar performa fungsi eksekutif tetap optimal.',
          tag: 'Keseimbangan',
        },
        {
          title: 'Catat Faktor Lingkungan Saat Lelah',
          description:
            'Jika sewaktu-waktu fokus menurun, periksa faktor pencahayaan, hidrasi, dan beban multitasking.',
          tag: 'Preventif',
        },
      ];
  }
}

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

export function generateExplainableReport(
  metrics: TelemetryMetrics,
  clinical: ClinicalScaleResponses
): ExplainableReport {
  const ml = predictAdhdRisk(metrics, clinical);
  const { consistencyStatus, consistencyDetail } = computeConsistencyCheck(clinical.asrs);

  const dsmCriteriaMet =
    clinical.dsmOnsetUnder12 === 'yes' && clinical.dsmImpairmentAreas >= 2;

  const highSleepBurnout = clinical.sleepBurnout >= 2;
  const highAnxiety = clinical.anxiety >= 3; // Official GAD-2 cutoff >= 3/6
  const highMood = clinical.mood >= 3; // Official PHQ-2 cutoff >= 3/6

  const differentialFlags: string[] = [];
  if (highSleepBurnout) differentialFlags.push('kurang tidur / burnout');
  if (highAnxiety) differentialFlags.push(`kecemasan (GAD-2: ${clinical.anxiety}/6)`);
  if (highMood) differentialFlags.push(`penurunan mood (PHQ-2: ${clinical.mood}/6)`);
  const differentialFlag =
    differentialFlags.length > 0 ? differentialFlags.join(', ') : null;

  const scorePercent = ml.probabilityPercent;
  const band: ExplainableReport['band'] =
    scorePercent >= 75
      ? 'Tinggi (Disarankan Konsultasi)'
      : scorePercent >= 45
      ? 'Sedang (Perlu Observasi)'
      : 'Rendah';

  const highInatt = ml.asrsInattentionScore >= 18 || metrics.omissionRate >= 0.18;
  const highHyper = ml.asrsHyperactivityScore >= 18 || metrics.commissionRate >= 0.18;

  let profile: DominantProfile = 'Fokus Stabil';
  if (highSleepBurnout && !dsmCriteriaMet && scorePercent < 75) {
    profile = 'Kelelahan Situasional / Burnout';
  } else if (highInatt && highHyper) {
    profile = 'Kombinasi (Inattentive & Impulsif)';
  } else if (highHyper) {
    profile = 'Cenderung Impulsif';
  } else if (highInatt || scorePercent >= 45) {
    profile = 'Cenderung Inattentive (Mudah Terdistraksi)';
  }

  // 5-Domain Executive Function Profile (0..100 strength score; higher = stronger executive function)
  const vm = metrics.visionMetrics;
  const attentionScore = clamp(
    Math.round(100 - metrics.reactionTimeVariabilityMs * 0.32 - metrics.omissionRate * 95),
    15,
    98
  );
  const impulseScore = clamp(Math.round(100 - metrics.commissionRate * 160), 15, 98);
  const interferenceScore = clamp(
    Math.round(100 - Math.max(0, metrics.stroop.interferenceMs) * 0.22 - (100 - metrics.stroop.accuracyPercent) * 1.1),
    15,
    98
  );
  const timeScore = clamp(
    Math.round(100 - metrics.timeEstimation.meanAbsoluteErrorPercent * 1.45),
    15,
    98
  );
  const motorCalmScore = clamp(
    Math.round(
      100 -
        metrics.mouseJitterEvents * 1.5 -
        (vm && vm.enabled ? vm.gazeOffScreenPercent * 0.8 + vm.headFidgetEvents * 2 : 0)
    ),
    15,
    98
  );

  const toDomainStatus = (s: number): 'Kuat' | 'Cukup' | 'Perlu Dukungan' =>
    s >= 75 ? 'Kuat' : s >= 50 ? 'Cukup' : 'Perlu Dukungan';

  const executiveProfile: ExplainableReport['executiveProfile'] = [
    { domain: 'Atensi Berkelanjutan (CPT)', score: attentionScore, status: toDomainStatus(attentionScore) },
    { domain: 'Kontrol Impulsivitas (Inhibisi)', score: impulseScore, status: toDomainStatus(impulseScore) },
    { domain: 'Kontrol Interferensi (Stroop)', score: interferenceScore, status: toDomainStatus(interferenceScore) },
    { domain: 'Persepsi Waktu (Time Sense)', score: timeScore, status: toDomainStatus(timeScore) },
    { domain: 'Ketenangan Motorik & Gaze', score: motorCalmScore, status: toDomainStatus(motorCalmScore) },
  ];

  const xaiFindings: ExplainableReport['xaiFindings'] = [
    {
      title: 'Klasifikasi Model ML Terlatih (Dataset Klinis HYPERAKTIV)',
      detail: `Model Logistic Regression dilatih murni pada ${ml.modelMeta.samples} pasien klinis asli (${ml.modelMeta.adhdCount} ADHD, ${ml.modelMeta.controlCount} Kontrol) dari dataset HYPERAKTIV (Hicks et al., 2021, OSF: 10.17605/OSF.IO/3AGWR) dengan ${ml.modelMeta.validationMethod} (CV Acc ${ml.modelMeta.accuracy}%, ROC-AUC ${ml.modelMeta.rocAuc}), menghasilkan probabilitas risiko ${scorePercent}%.`,
      severity: scorePercent >= 75 ? 'high' : scorePercent >= 45 ? 'moderate' : 'normal',
    },
    {
      title: 'Skor WHO ASRS v1.1 (Bagian A & Subtipe)',
      detail: `Terpenuhi ${ml.asrsPartAPositiveCount} dari 6 indikator inti WHO ASRS Part A (ambang skrining klinis ≥ 4). Inattention: ${ml.asrsInattentionScore}/36, Hyperactivity/Impulsivity: ${ml.asrsHyperactivityScore}/36.`,
      severity:
        ml.asrsPartAPositiveCount >= 4
          ? 'high'
          : ml.asrsPartAPositiveCount >= 2
          ? 'moderate'
          : 'normal',
    },
    {
      title: 'Validasi Kriteria DSM-5 (Onset & Dampak)',
      detail: dsmCriteriaMet
        ? `Gejala dilaporkan sudah muncul sebelum usia 12 tahun dan berdampak di ${clinical.dsmImpairmentAreas} area kehidupan — selaras dengan pola perkembangan jangka panjang DSM-5.`
        : `Onset masa kecil (${
            clinical.dsmOnsetUnder12 === 'yes'
              ? 'Ya'
              : clinical.dsmOnsetUnder12 === 'unsure'
              ? 'Tidak yakin'
              : 'Tidak'
          }) dengan dampak di ${clinical.dsmImpairmentAreas} area hidup.`,
      severity: dsmCriteriaMet ? 'high' : clinical.dsmImpairmentAreas >= 2 ? 'moderate' : 'normal',
    },
    {
      title: 'Observasi Suplemen: Tes Interferensi Kognitif (Stroop Test)',
      detail: `Akurasi ${metrics.stroop.accuracyPercent}% dengan efek interferensi konflik warna sebesar ${metrics.stroop.interferenceMs} ms (rata-rata Incongruent ${metrics.stroop.incongruentMeanRtMs} ms vs Congruent ${metrics.stroop.congruentMeanRtMs} ms). Tidak masuk bobot ML; dilaporkan sebagai pemetaan fungsi eksekutif.`,
      severity:
        metrics.stroop.interferenceMs >= 160 || metrics.stroop.accuracyPercent < 80
          ? 'high'
          : metrics.stroop.interferenceMs >= 100
          ? 'moderate'
          : 'normal',
    },
    {
      title: 'Observasi Suplemen: Persepsi Waktu (Time Blindness Check)',
      detail: `Rata-rata deviasi estimasi waktu sebesar ${metrics.timeEstimation.meanAbsoluteErrorPercent}% (${
        metrics.timeEstimation.biasDirection === 'underestimate'
          ? 'cenderung terlalu cepat menekan berhenti'
          : metrics.timeEstimation.biasDirection === 'overestimate'
          ? 'cenderung terlalu lambat / waktu terasa lebih pendek'
          : 'persepsi waktu akurat'
      }). Tidak masuk bobot ML; dilaporkan sebagai pemetaan fungsi eksekutif.`,
      severity:
        metrics.timeEstimation.meanAbsoluteErrorPercent >= 25
          ? 'high'
          : metrics.timeEstimation.meanAbsoluteErrorPercent >= 15
          ? 'moderate'
          : 'normal',
    },
    {
      title: 'Variabilitas Reaksi, Impulsivitas & Kursor',
      detail: `RTV ±${metrics.reactionTimeVariabilityMs} ms (Mean ${metrics.meanReactionTimeMs} ms), Commission Error ${metrics.commissionErrors}x, Mouse Jitter ${metrics.mouseJitterEvents}x, Focus Decay ${metrics.focusDecayPercent}%.`,
      severity:
        metrics.reactionTimeVariabilityMs > 140 || metrics.commissionRate >= 0.25
          ? 'high'
          : metrics.reactionTimeVariabilityMs > 100 || metrics.mouseJitterEvents >= 12
          ? 'moderate'
          : 'normal',
    },
  ];

  if (differentialFlag) {
    xaiFindings.push({
      title: 'Penyaring Pembanding (Tidur / Stres / Mood)',
      detail: `Terdeteksi faktor penyerta (${differentialFlag}). Model ML menurunkan bobot risiko ADHD apabila faktor ini muncul tanpa riwayat onset masa kecil.`,
      severity: 'moderate',
    });
  }

  if (vm && vm.enabled) {
    xaiFindings.push({
      title: 'MediaPipe Computer Vision (Blink-Safe & Calibrated)',
      detail: `Dari ${vm.framesAnalyzed} frame (dengan debounce 400ms & abaikan kedipan): Gaze Off-Screen ${vm.gazeOffScreenEvents}x (${vm.gazeOffScreenPercent}%), Head Fidget ${vm.headFidgetEvents}x, Blink ${vm.blinkCount}x.`,
      severity:
        vm.gazeOffScreenPercent >= 25 || vm.headFidgetEvents >= 10
          ? 'high'
          : vm.gazeOffScreenPercent >= 10 || vm.headFidgetEvents >= 5
          ? 'moderate'
          : 'normal',
    });
  }

  const recommendations = getRecommendationsByProfile(profile);

  const visionSummaryLine =
    vm && vm.enabled
      ? `MediaPipe AI: Gaze Off-Screen ${vm.gazeOffScreenEvents}x (${vm.gazeOffScreenPercent}%) | Head Fidget ${vm.headFidgetEvents}x | Blink ${vm.blinkCount}x`
      : null;

  const clinicalSummaryText = [
    `RINGKASAN PEMETAAN FUNGSI EKSEKUTIF & SKRINING ADHD — SOROT`,
    `Probabilitas Risiko ML (HYPERAKTIV Clinical Model, CV Acc ${ml.modelMeta.accuracy}%, ROC-AUC ${ml.modelMeta.rocAuc}): ${scorePercent}% — ${band}`,
    `Sitasi Dataset ML: Hicks et al. (2021), HYPERAKTIV Adult ADHD Dataset, OSF https://doi.org/10.17605/OSF.IO/3AGWR`,
    `Profil Dominan: ${profile} | Konsistensi Jawaban: ${consistencyStatus}`,
    `WHO ASRS v1.1: Part A ${ml.asrsPartAPositiveCount}/6 positif | Inattention ${ml.asrsInattentionScore}/36 | Hyperactivity ${ml.asrsHyperactivityScore}/36`,
    `DSM-5 & Pembanding: Onset <12th (${clinical.dsmOnsetUnder12}), Area Terdampak ${clinical.dsmImpairmentAreas}${
      differentialFlag ? ` | Pembanding: ${differentialFlag}` : ''
    }`,
    `CPT Go/No-Go (${metrics.totalTrials} stim): Mean ${metrics.meanReactionTimeMs}ms, RTV ±${metrics.reactionTimeVariabilityMs}ms, Omission ${metrics.omissionErrors}x, Commission ${metrics.commissionErrors}x`,
    `Observasi Eksekutif Suplemen: Stroop (Akurasi ${metrics.stroop.accuracyPercent}%, Interferensi ${metrics.stroop.interferenceMs}ms) | Time Error ${metrics.timeEstimation.meanAbsoluteErrorPercent}% | Mouse Jitter ${metrics.mouseJitterEvents}x`,
    ...(visionSummaryLine ? [visionSummaryLine] : []),
    `Catatan: Skrining awal berbasis dataset klinis HYPERAKTIV, WHO ASRS v1.1, DSM-5, dan observasi eksekutif — bukan diagnosis medis.`,
  ].join('\n');

  return {
    band,
    scorePercent,
    profile,
    asrsPartAPositiveCount: ml.asrsPartAPositiveCount,
    asrsInattentionScore: ml.asrsInattentionScore,
    asrsHyperactivityScore: ml.asrsHyperactivityScore,
    dsmCriteriaMet,
    differentialFlag,
    consistencyStatus,
    consistencyDetail,
    mlModelMeta: ml.modelMeta,
    featureContributions: ml.featureContributions,
    executiveProfile,
    xaiFindings,
    recommendations,
    clinicalSummaryText,
  };
}
