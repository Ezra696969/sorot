import type { ExplainableReport, TelemetryMetrics } from '../types/sorot';

export async function generateLocalLlmSynthesis(
  metrics: TelemetryMetrics,
  report: ExplainableReport,
  modelName = 'llama3.2:3b'
): Promise<string> {
  const vm = metrics.visionMetrics;

  const prompt = [
    'Anda adalah asisten analitik skrining kesehatan mental yang objektif dan non-diagnostik.',
    'Tugas: Buat ringkasan naratif singkat dalam Bahasa Indonesia berdasarkan DATA TERUKUR di bawah ini saja. Jangan mengarang angka baru dan jangan memberikan diagnosis medis.',
    '',
    'DATA TERUKUR:',
    `- Tingkat Indikasi: ${report.band} (${report.scorePercent}/100)`,
    `- Profil Dominan: ${report.profile}`,
    `- WHO ASRS v1.1 Part A Positif: ${report.asrsPartAPositiveCount}/6`,
    `- Skor Inattention: ${report.asrsInattentionScore}/36 | Skor Hyperactivity: ${report.asrsHyperactivityScore}/36`,
    `- Kriteria DSM-5 (onset <12 tahun & >=2 area terdampak): ${report.dsmCriteriaMet ? 'Terpenuhi' : 'Belum sepenuhnya terpenuhi'}`,
    `- Faktor Pembanding (Tidur/Kecemasan/Mood): ${report.differentialFlag ?? 'Tidak menonjol'}`,
    `- Tes Kognitif (${metrics.totalTrials} stimulus): Mean RT ${metrics.meanReactionTimeMs} ms, RTV ±${metrics.reactionTimeVariabilityMs} ms, Commission ${metrics.commissionErrors}x, Omission ${metrics.omissionErrors}x, Mouse Jitter ${metrics.mouseJitterEvents}x, Focus Decay ${metrics.focusDecayPercent}%`,
    vm && vm.enabled
      ? `- MediaPipe AI Kamera: Gaze Off-Screen ${vm.gazeOffScreenEvents}x (${vm.gazeOffScreenPercent}%), Head Fidget ${vm.headFidgetEvents}x, Blink ${vm.blinkCount}x`
      : '- MediaPipe AI Kamera: Tidak diaktifkan',
    '',
    'Format output wajib:',
    '1. Berikan tepat 3 poin insight singkat (maksimal 1-2 kalimat per poin) yang menghubungkan skor kuesioner dan perilaku tes.',
    '2. Berikan 1 langkah aksi praktis untuk minggu ini.',
    '3. Akhiri dengan 1 kalimat pengingat bahwa hasil ini bukan diagnosis medis.',
  ].join('\n');

  const controller = new AbortController();
  const timeoutId = window.setTimeout(() => controller.abort(), 20000);

  try {
    const response = await fetch('http://localhost:11434/api/generate', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model: modelName.trim() || 'llama3.2:3b',
        prompt,
        stream: false,
      }),
      signal: controller.signal,
    });

    if (!response.ok) {
      throw new Error(`Ollama mengembalikan status HTTP ${response.status}. Pastikan model "${modelName}" sudah diunduh.`);
    }

    const data = (await response.json()) as { response?: string };
    if (!data.response) {
      throw new Error('Respons dari model lokal Ollama kosong.');
    }

    return data.response.trim();
  } catch (err) {
    if (err instanceof DOMException && err.name === 'AbortError') {
      throw new Error('Permintaan ke Ollama melebihi batas waktu (20 detik).');
    }
    if (err instanceof TypeError) {
      throw new Error(
        'Tidak dapat terhubung ke Ollama di http://localhost:11434 (atau terblokir CORS). Jalankan dengan OLLAMA_ORIGINS=*.'
      );
    }
    throw err;
  } finally {
    window.clearTimeout(timeoutId);
  }
}
