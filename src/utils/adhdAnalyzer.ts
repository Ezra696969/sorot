import { WHO_ASRS_ITEMS } from '../data/clinicalScales';
import type {
  ClinicalScaleResponses,
  CognitiveTrial,
  DominantProfile,
  ExplainableReport,
  TelemetryMetrics,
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

export function generateExplainableReport(
  metrics: TelemetryMetrics,
  clinical: ClinicalScaleResponses
): ExplainableReport {
  // 1. Cognitive Telemetry Score (0..42)
  const rtvScore = Math.min(18, Math.round((metrics.reactionTimeVariabilityMs / 180) * 18));
  const omissionScore = Math.min(10, Math.round(metrics.omissionRate * 40));
  const commissionScore = Math.min(8, Math.round(metrics.commissionRate * 32));
  const mouseJitterScore = Math.min(6, Math.round((metrics.mouseJitterEvents / 30) * 6));
  const telemetryScore = rtvScore + omissionScore + commissionScore + mouseJitterScore;

  // 2. Vision Score (0..18) from MediaPipe FaceLandmarker when enabled
  const vm = metrics.visionMetrics;
  const visionScore =
    vm && vm.enabled
      ? Math.min(10, Math.round((vm.gazeOffScreenPercent / 40) * 10)) +
        Math.min(8, Math.round((vm.headFidgetEvents / 12) * 8))
      : 0;

  // 3. Official WHO ASRS v1.1 Scoring
  let asrsPartAPositiveCount = 0;
  let asrsInattentionScore = 0;
  let asrsHyperactivityScore = 0;

  for (const item of WHO_ASRS_ITEMS) {
    const val = clinical.asrs[item.id] ?? 0;
    if (item.part === 'A' && val >= item.positiveThreshold) {
      asrsPartAPositiveCount += 1;
    }
    if (item.domain === 'inattention') {
      asrsInattentionScore += val;
    } else {
      asrsHyperactivityScore += val;
    }
  }

  // ASRS score contribution (0..32)
  const asrsPartAScore = Math.round((asrsPartAPositiveCount / 6) * 20);
  const asrsTotalRaw = asrsInattentionScore + asrsHyperactivityScore; // 0..72
  const asrsTotalScore = Math.round((asrsTotalRaw / 72) * 12);

  // 4. DSM-5 Criteria & Differential Check
  const dsmCriteriaMet =
    clinical.dsmOnsetUnder12 === 'yes' && clinical.dsmImpairmentAreas >= 2;
  const dsmBonus = dsmCriteriaMet ? 8 : clinical.dsmImpairmentAreas >= 2 ? 4 : 0;

  const highSleepBurnout = clinical.sleepBurnout >= 2;
  const highAnxiety = clinical.anxiety >= 2;
  const highMood = clinical.mood >= 2;

  const differentialFlags: string[] = [];
  if (highSleepBurnout) differentialFlags.push('kurang tidur / burnout');
  if (highAnxiety) differentialFlags.push('kecemasan (GAD-2)');
  if (highMood) differentialFlags.push('penurunan mood (PHQ-2)');
  const differentialFlag =
    differentialFlags.length > 0 ? differentialFlags.join(', ') : null;

  // Reduce false-positive inflation if situational factors are high without childhood onset
  const differentialPenalty =
    differentialFlags.length > 0 && !dsmCriteriaMet ? 10 : 0;

  const totalScore = Math.max(
    8,
    Math.min(
      96,
      telemetryScore + visionScore + asrsPartAScore + asrsTotalScore + dsmBonus - differentialPenalty
    )
  );

  const band =
    totalScore >= 62 || (asrsPartAPositiveCount >= 4 && dsmCriteriaMet)
      ? 'Tinggi (Disarankan Konsultasi)'
      : totalScore >= 35 || asrsPartAPositiveCount >= 4
      ? 'Sedang (Perlu Observasi)'
      : 'Rendah';

  // Dominant profile determination combining ASRS domains + behavioral telemetry
  const highInatt = asrsInattentionScore >= 18 || metrics.omissionRate >= 0.18;
  const highHyper = asrsHyperactivityScore >= 18 || metrics.commissionRate >= 0.18;

  let profile: DominantProfile = 'Fokus Stabil';
  if (highSleepBurnout && !dsmCriteriaMet && asrsPartAPositiveCount < 4) {
    profile = 'Kelelahan Situasional / Burnout';
  } else if (highInatt && highHyper) {
    profile = 'Kombinasi (Inattentive & Impulsif)';
  } else if (highHyper) {
    profile = 'Cenderung Impulsif';
  } else if (highInatt || totalScore >= 35 || asrsPartAPositiveCount >= 4) {
    profile = 'Cenderung Inattentive (Mudah Terdistraksi)';
  }

  const xaiFindings: ExplainableReport['xaiFindings'] = [
    {
      title: 'Skor WHO ASRS v1.1 (Bagian A & Subtipe)',
      detail: `Terpenuhi ${asrsPartAPositiveCount} dari 6 indikator inti WHO ASRS Part A (ambang skrining klinis ≥ 4). Skor domain Inattention: ${asrsInattentionScore}/36, Hyperactivity/Impulsivity: ${asrsHyperactivityScore}/36.`,
      severity:
        asrsPartAPositiveCount >= 4
          ? 'high'
          : asrsPartAPositiveCount >= 2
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
          }) dengan dampak di ${clinical.dsmImpairmentAreas} area hidup. Belum sepenuhnya memenuhi pola kronis DSM-5.`,
      severity: dsmCriteriaMet ? 'high' : clinical.dsmImpairmentAreas >= 2 ? 'moderate' : 'normal',
    },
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
      title: 'Stabilitas Kursor (Mouse Jitter)',
      detail:
        metrics.mouseJitterEvents >= 12
          ? `Terdeteksi ${metrics.mouseJitterEvents}x pergerakan kursor mendadak/gelisah selama sesi tes, mencerminkan motor restlessness ringan pada tangan.`
          : `Pergerakan kursor relatif tenang (${metrics.mouseJitterEvents}x gerakan cepat) selama tes.`,
      severity:
        metrics.mouseJitterEvents >= 25
          ? 'high'
          : metrics.mouseJitterEvents >= 12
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

  if (differentialFlag) {
    xaiFindings.push({
      title: 'Penyaring Pembanding (Tidur / Stres / Mood)',
      detail: `Terdeteksi faktor penyerta yang tinggi (${differentialFlag}). Faktor ini dapat memicu gejala mirip ADHD dan perlu dievaluasi bersama profesional.`,
      severity: 'moderate',
    });
  }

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

  const recommendations = getRecommendationsByProfile(profile);

  const visionSummaryLine =
    vm && vm.enabled
      ? `Metrik Kamera (MediaPipe AI): Gaze Off-Screen ${vm.gazeOffScreenEvents}x (${vm.gazeOffScreenPercent}%) | Head Fidget ${vm.headFidgetEvents}x | Blink ${vm.blinkCount}x`
      : null;

  const clinicalSummaryText = [
    `RINGKASAN SKRINING SOROT (Dewasa Muda)`,
    `Tingkat Indikasi: ${band} (${totalScore}/100)`,
    `Profil Dominan: ${profile}`,
    `WHO ASRS v1.1: Part A ${asrsPartAPositiveCount}/6 positif | Inattention ${asrsInattentionScore}/36 | Hyperactivity ${asrsHyperactivityScore}/36`,
    `DSM-5 & Pembanding: Onset <12th (${clinical.dsmOnsetUnder12}), Area Terdampak ${clinical.dsmImpairmentAreas}${
      differentialFlag ? ` | Catatan Pembanding: ${differentialFlag}` : ''
    }`,
    `Metrik Kognitif (${metrics.totalTrials} stimulus): Mean RT ${metrics.meanReactionTimeMs} ms | RTV ±${metrics.reactionTimeVariabilityMs} ms | Omission ${metrics.omissionErrors} | Commission ${metrics.commissionErrors} | Mouse Jitter ${metrics.mouseJitterEvents}x | Focus Decay ${metrics.focusDecayPercent}%`,
    ...(visionSummaryLine ? [visionSummaryLine] : []),
    `Catatan: Hasil ini merupakan skrining awal berbasis WHO ASRS v1.1, DSM-5, telemetri perilaku${
      vm && vm.enabled ? ', dan MediaPipe Computer Vision' : ''
    }, bukan diagnosis medis.`,
  ].join('\n');

  return {
    band,
    scorePercent: totalScore,
    profile,
    asrsPartAPositiveCount,
    asrsInattentionScore,
    asrsHyperactivityScore,
    dsmCriteriaMet,
    differentialFlag,
    xaiFindings,
    recommendations,
    clinicalSummaryText,
  };
}
