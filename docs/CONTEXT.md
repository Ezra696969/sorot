# Kilas — konteks lengkap proyek (branch `adit`)

Dokumen ini merangkum keputusan, alur, dan cara kerja Kilas supaya anggota tim (dan AI asisten
yang dipakai tim) bisa langsung melanjutkan tanpa membaca seluruh riwayat diskusi.

## 1. Apa itu Kilas

- Aplikasi web **deteksi dini** kecenderungan gejala ADHD pada **orang dewasa (18+)**.
- **Bukan alat diagnosis.** Output-nya: tingkat indikasi, faktor yang menonjol, dan rujukan ke
  psikolog klinis / psikiater. Diagnosis tetap lewat asesmen klinis (DSM-5).
- Dibuat untuk Hackvidia, Arkavidia 11.0 ITB. Repo `Ezra696969/sorot`.
- Nama produk diganti dari **Sorot** (maskot Soti) menjadi **Kilas** (maskot **Kilo**) pada 6 Des 2026.
  Nama repo, folder, nama file tipe (`types/sorot.ts`), gambar maskot (`sorot-mascot*.webp`) dan kunci
  localStorage (`sorot.*`) sengaja tidak diganti supaya riwayat dan import tidak rusak.
  - `main` = versi Ezra.
  - `adit` = versi Adit: menggabungkan bagian terbaik versi Ezra (Stroop, estimasi waktu, ASRS,
    PHQ-2/GAD-2, data HYPERAKTIV) dengan rancangan ulang alur, UI, dan skoring.
  - Branch `adit` **tidak di-merge secara git** dengan `main` (strukturnya beda jauh, konflik di
    hampir semua file). Isi dari `main` sampai commit `6734ded` (pemisahan PHQ-2/GAD-2) sudah
    diadopsi secara manual — lihat bagian 9.

## 2. Stack

- React 19 + Vite + TypeScript, `lucide-react` untuk ikon, `oxlint` untuk lint.
- `@mediapipe/tasks-vision` 1.3.0 (FaceLandmarker + blendshapes). WASM dikunci ke jsDelivr
  `@1.3.0`, model dari `storage.googleapis.com`. Semua pemrosesan video **di perangkat**,
  video tidak disimpan/dikirim.
- Opsional: Gemini (`VITE_GEMINI_API_KEY`, model default `gemini-2.5-flash`) — hanya untuk
  memahami jawaban teks bebas & menulis narasi. Skoring **tidak** bergantung pada LLM.
  Jangan commit `.env.local`.

Perintah: `npm install`, `npm run dev`, `npm run build`, `npx oxlint src`.

## 3. Alur pengguna

```
Landing (+ tutorial) → Persetujuan → Kalibrasi kamera (8 dtk)
  → Tes 1 Go/No-Go → Tes 2 Stroop → Tes 3 Estimasi waktu
  → Kuesioner (ASRS 6 + konteks + PHQ-2 + GAD-2 + tidur)
  → Laporan (+ profil maskot, formulir untuk psikolog)
```

- Semua orang mengerjakan **semua tes**, apa pun skornya.
- Kamera aktif dari kalibrasi sampai tes ketiga selesai; data direkam per sub-tes (segment).
- Mode `demo` (100 stimulus Go/No-Go) dan `penuh` (400). Respons: spasi atau tap.

## 4. Tes fungsi eksekutif

| Tes | Isi | Indikator |
|---|---|---|
| Go/No-Go (CPT) | 25% No-Go pasti, maks 2 berturut, ISI 900–1300 ms acak, latihan 8, respons < 150 ms = antisipasi, jeda otomatis saat tab disembunyikan | omission, commission, RT rata-rata, CV RT, perlambatan paruh kedua |
| Stroop | Varian **warna**, atau varian **angka/hitung** (ramah buta warna). 50% kongruen | efek interferensi (ms), akurasi inkongruen |
| Estimasi waktu | Tahan selama N detik tanpa jam (demo 5, 8; penuh 5, 8, 12) | rata-rata selisih %, bias cepat/lambat |
| Kamera | Kalibrasi baseline, keluar layar relatif baseline, toleransi lirikan ke bawah, gerak kepala dinormalkan lebar wajah | % keluar layar, gerak kepala/menit, % wajah tak terdeteksi |

