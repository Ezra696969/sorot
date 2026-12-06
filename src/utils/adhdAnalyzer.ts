import type {
  CognitiveTrial,
  ExplainableReport,
  TelemetryMetrics,
  TriageAnswer,
  TriageQuestion,
  VisionMetrics,
} from '../types/sorot';

export function computeTelemetryMetrics(
  trials: CognitiveTrial[],
  mouseJitterEvents: number,
  visionMetrics: VisionMetrics | null = null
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
  };
}

export function buildAdaptiveQuestions(metrics: TelemetryMetrics): TriageQuestion[] {
  const questions: TriageQuestion[] = [
    {
      id: 'q_history',
      category: 'history',
      question:
        'Seberapa sering Anda merasa sulit mempertahankan fokus pada tugas rutin (kuliah/kerja) sejak usia remaja?',
      contextHint: 'Membantu membedakan pola jangka panjang vs stres baru-baru ini.',
      options: [
        { label: 'Jarang atau hampir tidak pernah', value: 0, tag: 'neutral' },
        { label: 'Kadang-kadang saat tugas sangat membosankan', value: 1, tag: 'neutral' },
        { label: 'Sering, meski saya sudah mencoba fokus', value: 2, tag: 'adhd_trait' },
        { label: 'Hampir selalu sejak dulu', value: 3, tag: 'adhd_trait' },
      ],
    },
    {
      id: 'q_sleep_burnout',
      category: 'sleep_burnout',
      question:
        'Dalam 1–2 minggu terakhir, apakah Anda mengalami kurang tidur berat atau kelelahan kerja (burnout)?',
      contextHint:
        metrics.visionMetrics?.enabled && metrics.visionMetrics.gazeOffScreenEvents >= 2
          ? `MediaPipe AI mendeteksi ${metrics.visionMetrics.gazeOffScreenEvents}x pandangan keluar layar selama tes.`
          : metrics.focusDecayPercent > 12
          ? `AI mendeteksi perlambatan fokus ${metrics.focusDecayPercent}% di paruh akhir tes.`
          : 'Digunakan untuk menyaring faktor kelelahan situasional.',
      options: [
        { label: 'Tidak, tidur dan energi saya cukup baik', value: 0, tag: 'neutral' },
        { label: 'Sedikit lelah, tapi masih normal', value: 1, tag: 'situational' },
        { label: 'Ya, cukup berat dan mengganggu konsentrasi', value: 2, tag: 'situational' },
        { label: 'Sangat berat (kurang tidur kronis / burnout)', value: 3, tag: 'situational' },
      ],
    },
  ];

  if (metrics.commissionRate >= 0.15 || metrics.meanReactionTimeMs < 360) {
    questions.push({
      id: 'q_impulsivity',
      category: 'impulsivity',
      question:
        'Saat berdiskusi atau membaca pesan, apakah Anda sering langsung merespons sebelum selesai membaca/mendengar?',
      contextHint: `AI mendeteksi ${metrics.commissionErrors} respons impulsif pada stimulus pengecoh.`,
      options: [
        { label: 'Hampir tidak pernah', value: 0, tag: 'neutral' },
        { label: 'Sesekali jika topik sangat menarik', value: 1, tag: 'neutral' },
        { label: 'Sering, kadang baru sadar setelah mengirim/bicara', value: 2, tag: 'adhd_trait' },
        { label: 'Sangat sering terjadi setiap hari', value: 3, tag: 'adhd_trait' },
      ],
    });
  } else {
    questions.push({
      id: 'q_inattention',
      category: 'attention',
      question:
        'Apakah Anda sering mengalami "time blindness" (lupa waktu, menunda tugas hingga mepet deadline, atau sering kehilangan barang kecil)?',
      contextHint: 'Mengukur fungsi eksekutif dan regulasi atensi sehari-hari.',
      options: [
        { label: 'Jarang sekali', value: 0, tag: 'neutral' },
        { label: 'Kadang-kadang saat jadwal padat', value: 1, tag: 'neutral' },
        { label: 'Sering, meski sudah pakai pengingat', value: 2, tag: 'adhd_trait' },
        { label: 'Hampir setiap hari dan berdampak ke pekerjaan/kuliah', value: 3, tag: 'adhd_trait' },
      ],
    });
  }

  return questions;
}

