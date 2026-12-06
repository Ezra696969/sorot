import type { AsrsItem } from '../types/sorot';

export const ASRS_LIKERT_OPTIONS = [
  { value: 0, label: 'Tidak Pernah' },
  { value: 1, label: 'Jarang' },
  { value: 2, label: 'Kadang-kadang' },
  { value: 3, label: 'Sering' },
  { value: 4, label: 'Sangat Sering' },
] as const;

/**
 * 18 item resmi WHO Adult ADHD Self-Report Scale (ASRS v1.1).
 * Bagian A (Q1–Q6) menggunakan ambang batas klinis WHO (Q1–Q3 >= 2, Q4–Q6 >= 3).
 * Bagian B (Q7–Q18) melengkapi pemetaan domain Inattention dan Hyperactivity/Impulsivity.
 */
export const WHO_ASRS_ITEMS: AsrsItem[] = [
  // Bagian A (6 Pertanyaan Inti)
  {
    id: 'q1',
    number: 1,
    part: 'A',
    domain: 'inattention',
    positiveThreshold: 2,
    text: 'Seberapa sering Anda kesulitan menyelesaikan detail akhir suatu proyek/tugas setelah bagian yang menantang sudah selesai?',
  },
  {
    id: 'q2',
    number: 2,
    part: 'A',
    domain: 'inattention',
    positiveThreshold: 2,
    text: 'Seberapa sering Anda kesulitan menata atau mengorganisasi hal-hal saat mengerjakan tugas yang menuntut kerapian dan urutan?',
  },
  {
    id: 'q3',
    number: 3,
    part: 'A',
    domain: 'inattention',
    positiveThreshold: 2,
    text: 'Seberapa sering Anda lupa akan janji temu atau kewajiban penting?',
  },
  {
    id: 'q4',
    number: 4,
    part: 'A',
    domain: 'inattention',
    positiveThreshold: 3,
    text: 'Ketika menghadapi tugas yang membutuhkan banyak berpikir, seberapa sering Anda menghindar atau menunda memulainya?',
  },
  {
    id: 'q5',
    number: 5,
    part: 'A',
    domain: 'hyperactivity',
    positiveThreshold: 3,
    text: 'Seberapa sering Anda menggerak-gerakkan tangan/kaki atau merasa gelisah saat harus duduk dalam waktu lama?',
  },
  {
    id: 'q6',
    number: 6,
    part: 'A',
    domain: 'hyperactivity',
    positiveThreshold: 3,
    text: 'Seberapa sering Anda merasa terlalu aktif dan terdorong untuk terus melakukan sesuatu, seolah-olah digerakkan oleh mesin?',
  },

  // Bagian B (12 Pertanyaan Lanjutan)
  {
    id: 'q7',
    number: 7,
    part: 'B',
    domain: 'inattention',
    positiveThreshold: 3,
    text: 'Seberapa sering Anda melakukan kesalahan ceroboh saat mengerjakan proyek yang membosankan atau sulit?',
  },
  {
    id: 'q8',
    number: 8,
    part: 'B',
    domain: 'inattention',
    positiveThreshold: 3,
    text: 'Seberapa sering Anda kesulitan mempertahankan fokus saat melakukan pekerjaan yang monoton atau berulang?',
  },
  {
    id: 'q9',
    number: 9,
    part: 'B',
    domain: 'inattention',
    positiveThreshold: 2,
    text: 'Seberapa sering Anda kesulitan berkonsentrasi pada apa yang dikatakan orang lain kepada Anda, meskipun mereka berbicara langsung kepada Anda?',
  },
  {
    id: 'q10',
    number: 10,
    part: 'B',
    domain: 'inattention',
    positiveThreshold: 3,
    text: 'Seberapa sering Anda salah menaruh atau kesulitan menemukan barang di rumah atau tempat kerja/kuliah?',
  },
  {
    id: 'q11',
    number: 11,
    part: 'B',
    domain: 'inattention',
    positiveThreshold: 3,
    text: 'Seberapa sering perhatian Anda mudah teralihkan oleh aktivitas atau suara di sekitar Anda?',
  },
  {
    id: 'q12',
    number: 12,
    part: 'B',
    domain: 'hyperactivity',
    positiveThreshold: 2,
    text: 'Seberapa sering Anda meninggalkan tempat duduk dalam rapat atau situasi lain yang menuntut Anda tetap duduk?',
  },
  {
    id: 'q13',
    number: 13,
    part: 'B',
    domain: 'hyperactivity',
    positiveThreshold: 3,
    text: 'Seberapa sering Anda merasa gelisah atau resah secara batin?',
  },
  {
    id: 'q14',
    number: 14,
    part: 'B',
    domain: 'hyperactivity',
    positiveThreshold: 3,
    text: 'Seberapa sering Anda kesulitan untuk benar-benar rileks dan bersantai saat memiliki waktu luang?',
  },
  {
    id: 'q15',
    number: 15,
    part: 'B',
    domain: 'hyperactivity',
    positiveThreshold: 3,
    text: 'Seberapa sering Anda mendapati diri berbicara terlalu banyak saat berada dalam situasi sosial?',
  },
  {
    id: 'q16',
    number: 16,
    part: 'B',
    domain: 'hyperactivity',
    positiveThreshold: 2,
    text: 'Saat sedang mengobrol, seberapa sering Anda menyelesaikan kalimat lawan bicara sebelum mereka selesai mengucapkannya?',
  },
  {
    id: 'q17',
    number: 17,
    part: 'B',
    domain: 'hyperactivity',
    positiveThreshold: 3,
    text: 'Seberapa sering Anda kesulitan menunggu giliran dalam situasi yang mengharuskan antre atau bergantian?',
  },
  {
    id: 'q18',
    number: 18,
    part: 'B',
    domain: 'hyperactivity',
    positiveThreshold: 2,
    text: 'Seberapa sering Anda menyela atau mengganggu orang lain saat mereka sedang sibuk?',
  },
];
