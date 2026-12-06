/**
 * ITEM KUESIONER RESMI
 * ====================
 * Supaya skrining valid, teks item dan pilihan jawaban HARUS sama persis dengan versi resmi
 * yang sudah divalidasi. Jangan parafrase, jangan diringkas, jangan diubah urutannya.
 *
 * Teks item sengaja dikosongkan di repo ini. Salin dari sumber resmi di bawah ke field `text`
 * (dan sesuaikan `options` dengan label versi terjemahan yang dipakai).
 * Selama masih kosong, aplikasi menampilkan penanda "[Teks resmi belum diisi]".
 *
 * 1) ASRS v1.1 Screener (6 pertanyaan)
 *    - Lisensi: gratis untuk penggunaan klinis/non-klinis termasuk komersial, WAJIB atribusi,
 *      dan tidak boleh dimodifikasi selain dibuat versi elektronik.
 *    - Sumber resmi: https://license.tov.med.nyu.edu/product/asrs6Qscreener
 *    - Versi Indonesia: belum ada di daftar terjemahan resmi NYU. Versi Indonesia yang sudah
 *      diuji validitas: "Validity and Reliability of the Indonesian Version of Adult ADHD
 *      Self-Report Scale (ASRS-v1.1 ID)" (Authorea, doi:10.22541/au.175041555.51345850).
 *      Hubungi penulisnya / NYU untuk teks & izin pakai.
 *    - Bagian B (12 item lanjutan, total 18Q) butuh lisensi terpisah dari NYU, jadi belum dipakai.
 *    - Skoring (pembaruan Harvard, Feb 2024): jumlah 0–24; ≥14 = skrining positif.
 *      Strata: 0–9 negatif rendah, 10–13 negatif tinggi, 14–17 positif rendah, 18–24 positif tinggi.
 *
 * 2) PHQ-2 & GAD-2 (penyaring depresi & kecemasan, pembanding/diferensial)
 *    - Dikembangkan Drs. Spitzer, Williams, Kroenke dkk. dengan hibah edukasi dari Pfizer Inc.
 *      Tidak perlu izin untuk menyalin, menerjemahkan, menampilkan, atau mendistribusikan.
 *    - Terjemahan Indonesia resmi: https://www.phqscreeners.com (pilih Indonesian).
 *    - Skoring: masing-masing 0–6; ≥3 = perlu evaluasi lanjutan.
 */
import type { Question } from '../types/sorot';
import { ASRS_TEAM_TRANSLATION } from './asrsTeamTranslation';
import { PHQ_GAD_TEAM_TEXT } from './phqGadTeamText';

export const ASRS_ATTRIBUTION =
  'ASRS v1.1 Screener (6 pertanyaan) adalah bagian dari Adult ADHD Self-Report Scale v1.1 Symptom Checklist (18 pertanyaan) © New York University dan President and Fellows of Harvard College. Dikembangkan oleh Dr. Lenard Adler (NYU), Dr. Ronald Kessler dan Dr. Thomas Spencer (Harvard).';

export const PHQ_ATTRIBUTION =
  'PHQ-2 dan GAD-2 dikembangkan oleh Drs. Robert L. Spitzer, Janet B.W. Williams, Kurt Kroenke, dkk., dengan hibah edukasi dari Pfizer Inc.';

// Instruksi resmi di awal kuesioner (salin dari versi resmi)
export const ASRS_INSTRUCTION = '';
export const PHQ_GAD_INSTRUCTION = '';

// Label opsi: SESUAIKAN dengan versi terjemahan tervalidasi yang dipakai.
const ASRS_OPTIONS = [
  { label: 'Tidak pernah', value: 0 },
  { label: 'Jarang', value: 1 },
  { label: 'Kadang-kadang', value: 2 },
  { label: 'Sering', value: 3 },
  { label: 'Sangat sering', value: 4 },
];

const PHQ_OPTIONS = [
  { label: 'Tidak sama sekali', value: 0 },
  { label: 'Beberapa hari', value: 1 },
  { label: 'Lebih dari separuh waktu', value: 2 },
  { label: 'Hampir setiap hari', value: 3 },
];

const official = (
  id: string,
  instrument: Question['instrument'],
  domain: Question['domain'],
  options: Question['options']
): Question => ({ id, instrument, domain, text: '', official: true, options, allowFreeText: false });

// Urutan & pembagian domain mengikuti screener resmi: item 1–4 atensi/fungsi eksekutif,
// item 5–6 gelisah/hiperaktivitas motorik.
export const ASRS_ITEMS: Question[] = [
  official('asrs_1', 'asrs', 'inatensi', ASRS_OPTIONS),
  official('asrs_2', 'asrs', 'inatensi', ASRS_OPTIONS),
  official('asrs_3', 'asrs', 'inatensi', ASRS_OPTIONS),
  official('asrs_4', 'asrs', 'inatensi', ASRS_OPTIONS),
  official('asrs_5', 'asrs', 'hiperaktif', ASRS_OPTIONS),
  official('asrs_6', 'asrs', 'hiperaktif', ASRS_OPTIONS),
];

export const PHQ2_ITEMS: Question[] = [
  official('phq_1', 'phq2', 'depresi', PHQ_OPTIONS),
  official('phq_2', 'phq2', 'depresi', PHQ_OPTIONS),
];

export const GAD2_ITEMS: Question[] = [
  official('gad_1', 'gad2', 'cemas', PHQ_OPTIONS),
  official('gad_2', 'gad2', 'cemas', PHQ_OPTIONS),
];

// ------------------------------------------------------------------
// ↓↓↓ TEMPEL TEKS RESMI DI SINI (urut sesuai nomor item) ↓↓↓
// ------------------------------------------------------------------
const OFFICIAL_TEXT: Record<string, string> = {
  asrs_1: '',
  asrs_2: '',
  asrs_3: '',
  asrs_4: '',
  asrs_5: '',
  asrs_6: '',
  phq_1: '',
  phq_2: '',
  gad_1: '',
  gad_2: '',
};

// Kalau teks resmi belum ditempel, pakai teks tim (sementara) supaya prototipe bisa jalan.
const provisional: string[] = [];
for (const q of [...ASRS_ITEMS, ...PHQ2_ITEMS, ...GAD2_ITEMS]) {
  const official = OFFICIAL_TEXT[q.id]?.trim() ?? '';
  const fallback = ASRS_TEAM_TRANSLATION[q.id] ?? PHQ_GAD_TEAM_TEXT[q.id] ?? '';
  q.text = official || fallback;
  if (!official && fallback) provisional.push(q.id);
}

// Item yang masih memakai terjemahan tim, bukan teks resmi tervalidasi
export const provisionalText = () => provisional;

export const missingOfficialText = () =>
  [...ASRS_ITEMS, ...PHQ2_ITEMS, ...GAD2_ITEMS].filter((q) => !q.text.trim()).map((q) => q.id);
