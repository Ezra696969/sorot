// Semua angka di sini adalah PATOKAN SEMENTARA untuk prototipe.
// Belum dinormakan pada populasi Indonesia; harus dikalibrasi ulang dengan data pilot.

export const TEST_CONFIG = {
  demo: { trials: 100, label: 'Demo · ±2,5 menit' },
  penuh: { trials: 400, label: 'Penuh · ±10 menit' },
  practiceTrials: 8,
  nogoRatio: 0.25, // persis 25% No-Go, urutan diacak
  maxNogoInRow: 2,
  stimulusMs: 500, // lama stimulus tampil
  responseWindowMs: 1000, // respons dihitung untuk trial ini sampai 1 detik setelah muncul
  isiMinMs: 900, // jeda antar stimulus diacak supaya tidak bisa ditebak
  isiMaxMs: 1300,
  anticipatoryMs: 150, // respons lebih cepat dari ini = menebak
};

export const VISION_CONFIG = {
  wasmUrl: 'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@1.3.0/wasm', // dikunci sama dengan versi di package.json
  modelUrl:
    'https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task',
  sampleEveryMs: 100, // ±10 frame per detik
  calibrationMs: 8000,
  // deviasi dari patokan kalibrasi yang dianggap "keluar layar"
  yawThreshold: 0.12,
  gazeHThreshold: 0.35,
  pitchUpThreshold: 0.1,
  // lirikan ke bawah (keyboard) baru dihitung bila bertahan lama
  downwardThreshold: 0.12,
  downwardMinFrames: 15, // 1,5 detik
  offScreenMinFrames: 3, // 0,3 detik, menyaring kedipan/gangguan sesaat
  headNoiseFloor: 0.01, // gerak < 1% lebar wajah per frame dianggap noise
};

export const STROOP_CONFIG = {
  demo: 24,
  penuh: 48,
  congruentRatio: 0.5, // separuh kongruen, separuh inkongruen (jumlah pasti, urutan diacak)
  practiceTrials: 4,
};

// Penyaring tahap 2: model analisis faktor hanya dijalankan bila skor ASRS ≥ gate.
// 14 = batas skrining positif resmi (Harvard 2024). Alternatif 10 (ikut strata "negatif tinggi")
// lebih sedikit kasus terlewat, tapi lebih banyak orang tanpa keluhan berat ikut masuk model.
export const STAGE2_CONFIG = {
  gate: 14,
};

export const TIME_CONFIG = {
  demo: [5, 8],
  penuh: [5, 8, 12],
};

// Rentang normalisasi indikator: nilai <= low → 0, >= high → 1
export const INDICATOR_RANGES = {
  omissionRate: [0.02, 0.15],
  rtCv: [0.15, 0.35],
  slowingPercent: [0, 20],
  offScreenPercent: [2, 20],
  commissionRate: [0.1, 0.4],
  headMovementPerMin: [0.3, 2.0],
  stroopInterferenceMs: [80, 250],
  stroopIncongruentErrorRate: [0.05, 0.25],
  timeErrorPercent: [10, 35],
} as const;
