# Kilas — Deteksi Dini ADHD Dewasa

**Kilas** adalah aplikasi web deteksi dini (*pre-screening*) kecenderungan ADHD untuk orang dewasa (18 tahun ke atas). Kilas menggabungkan kuesioner skrining resmi (ASRS v1.1 Screener, PHQ-2, GAD-2), tiga tes fungsi eksekutif (Go/No-Go dengan pelacakan wajah MediaPipe, Stroop, estimasi waktu), dan model analisis faktor tahap 2, lalu menyusun laporan yang menjelaskan indikator spesifik plus ringkasan untuk psikolog.

> **Bukan alat diagnosis.** Hasil Kilas membantu pengguna memahami pola fokusnya dan menyiapkan asesmen lanjutan oleh psikolog klinis atau psikiater.

## Alur

1. **Persetujuan**: 3 pernyataan wajib dicentang (usia 18+, paham bukan diagnosis, setuju kamera aktif).
2. **Kalibrasi kamera**: cek wajah, posisi, dan cahaya, lalu 8 detik menatap titik di tengah area tes. Hasilnya patokan arah pandang pribadi, sehingga lirikan wajar ke keyboard tidak dihitung terdistraksi.
3. **Tes fokus (Go/No-Go)**: 8 stimulus latihan dengan umpan balik, lalu tes tanpa umpan balik.
   - Mode demo 100 stimulus (±2,5 menit) atau penuh 400 stimulus (±10 menit).
   - Persis 25% No-Go diacak, maksimal 2 No-Go beruntun, jeda antar stimulus diacak 900–1300 ms.
   - Respons < 150 ms ditandai antisipatif (menebak) dan tidak dihitung ke waktu reaksi.
   - Jeda otomatis kalau tab ditinggalkan.
4. **Wawancara**: 6 pertanyaan berstruktur ASRS-5 (parafrase, belum tervalidasi), riwayat masa kecil, area dampak, tidur, dan stres. Bisa pilih opsi atau jawab bebas; jawaban bebas ditafsirkan lalu dikonfirmasi pengguna.
5. **Laporan**: tingkat indikasi, tingkat per domain, grafik per menit, temuan yang bisa dijelaskan, catatan kehati-hatian, ringkasan untuk psikolog (PDF/.txt/salin), rujukan, pengingat tes ulang, dan riwayat lokal.

## Dua tahap

1. **Tahap 1 (semua orang):** skor resmi ASRS v1.1 Screener menentukan tingkat indikasi. Semua orang tetap mengerjakan 3 tes; kalau ASRS negatif tapi hasil tes menonjol, laporan memberi catatan untuk tes ulang/diskusi.
2. **Tahap 2 (hanya ASRS ≥14, lihat `STAGE2_CONFIG`):** model regresi logistik dari data klinis HYPERAKTIV (`scripts/train_stage2_model.py` → `src/data/stage2Model.json`) menjelaskan faktor yang paling berperan dan arah rujukan. Model ini dilatih pada pasien klinik (ADHD vs gangguan psikiatri lain), karena itu hanya dipakai untuk orang yang sudah punya keluhan, dan tidak menampilkan probabilitas.

Melatih ulang model tahap 2:

```bash
pip install pandas scikit-learn
python3 scripts/train_stage2_model.py
```

## Privasi

- Video tidak direkam dan tidak diunggah; hanya angka (landmark → arah pandang, gerak kepala, kedipan) yang dipakai.
- Kamera dimatikan begitu tes selesai.
- Riwayat disimpan di `localStorage` perangkat dan bisa dihapus dari halaman laporan.
- Bila fitur AI diaktifkan, jawaban wawancara dikirim ke Gemini API untuk ditafsirkan (disebutkan di halaman persetujuan).

## Skoring

Skoring berbasis aturan yang transparan (`src/utils/adhdAnalyzer.ts`), semua patokan di `src/config.ts`. **Patokan masih sementara** dan harus dikalibrasi dengan data pilot (misalnya dibandingkan dengan ASRS-5 tervalidasi). LLM tidak pernah menghitung skor.

## Menjalankan

```bash
npm install
npm run dev
```

Buka `http://localhost:5173` di Chrome lalu izinkan kamera. Butuh internet untuk memuat model MediaPipe.

### Opsional: wawancara & narasi dengan AI

```bash
cp .env.example .env.local
# isi VITE_GEMINI_API_KEY di .env.local, lalu jalankan ulang npm run dev
```

Tanpa key, aplikasi tetap jalan dengan penafsiran berbasis kata kunci. Key `VITE_` ikut terbawa ke browser, jadi hanya untuk demo; untuk produksi panggil lewat backend.
