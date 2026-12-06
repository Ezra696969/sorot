# Sorot — Skrining Atensi & ADHD Dewasa Muda Berbasis AI

**Sorot** adalah aplikasi web skrining awal (*pre-screening*) kecenderungan ADHD untuk segmen **dewasa muda (19–35 tahun)**. Sorot menggabungkan **tes kognitif objektif (CPT)**, **Computer Vision lokal (MediaPipe)**, **skala psikometrik terstandar internasional (WHO ASRS v1.1 + DSM-5 + GAD-2/PHQ-2)**, dan **Explainable AI (XAI)** dengan dukungan opsional **Local LLM (Ollama)** tanpa biaya API.

> **Disclaimer Medis:** Sorot adalah alat skrining awal berbasis riset perilaku dan skala psikometrik terstandar, **bukan** alat diagnosis medis. Hasil skrining dirancang sebagai ringkasan objektif untuk dibawa saat berkonsultasi ke psikolog klinis atau psikiater.

---

## Fitur Utama

1. **Tes Kognitif Mikro (Go / No-Go Continuous Performance Test)**
   - Tersedia **Mode Standar (2 Menit • 80 stimulus)** untuk mendeteksi *attention lapse* secara realistis dan **Mode Demo Cepat (30 Detik • 20 stimulus)**.
   - Mengukur **Mean Reaction Time**, **Reaction Time Variability (RTV)**, **Omission Error**, **Commission Error**, **Focus Decay**, dan **Mouse Jitter** (kegelisahan kursor).
2. **Computer Vision Lokal di Browser (MediaPipe FaceLandmarker + Kalibrasi)**
   - Pelacakan webcam **100% lokal di browser** (tanpa mengirim video ke server) menggunakan `@mediapipe/tasks-vision`.
   - Dilengkapi **kalibrasi posisi netral 2 detik** sebelum tes dimulai.
   - Mendeteksi **Gaze Off-Screen**, **Head Micro-Fidgeting**, dan **Blink Count**.
3. **Skala Klinis Terstandar (WHO ASRS v1.1 + DSM-5 + Penyaring Pembanding)**
   - **18 item resmi WHO ASRS v1.1** (Bagian A 6 indikator inti + Bagian B 12 indikator lanjutan) untuk domain *Inattention* dan *Hyperactivity/Impulsivity*.
   - Validasi **kriteria DSM-5**: onset gejala < 12 tahun dan dampak di ≥ 2 area hidup.
   - Penyaring pembanding **Tidur/Burnout**, **GAD-2** (kecemasan), dan **PHQ-2** (mood) untuk menekan *false positive*.
4. **Laporan Explainable AI (XAI) & Rekomendasi Personal**
   - Grafik tren waktu reaksi per stimulus.
   - Penjelasan transparan per indikator dan rekomendasi strategi fokus yang disesuaikan dengan profil dominan pengguna.
   - Tombol **"Salin Ringkasan untuk Psikolog"**.
5. **Sintesis Naratif Local AI (Ollama — Gratis untuk Prototipe)**
   - Terhubung ke server lokal **Ollama** (`http://localhost:11434`) untuk merangkum metrik terukur secara naratif tanpa biaya API berbayar.
   - Di tahap produksi (*revenue*), endpoint ini dapat langsung diganti dengan Cloud LLM API (Gemini / OpenAI).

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

### Mengaktifkan Local AI (Ollama) — Opsional
Agar browser dapat memanggil Ollama di `localhost:11434`, aktifkan izin CORS lokal:

**Windows (PowerShell):**
```powershell
$env:OLLAMA_ORIGINS="*"
ollama serve
```
Di terminal lain, pastikan model ringan sudah tersedia:
```powershell
ollama run llama3.2:3b
```