Data kamera tidak dipakai bila wajah tak terdeteksi > 40% frame.
Semua patokan normalisasi ada di `src/config.ts` (`INDICATOR_RANGES`) dan masih **sementara**
(belum dinormakan pada populasi Indonesia).

## 5. Skoring (dua tahap)

### Tahap 1 — skrining resmi (menentukan hasil)
ASRS v1.1 Screener 6 butir, skor 0–24 (pembaruan Harvard 2024), batas positif **≥ 14**.

| Skor ASRS | Strata | Kategori hasil Kilas |
|---|---|---|
| 0–9 | Negatif rendah | **Indikasi rendah** |
| 10–13 | Negatif tinggi | **Indikasi sedang** |
| 14–17 | Positif rendah | **Indikasi sedang** |
| 18–24 | Positif tinggi | **Indikasi tinggi** |

PHQ-2 dan GAD-2 (0–6, batas ≥ 3) dan pertanyaan tidur dipakai sebagai **faktor pembanding**
(gejala mirip ADHD bisa muncul dari cemas, depresi, kurang tidur). Konteks DSM-5: onset sebelum
usia 12 dan dampak di ≥ 2 bidang kehidupan.

Tes objektif dan kamera **tidak mengubah kategori**; mereka membentuk profil fungsi eksekutif
dan memunculkan catatan bila hasil tes dan kuesioner tidak sejalan.

### Tahap 2 — analisis faktor (hanya bila ASRS ≥ 14)
- Regresi logistik (L2) dilatih pada **HYPERAKTIV** (Hicks dkk., 2021; OSF 10.17605/OSF.IO/3AGWR):
  pasien psikiatri dewasa Norwegia, ADHD (41) vs gangguan lain (35), n = 76.
- Fitur: proporsi skor ASRS, kecemasan, depresi, omission, CV RT.
- ROC-AUC validasi silang 0,831 (ASRS saja 0,806).
- Output: tingkat kecocokan pola + kontribusi tiap faktor + arah (ke pola ADHD / ke kondisi
  lain). **Bukan probabilitas diagnosis.** Gate diatur di `STAGE2_CONFIG.gate`.
- Melatih ulang: `scripts/train_stage2_model.py` → `src/data/stage2Model.json`.

## 6. Kategori hasil akhir & maskot

Jadi ada **3 tingkat indikasi** (rendah / sedang / tinggi, dari 4 strata ASRS) ditambah
**6 profil fokus** bergambar maskot hewan (`src/data/profiles.ts`, gambar di
`public/mascot/profil/`). Profil hanya ilustrasi pola, bukan kategori diagnosis.

| Profil | Aturan |
|---|---|
| Rubah Stabil | ASRS < 10, tanpa hasil tes menonjol, tanpa faktor situasional berat |
| Tupai Waspada | ASRS < 14, tapi skor 10–13, ada tes menonjol, atau faktor tidur/cemas/suasana hati |
| Tarsius Pengembara | ASRS ≥ 14, sisi atensi lebih dominan |
| Cenderawasih Kilat | ASRS ≥ 14, sisi hiperaktif-impulsif lebih dominan |
| Monyet Badai | ASRS 14–17, atensi dan hiperaktif-impulsif sama-sama menonjol |
| Harimau Topan | ASRS ≥ 18, atensi dan hiperaktif-impulsif sama-sama menonjol |

Skor sisi: `0,7 × subskala ASRS + 0,3 × skor tes objektif`; "menonjol" = ≥ 0,55.

## 7. Laporan & formulir