export function generateExplainableReport(
  metrics: TelemetryMetrics,
  answers: TriageAnswer[]
): ExplainableReport {
  // 1. Telemetry score (0..60)
  const rtvScore = Math.min(25, Math.round((metrics.reactionTimeVariabilityMs / 180) * 25));
  const omissionScore = Math.min(20, Math.round(metrics.omissionRate * 50));
  const commissionScore = Math.min(15, Math.round(metrics.commissionRate * 40));
  const telemetryScore = rtvScore + omissionScore + commissionScore;

  // 1b. Vision score (0..18) from MediaPipe FaceLandmarker when enabled
  const vm = metrics.visionMetrics;
  const visionScore =
    vm && vm.enabled
      ? Math.min(10, Math.round((vm.gazeOffScreenPercent / 40) * 10)) +
        Math.min(8, Math.round((vm.headFidgetEvents / 12) * 8))
      : 0;

  // 2. Triage score (0..40)
  const adhdTraitSum = answers
    .filter((a) => a.tag === 'adhd_trait')
    .reduce((acc, a) => acc + a.value, 0);
  const situationalSum = answers
    .filter((a) => a.category === 'sleep_burnout')
    .reduce((acc, a) => acc + a.value, 0);

  const rawTriageScore = Math.min(40, adhdTraitSum * 7);
  // Reduce false-positive weight if heavy situational burnout/sleep deprivation is present
  const situationalPenalty = situationalSum >= 2 ? 10 : 0;

  const totalScore = Math.max(
    8,
    Math.min(96, telemetryScore + visionScore + rawTriageScore - situationalPenalty)
  );

  const band =
    totalScore >= 62
      ? 'Tinggi (Disarankan Konsultasi)'
      : totalScore >= 35
      ? 'Sedang (Perlu Observasi)'
      : 'Rendah';

  let profile: ExplainableReport['profile'] = 'Fokus Stabil';
  if (situationalSum >= 2 && totalScore < 55) {
    profile = 'Kelelahan Situasional / Burnout';
  } else if (metrics.omissionRate >= 0.18 && metrics.commissionRate >= 0.18) {
    profile = 'Kombinasi (Inattentive & Impulsif)';
  } else if (metrics.commissionRate >= 0.18) {
    profile = 'Cenderung Impulsif';
  } else if (totalScore >= 35) {
    profile = 'Cenderung Inattentive (Mudah Terdistraksi)';
  }

  const xaiFindings: ExplainableReport['xaiFindings'] = [
    {
      title: 'Variabilitas Waktu Reaksi (RTV)',
      detail:
        metrics.reactionTimeVariabilityMs > 120
          ? `Fluktuasi respons cukup tinggi (±${metrics.reactionTimeVariabilityMs} ms). Pola ini sering muncul saat atensi naik-turun di tengah tugas monoton.`
          : `Konsistensi waktu reaksi tergolong stabil (±${metrics.reactionTimeVariabilityMs} ms) dengan rata-rata ${metrics.meanReactionTimeMs} ms.`,
      severity:
        metrics.reactionTimeVariabilityMs > 140
          ? 'high'
          : metrics.reactionTimeVariabilityMs > 100
          ? 'moderate'
          : 'normal',
    },
    {
      title: 'Kontrol Impulsivitas (Commission Error)',
      detail:
        metrics.commissionErrors > 0
          ? `Terdapat ${metrics.commissionErrors} kali klik pada stimulus pengecoh (${Math.round(
              metrics.commissionRate * 100
            )}%), menandakan kecenderungan merespons sebelum verifikasi visual selesai.`
          : 'Tidak ada kesalahan impulsif pada stimulus pengecoh; kontrol inhibisi bekerja baik.',
      severity:
        metrics.commissionRate >= 0.25
          ? 'high'
          : metrics.commissionRate >= 0.1
          ? 'moderate'
          : 'normal',
    },
    {
      title: 'Daya Tahan Fokus (Focus Decay)',
      detail:
        metrics.focusDecayPercent > 10
          ? `Kecepatan respons melambat ${metrics.focusDecayPercent}% pada paruh kedua tes, mengindikasikan kelelahan atensi atau kejenuhan cepat.`
          : `Daya tahan fokus terjaga dengan baik dari awal hingga akhir sesi.`,
      severity: metrics.focusDecayPercent > 18 ? 'moderate' : 'normal',
    },
  ];

  if (vm && vm.enabled) {
    xaiFindings.push(
      {
        title: 'Pelacakan Pandangan (MediaPipe Eye/Head Gaze)',
        detail:
          vm.gazeOffScreenEvents > 0
            ? `AI mendeteksi ${vm.gazeOffScreenEvents}x pergeseran pandangan keluar area tugas (${vm.gazeOffScreenPercent}% durasi tes dari ${vm.framesAnalyzed} frame).`
            : `Pandangan mata dan orientasi kepala tetap terarah stabil ke layar selama tes (${vm.framesAnalyzed} frame dianalisis).`,
        severity:
          vm.gazeOffScreenPercent >= 25
            ? 'high'
            : vm.gazeOffScreenPercent >= 10 || vm.gazeOffScreenEvents >= 2
            ? 'moderate'
            : 'normal',
      },
      {
        title: 'Kegelisahan Gerak Kepala (MediaPipe Micro-Fidgeting)',
        detail:
          vm.headFidgetEvents >= 5
            ? `Terdeteksi ${vm.headFidgetEvents}x gerakan mikro kepala berulang dan ${vm.blinkCount}x kedipan, mengindikasikan kegelisahan motorik ringan saat mempertahankan fokus diam.`
            : `Postur kepala relatif tenang (${vm.headFidgetEvents}x gerakan mikro, ${vm.blinkCount}x kedipan) selama sesi berlangsung.`,
        severity:
          vm.headFidgetEvents >= 10
            ? 'high'
            : vm.headFidgetEvents >= 5
            ? 'moderate'
            : 'normal',
      }
    );
  }

  const recommendations: ExplainableReport['recommendations'] = [
    {
      title: 'Gunakan Teknik Micro-Sprint (15–20 Menit)',
      description:
        'Alih-alih memaksakan fokus 1 jam penuh, bagi tugas menjadi blok 15 menit dengan jeda 3 menit untuk menjaga dopamin dan mencegah attention lapse.',
      tag: 'Manajemen Fokus',
    },
    {
      title: 'Terapkan Body Doubling',
      description:
        'Bekerja atau belajar di sebelah teman (atau via video call sunyi) terbukti membantu dewasa muda dengan kecenderungan inattentive tetap berada di jalur.',
      tag: 'Lingkungan Kerja',
    },
    {
      title: 'Eksternalisasi Memori (Visual Cue)',
      description:
        'Jangan mengandalkan ingatan kepala. Gunakan timer fisik atau checklist terlihat di meja untuk mengatasi time blindness.',
      tag: 'Fungsi Eksekutif',
    },
  ];

  const visionSummaryLine =
    vm && vm.enabled
      ? `Metrik Kamera (MediaPipe AI): Gaze Off-Screen ${vm.gazeOffScreenEvents}x (${vm.gazeOffScreenPercent}%) | Head Fidget ${vm.headFidgetEvents}x | Blink ${vm.blinkCount}x`
      : null;

  const clinicalSummaryText = [
    `RINGKASAN SKRINING SOROT (Dewasa Muda)`,
    `Tingkat Indikasi: ${band} (${totalScore}/100)`,
    `Profil Dominan: ${profile}`,
    `Metrik Kognitif: Mean RT ${metrics.meanReactionTimeMs} ms | RTV ±${metrics.reactionTimeVariabilityMs} ms | Omission ${metrics.omissionErrors} | Commission ${metrics.commissionErrors} | Focus Decay ${metrics.focusDecayPercent}%`,
    ...(visionSummaryLine ? [visionSummaryLine] : []),
    `Catatan: Hasil ini merupakan skrining awal berbasis telemetri perilaku${
      vm && vm.enabled ? ', MediaPipe Computer Vision,' : ''
    } & triase adaptif, bukan diagnosis medis.`,
  ].join('\n');

  return {
    band,
    scorePercent: totalScore,
    profile,
    xaiFindings,
    recommendations,
    clinicalSummaryText,
  };
}
