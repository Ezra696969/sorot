// ---------- Alur aplikasi ----------
export type Step = 'landing' | 'consent' | 'calibration' | 'cpt' | 'stroop' | 'time' | 'triage' | 'report';

export type ResponseMethod = 'spasi' | 'klik' | 'sentuh';
export type TestMode = 'demo' | 'penuh';

// ---------- Kamera / MediaPipe ----------
export interface FaceFrame {
  t: number; // ms sejak tracking dimulai
  faceDetected: boolean;
  yaw: number; // posisi hidung relatif tengah pipi, dinormalisasi lebar wajah
  pitch: number; // posisi hidung antara mata dan dagu (0..1)
  gazeH: number; // arah lirikan horizontal dari blendshape
  gazeV: number; // arah lirikan vertikal dari blendshape (+ = ke atas)
  noseX: number;
  noseY: number;
  faceWidth: number;
  blink: boolean;
}

export interface GazeBaseline {
  yaw: number;
  pitch: number;
  gazeH: number;
  gazeV: number;
  samples: number;
}

export interface LiveFaceState {
  faceDetected: boolean;
  offScreen: boolean;
  brightnessOk: boolean;
  centered: boolean;
}

export interface VisionMinute {
  minute: number;
  frames: number;
  offFrames: number;
  offEvents: number;
  headPath: number; // total gerak kepala (satuan: lebar wajah)
}

export interface VisionSummary {
  framesAnalyzed: number;
  faceMissingPercent: number;
  offScreenPercent: number;
  offScreenEvents: number;
  headMovementPerMin: number;
  blinkCount: number;
  perMinute: VisionMinute[];
}

// ---------- Sub-tes 1: Go/No-Go ----------
export type StimulusType = 'go' | 'nogo';

export interface Trial {
  index: number;
  stimulus: StimulusType;
  onsetMs: number; // ms sejak tes dimulai
  responded: boolean;
  rtMs: number | null;
  anticipatory: boolean; // respons < 150 ms (menebak, bukan bereaksi)
}

export interface TestResult {
  mode: TestMode;
  method: ResponseMethod;
  durationMs: number;
  trials: Trial[];
  strayResponses: number; // respons di luar jendela stimulus mana pun
  paused: boolean;
  vision: VisionSummary;
}

export interface TestMetrics {
  goCount: number;
  nogoCount: number;
  meanRtMs: number;
  sdRtMs: number;
  rtCv: number; // SD/mean, lebih tahan terhadap beda latensi perangkat
  omissionRate: number;
  commissionRate: number;
  anticipatoryCount: number;
  slowingPercent: number; // RT paruh kedua vs paruh pertama
  perMinute: {
    minute: number;
    meanRt: number;
    cv: number;
    omissions: number;
    commissions: number;
    offEvents: number;
  }[];
}

// ---------- Sub-tes 2: Stroop ----------
export interface StroopTrial {
  congruent: boolean;
  correct: boolean;
  rtMs: number;
}

export type StroopVariant = 'warna' | 'angka'; // 'angka' = versi ramah buta warna

export interface StroopResult {
  variant: StroopVariant;
  vision?: VisionSummary; // kamera selama tes Stroop
  trials: StroopTrial[];
  congruentMeanRtMs: number;
  incongruentMeanRtMs: number;
  interferenceMs: number; // RT inkongruen − kongruen (jawaban benar saja)
  accuracyPercent: number;
  incongruentAccuracyPercent: number;
}

// ---------- Sub-tes 3: Estimasi waktu ----------
export interface TimeRound {
  targetSec: number;
  actualSec: number;
}

export interface TimeResult {
  vision?: VisionSummary; // kamera selama tes waktu (gerak kepala saat menunggu)
  rounds: TimeRound[];
  meanAbsErrorPercent: number;
  bias: 'akurat' | 'terlalu cepat' | 'terlalu lama';
}

// ---------- Kuesioner & wawancara ----------
export type Instrument = 'asrs' | 'phq2' | 'gad2' | 'konteks';
export type Domain = 'inatensi' | 'hiperaktif' | 'riwayat' | 'dampak' | 'depresi' | 'cemas' | 'tidur';

export interface Question {
  id: string;
  instrument: Instrument;
  domain: Domain;
  text: string;
  official: boolean; // item resmi: teks & opsi tidak boleh diubah, tanpa jawaban bebas
  options: { label: string; value: number }[];
  multi?: boolean;
  allowFreeText: boolean;
}

export interface TriageAnswer {
  questionId: string;
  instrument: Instrument;
  domain: Domain;
  value: number; // untuk multi: jumlah area yang dipilih
  labels: string[];
  freeText?: string;
}

// ---------- Laporan ----------
export type Level = 'Rendah' | 'Sedang' | 'Tinggi';
export type AsrsStratum = 'Negatif rendah' | 'Negatif tinggi' | 'Positif rendah' | 'Positif tinggi';
export type Band = 'Indikasi rendah' | 'Indikasi sedang' | 'Indikasi tinggi';

export interface Finding {
  title: string;
  detail: string;
  severity: 'wajar' | 'perhatian' | 'tinggi';
}

export interface ExecutiveDomain {
  key: string;
  label: string;
  score: number; // 0..1 terhadap patokan sementara
  level: Level;
  basis: string;
}

export interface Stage2Result {
  ran: boolean;
  reason: string | null;
  matchLevel: Level | null; // kecocokan pola dengan kelompok pasien ADHD di data klinik
  contributions: { key: string; label: string; impact: number }[];
  routing: string[];
  meta: { samples: number; cvRocAuc: number; asrsOnlyRocAuc: number; source: string; population: string };
}

export interface Report {
  createdAt: string;
  band: Band;
  headline: string;
  asrs: { total: number; stratum: AsrsStratum; positive: boolean; complete: boolean; inattention: number; hyperactivity: number };
  profileKey: 'stabil' | 'gelisah' | 'pengembara' | 'kilat' | 'badai' | 'topan';
  sessionId: string;
  mode: TestMode;
  method: ResponseMethod;
  phq2: number | null;
  gad2: number | null;
  dsmContext: { onsetBefore12: boolean; impactAreas: string[] };
  executive: ExecutiveDomain[];
  stage2: Stage2Result;
  findings: Finding[];
  caveats: string[];
  narrative: string;
  clinicalSummary: string;
  metrics: TestMetrics;
  vision: VisionSummary;
  stroop: StroopResult;
  time: TimeResult;
  answers: TriageAnswer[];
}

export interface HistoryEntry {
  createdAt: string;
  band: Band;
  asrsTotal?: number;
}
