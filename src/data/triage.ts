import type { Question } from '../types/sorot';
import { ASRS_ITEMS, GAD2_ITEMS, PHQ2_ITEMS } from './officialItems';

// Pertanyaan konteks (BUKAN instrumen tervalidasi) untuk memeriksa kriteria DSM-5:
// gejala sudah ada sebelum usia 12 tahun dan berdampak di ≥2 bidang kehidupan,
// plus faktor tidur sebagai pembanding.
const CONTEXT_ONSET: Question = {
  id: 'ctx_onset',
  instrument: 'konteks',
  domain: 'riwayat',
  official: false,
  text: 'Hal-hal yang kamu jawab tadi, apakah sudah kamu alami sejak sebelum usia 12 tahun (masa SD)? Kalau ragu, boleh tanya orang tua.',
  options: [
    { label: 'Ya, jelas sejak kecil', value: 3 },
    { label: 'Sepertinya ya', value: 2 },
    { label: 'Tidak yakin', value: 1 },
    { label: 'Tidak, baru belakangan', value: 0 },
  ],
  allowFreeText: true,
};

const CONTEXT_IMPACT: Question = {
  id: 'ctx_impact',
  instrument: 'konteks',
  domain: 'dampak',
  official: false,
  text: 'Di bagian hidup mana saja hal ini terasa mengganggu? Boleh pilih lebih dari satu.',
  options: [
    { label: 'Kuliah / kerja', value: 1 },
    { label: 'Rumah / keluarga', value: 1 },
    { label: 'Pertemanan / hubungan', value: 1 },
    { label: 'Keuangan / urusan administrasi', value: 1 },
  ],
  multi: true,
  allowFreeText: false,
};

const CONTEXT_SLEEP: Question = {
  id: 'ctx_sleep',
  instrument: 'konteks',
  domain: 'tidur',
  official: false,
  text: 'Dalam 2 minggu terakhir, bagaimana tidurmu?',
  options: [
    { label: 'Cukup', value: 0 },
    { label: 'Kadang kurang', value: 1 },
    { label: 'Sering kurang dari 6 jam', value: 2 },
    { label: 'Sangat kurang', value: 3 },
  ],
  allowFreeText: true,
};

export const QUESTIONS: Question[] = [
  ...ASRS_ITEMS,
  CONTEXT_ONSET,
  CONTEXT_IMPACT,
  ...PHQ2_ITEMS,
  ...GAD2_ITEMS,
  CONTEXT_SLEEP,
];

// Fallback tanpa LLM untuk pertanyaan konteks: tebak opsi dari kata kunci.
export function guessOption(questionId: string, text: string): number | null {
  const t = text.toLowerCase();
  if (questionId === 'ctx_onset') {
    if (/(baru|belakangan|sejak kuliah|sejak kerja|tidak|nggak|gak)/.test(t)) return 0;
    if (/(ragu|nggak yakin|tidak yakin|lupa|kurang tahu)/.test(t)) return 1;
    if (/(dari kecil|sejak kecil|sejak sd|dari sd|waktu sd|dari dulu)/.test(t)) return 3;
    if (/(kayaknya|sepertinya|mungkin)/.test(t)) return 2;
  }
  if (questionId === 'ctx_sleep') {
    if (/(cukup|nyenyak|aman|baik)/.test(t)) return 0;
    if (/(sangat kurang|parah|begadang terus|hampir nggak tidur|insomnia)/.test(t)) return 3;
    if (/(sering|kurang dari 6|5 jam|4 jam|begadang)/.test(t)) return 2;
    if (/(kadang|lumayan)/.test(t)) return 1;
  }
  return null;
}

// Deteksi sederhana kalimat terkait menyakiti diri. Bila cocok, wawancara dijeda
// dan user diarahkan ke bantuan. Bukan pengganti penilaian profesional.
export function mentionsSelfHarm(text: string): boolean {
  return /(bunuh diri|mengakhiri hidup|ingin mati|pengen mati|pingin mati|nyakitin diri|menyakiti diri|self[- ]?harm|lukai diri)/i.test(text);
}
