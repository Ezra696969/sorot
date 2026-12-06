// 6 "profil fokus" bergambar hewan untuk hasil akhir.
// Profil adalah ILUSTRASI pola, bukan diagnosis. Tingkat indikasi resmi tetap dari ASRS v1.1 Screener.
// Urutan 1→6 kira-kira dari pola paling stabil sampai sinyal paling kuat.

export type ProfileKey = 'stabil' | 'gelisah' | 'pengembara' | 'kilat' | 'badai' | 'topan';

export interface FocusProfile {
  key: ProfileKey;
  order: number;
  name: string;
  animal: string;
  image: string;
  tagline: string;
  description: string;
  strengths: string[];
  tips: string[];
  rule: string; // ringkasan aturan penentuan (untuk transparansi)
}

export const PROFILES: Record<ProfileKey, FocusProfile> = {
  stabil: {
    key: 'stabil',
    order: 1,
    name: 'Rubah Stabil',
    animal: 'Rubah',
    image: '/mascot/profil/stabil_rubah.webp',
    tagline: 'Fokusmu cenderung terjaga.',
    description: 'Jawaban kuesioner dan hasil tesmu tidak menunjukkan sinyal kuat. Kamu cenderung bisa mempertahankan perhatian dan menahan respons spontan.',
    strengths: ['Perhatian cukup konsisten', 'Mampu menahan respons spontan'],
    tips: ['Pertahankan kebiasaan tidur dan jeda yang sudah baik', 'Tes ulang bila keluhan sehari-hari mulai muncul'],
    rule: 'ASRS < 10, tanpa hasil tes menonjol dan tanpa faktor situasional berat',
  },
  gelisah: {
    key: 'gelisah',
    order: 2,
    name: 'Tupai Waspada',
    animal: 'Tupai',
    image: '/mascot/profil/gelisah_tupai.webp',
    tagline: 'Ada beberapa sinyal yang layak dipantau.',
    description: 'Skrining belum positif, tapi ada tanda yang muncul: skor mendekati batas, hasil tes yang menonjol, atau beban tidur dan stres yang bisa ikut mengganggu fokus.',
    strengths: ['Masih banyak area yang terjaga', 'Sinyal tertangkap lebih awal'],
    tips: ['Perbaiki tidur dan kelola stres dulu, lalu tes ulang 4 minggu lagi', 'Diskusikan dengan profesional bila keluhan berlanjut'],
    rule: 'ASRS < 14, tetapi skor 10–13, ada hasil tes menonjol, atau faktor tidur/cemas/suasana hati',
  },
  pengembara: {
    key: 'pengembara',
    order: 3,
    name: 'Tarsius Pengembara',
    animal: 'Tarsius',
    image: '/mascot/profil/pengembara_tarsius.webp',
    tagline: 'Pikiranmu sering mengembara.',
    description: 'Sinyal paling menonjol ada di sisi atensi: perhatian mudah melayang, sulit bertahan pada tugas monoton, dan hal kecil mudah terlewat.',
    strengths: ['Imajinasi dan rasa ingin tahu tinggi', 'Sering menemukan ide di luar kebiasaan'],
    tips: ['Minta asesmen ADHD tipe inatentif ke psikolog klinis', 'Pakai blok kerja pendek dan pengingat visual'],
    rule: 'ASRS ≥ 14, sisi atensi lebih dominan',
  },
  kilat: {
    key: 'kilat',
    order: 4,
    name: 'Cenderawasih Kilat',
    animal: 'Cenderawasih',
    image: '/mascot/profil/kilat_cenderawasih.webp',
    tagline: 'Serba cepat, kadang mendahului rem.',
    description: 'Sinyal paling menonjol ada di sisi hiperaktif-impulsif: gelisah saat harus diam, cepat merespons sebelum selesai, dan sulit benar-benar santai.',
    strengths: ['Energi dan spontanitas tinggi', 'Cepat bertindak saat dibutuhkan'],
    tips: ['Minta asesmen ADHD dewasa ke psikolog klinis atau psikiater', 'Biasakan jeda singkat sebelum merespons'],
    rule: 'ASRS ≥ 14, sisi hiperaktif-impulsif lebih dominan',
  },
  badai: {
    key: 'badai',
    order: 5,
    name: 'Monyet Badai',
    animal: 'Monyet',
    image: '/mascot/profil/badai_monyet.webp',
    tagline: 'Banyak hal terjadi sekaligus di kepalamu.',
    description: 'Sinyal muncul di dua sisi sekaligus, atensi dan hiperaktif-impulsif, dengan skor skrining positif tingkat rendah.',
    strengths: ['Mampu memikirkan banyak hal sekaligus', 'Responsif terhadap hal baru'],
    tips: ['Minta asesmen ADHD dewasa, bawa ringkasan Kilas', 'Kurangi distraksi lingkungan saat bekerja'],
    rule: 'ASRS 14–17, atensi dan hiperaktif-impulsif sama-sama menonjol',
  },
  topan: {
    key: 'topan',
    order: 6,
    name: 'Harimau Topan',
    animal: 'Harimau',
    image: '/mascot/profil/topan_harimau.webp',
    tagline: 'Sinyalnya kuat di banyak sisi.',
    description: 'Skor skrining positif tingkat tinggi dengan sinyal kuat di sisi atensi dan hiperaktif-impulsif. Ini alasan kuat untuk segera mendapat asesmen profesional.',
    strengths: ['Kamu sudah mengambil langkah pertama dengan mengecek', 'Banyak strategi dan terapi yang efektif tersedia'],
    tips: ['Segera jadwalkan asesmen dengan psikiater atau psikolog klinis', 'Bawa ringkasan Kilas dan bukti riwayat masa kecil'],
    rule: 'ASRS ≥ 18, atensi dan hiperaktif-impulsif sama-sama menonjol',
  },
};

export const PROFILE_ORDER: ProfileKey[] = ['stabil', 'gelisah', 'pengembara', 'kilat', 'badai', 'topan'];
