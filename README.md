# Sorot — Skrining Atensi & ADHD Dewasa Muda Berbasis AI

**Sorot** adalah aplikasi web skrining awal (*pre-screening*) kecenderungan ADHD untuk segmen **dewasa muda (19–35 tahun)**. Alih-alih hanya mengandalkan kuesioner statis, Sorot menggabungkan **tes kognitif mikro**, **telemetri perilaku**, dan **triase AI adaptif** dengan laporan **Explainable AI (XAI)** yang transparan.

> **Disclaimer Medis:** Sorot adalah alat skrining awal berbasis riset perilaku, **bukan** alat diagnosis medis. Hasil skrining dirancang untuk membantu pengguna memahami pola fokus mereka dan menjadi ringkasan objektif saat berkonsultasi ke psikolog atau psikiater.

---

## Fitur Utama

1. **Tes Kognitif Mikro (Go / No-Go Continuous Performance Test)**
   - Mengukur **Mean Reaction Time**, **Reaction Time Variability (RTV)**, **Omission Error** (kelalaian), **Commission Error** (impulsivitas), **Focus Decay** (penurunan fokus paruh kedua), dan **Mouse Jitter**.
2. **Computer Vision Lokal di Browser (MediaPipe FaceLandmarker)**
   - Opsional pelacakan webcam **100% lokal di browser** (tanpa mengirim video ke server) menggunakan `@mediapipe/tasks-vision`.
   - Mendeteksi **Gaze Off-Screen** (pergeseran pandangan mata & orientasi kepala), **Head Micro-Fidgeting** (kegelisahan gerak kepala), dan **Blink Count**.
2. **Triase AI Adaptif (*Smart Triage*)**
   - Pertanyaan lanjutan menyesuaikan hasil tes kognitif pengguna untuk menyaring faktor tumpang tindih seperti **kurang tidur kronis** atau **burnout kerja**.
3. **Laporan Explainable AI (XAI)**
   - Grafik tren waktu reaksi per stimulus.
   - Penjelasan naratif mengapa AI memberikan skor dan profil dominan (*Inattentive*, *Impulsif*, *Kombinasi*, atau *Kelelahan Situasional*).
   - Tombol **"Salin Ringkasan untuk Psikolog"** untuk memudahkan konsultasi profesional.
4. **Rekomendasi Strategi Fokus Personal**
   - Saran praktis berbasis bukti (*Micro-Sprint*, *Body Doubling*, *Visual Cue*).

---

## Menjalankan Secara Lokal

```bash
npm install
npm run dev
```

Untuk build produksi:

```bash
npm run build
```

---

## Rencana Pengembangan Selanjutnya
- Integrasi **LLM API** (misalnya Gemini API) untuk wawancara triase berbasis percakapan bebas (teks & suara).
- Ekspor laporan **PDF** resmi untuk psikolog/psikiater.