- Halaman laporan: maskot profil, kategori, skor ASRS/PHQ-2/GAD-2, profil fungsi eksekutif,
  analisis tahap 2, rujukan (layanan + tombol Halodoc psikolog klinis / psikiater), riwayat lokal.
- **Formulir hasil untuk psikolog** (`ReportDocument.tsx`): format laporan psikometri A4 —
  kop + nomor sesi, I Identitas (diisi opsional, tidak disimpan), II Tujuan & prosedur,
  III Instrumen terstandar, IV Tes fungsi eksekutif, V Observasi kamera per sub-tes,
  VI Konteks klinis, VII Analisis faktor, VIII Profil fokus (dengan maskot),
  IX Kesimpulan & rekomendasi, X Batasan, kolom tanda tangan peserta & peninjau,
  lampiran jawaban per butir, atribusi instrumen. Tombol "Cetak / simpan PDF" mencetak
  formulir saja (CSS `@media print` + `body.doc-open`).

## 8. UI

- Tema biru-putih + kuning + aksen neon (efek "hipnotis": cincin berdenyut), maskot robot Kilo.
- Sinar kursor kuning mengikuti mouse di **seluruh halaman** (`CursorSpotlight`, mati di layar
  sentuh / reduced motion / mode fokus).
- Narasi saat scroll ala keynote: 3 kalimat besar yang muncul perlahan (`Reveal`).
- "Pernah merasa seperti ini?": 6 tanda dengan avatar ilustrasi bulat kecil (`SignArt.tsx`),
  klik untuk penjelasan singkat.
- Tutorial (`Tour.tsx`): 6 langkah, terbuka otomatis pada kunjungan pertama, bisa dibuka lagi
  lewat tombol "Tutorial". Keyboard: ←/→/Enter/Esc.
- Mode fokus saat tes, versi Stroop ramah buta warna, `prefers-reduced-motion` dihormati.

## 9. Item kuesioner & lisensi

- Teks butir resmi **belum** dimasukkan (`OFFICIAL_TEXT` di `src/data/officialItems.ts` masih
  kosong). Sementara memakai terjemahan tim:
  - ASRS: `src/data/asrsTeamTranslation.ts` (dari versi Ezra).
  - PHQ-2/GAD-2: `src/data/phqGadTeamText.ts` (dari commit Ezra `6734ded`).
  - UI menandai butir ini sebagai "terjemahan tim (sementara)".
- TODO sebelum dipakai publik: ganti dengan terjemahan resmi berbahasa Indonesia yang sudah
  divalidasi + cek ketentuan penggunaan masing-masing instrumen. Atribusi ASRS (WHO/Harvard)
  dan PHQ (Pfizer) tercantum di laporan.

## 10. Peta file penting

```
src/App.tsx                     alur langkah, topbar, tutorial, sinar kursor
src/config.ts                   semua parameter tes & patokan sementara
src/types/sorot.ts              tipe data
src/hooks/useFaceTracker.ts     MediaPipe: kalibrasi, rekam per segment
src/components/
  LandingView, Tour, Effects, SignArt, Mascot
  ConsentView, CalibrationView, CameraPreview
  CognitiveTestView (Go/No-Go), StroopTestView, TimeEstimationView
  TriageChatView (kuesioner), ReportView, ReportDocument
src/data/  triage, officialItems, asrsTeamTranslation, phqGadTeamText, profiles, stage2Model.json
src/utils/ adhdAnalyzer (laporan), stage2, batteryMetrics, history, llm
scripts/train_stage2_model.py   + data/hyperaktiv/
```

## 11. Pekerjaan berikutnya

1. Terjemahan resmi item + izin penggunaan.
2. Pilot data Indonesia untuk menormakan `INDICATOR_RANGES` dan memvalidasi gate tahap 2.
3. Uji di perangkat/cahaya beragam (kualitas data kamera).
4. Hosting (HTTPS wajib untuk kamera) dan halaman kebijakan privasi.
