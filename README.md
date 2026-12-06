# Sorot — Pemetaan Profil Fungsi Eksekutif & Skrining Risiko ADHD Dewasa Muda

**Sorot** adalah platform skrining awal (*pre-screening*) dan pemetaan profil fungsi eksekutif untuk segmen **dewasa muda (19–35 tahun)**. Sorot memadukan **baterai 3 tes kognitif objektif**, **Computer Vision lokal (MediaPipe)**, **skala psikometrik terstandar internasional (WHO ASRS v1.1 + DSM-5 + GAD-2/PHQ-2)**, dan **Model Machine Learning Klasifikasi Terlatih** dengan penjelasan **Explainable AI (XAI)** serta **Jembatan Menuju Psikolog**.

> **Disclaimer Medis:** Sorot adalah alat pemetaan fungsi eksekutif dan skrining awal berbasis riset, **bukan** alat diagnosis medis. Skor probabilitas **≥ 75%** sangat disarankan untuk ditindaklanjuti dengan konsultasi psikolog klinis atau psikiater.

---

## Arsitektur & Fitur Utama

1. **Baterai 3 Tes Fungsi Eksekutif**
   - **Sub-tes 1 — Go/No-Go CPT (Tempo Bervariasi):** Mengukur *Mean RT*, *Reaction Time Variability (RTV)*, *Omission Error*, *Commission Error*, *Focus Decay*, dan *Mouse Jitter*.
   - **Sub-tes 2 — Color-Word Stroop Test:** Mengukur kontrol interferensi kognitif (*Stroop Interference ms* & akurasi).
   - **Sub-tes 3 — Time Estimation Task:** Mengukur *time blindness* (deviasi persepsi waktu tanpa jam).
   - Tersedia **Mode Standar (~2 Menit)** dan **Mode Demo Cepat (~45 Detik)**.
2. **Computer Vision Lokal di Browser (MediaPipe FaceLandmarker)**
   - Berjalan 100% lokal di browser selama Sub-tes 1.
   - Dilengkapi **kalibrasi netral 2 detik**, **filter kedipan mata** (mencegah *false positive* saat berkedip), dan **debounce 400 ms**.
   - Jika kamera tidak diaktifkan, sistem melakukan normalisasi adil menggunakan *Mouse Jitter* tanpa penalti skor.
3. **Skala Klinis Terstandar + Inconsistency Check**
   - **18 item resmi WHO ASRS v1.1** (Bagian A & B), **Kriteria DSM-5** (onset < 12 tahun & dampak ≥ 2 area hidup), dan **Penyaring Pembanding** (Tidur/Burnout, GAD-2, PHQ-2).
   - Dilengkapi **CAARS-style Inconsistency Check** pada pasangan item serupa.
4. **Model ML Klasifikasi Terlatih (`scripts/train_ml_model.mjs`)**
   - *L2-Regularized Logistic Regression* yang dilatih pada 2.400 sampel normatif (4 kohort: Kontrol, Burnout/Tidur/Cemas, ADHD-Inattentive, ADHD-Kombinasi) menghasilkan `src/data/trainedModel.json`.
   - Menghasilkan probabilitas risiko **0–100%** (ambang konsultasi **≥ 75%**) beserta kontribusi fitur **SHAP-style XAI**.
5. **Pemetaan 5 Domain Eksekutif & Jembatan ke Psikolog**
   - Grafik profil 5 domain fungsi eksekutif, checklist persiapan konsultasi (rapor masa kecil + jalur BPJS/HIMPSI/telekonsultasi), tombol **Cetak / Simpan PDF Klinis**, serta opsional **Local AI (Ollama)** gratis untuk sintesis naratif.

---

## Menjalankan & Melatih Ulang Model

```bash
npm install
node scripts/train_ml_model.mjs
npm run dev
```

Untuk build produksi:

```bash
npm run build
```

### Mengaktifkan Local AI (Ollama) — Opsional
```powershell
$env:OLLAMA_ORIGINS="*"
ollama serve
```
Di terminal lain:
```powershell
ollama run llama3.2:3b
```
