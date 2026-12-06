# Sorot — Pemetaan Profil Fungsi Eksekutif & Skrining Risiko ADHD Dewasa Muda

**Sorot** adalah platform skrining awal (*pre-screening*) dan pemetaan profil fungsi eksekutif untuk segmen **dewasa muda (19–35 tahun)**. Sorot memadukan **baterai 3 tes kognitif objektif**, **Computer Vision lokal (MediaPipe)**, **skala psikometrik terstandar internasional (WHO ASRS v1.1 + DSM-5 + GAD-2/PHQ-2)**, dan **Model Machine Learning Klasifikasi Terlatih** yang dilatih murni menggunakan **dataset klinis pasien dewasa asli (HYPERAKTIV)** dengan penjelasan **Explainable AI (XAI)** serta **Jembatan Menuju Psikolog**.

> **Disclaimer Medis:** Sorot adalah alat pemetaan fungsi eksekutif dan skrining awal berbasis riset, **bukan** alat diagnosis medis. Skor probabilitas **≥ 75%** sangat disarankan untuk ditindaklanjuti dengan konsultasi psikolog klinis atau psikiater.

---

## Sumber Data Klinis & Sitasi (Free of Synthetic Assumptions)

Model Machine Learning Sorot (`src/data/trainedModel.json`) **tidak menggunakan data sintetik/karangan**, melainkan dilatih langsung dari data klinis *open-access* pasien dewasa di Haukeland University Hospital & Simula Research Laboratory, Norwegia (**HYPERAKTIV**):

* **Sampel Klinis Lengkap:** `N = 76` pasien dewasa dengan data lengkap label klinis + WHO ASRS + HADS + Conners CPT-II (`41` ADHD terdiagnosis klinis, `35` Kontrol klinis).
* **Validasi Jujur:** *Stratified 5-Fold Cross-Validation* menggunakan *L2-Regularized Logistic Regression* (`scripts/train_ml_model.mjs`):
  * **5-Fold CV Accuracy:** `76.32%`
  * **5-Fold CV ROC-AUC:** `0.8446`
* **Pemisahan Fitur yang Jujur:** Probabilitas risiko ML dihitung murni dari 7 fitur yang tersedia 1:1 di HYPERAKTIV (*WHO ASRS Total, HADS-A/Kecemasan, HADS-D/Mood, CPT Omission %, CPT Commission %, CPT HitRT, dan CPT RT Variability*). Tes tambahan (**Stroop Test, Time Estimation, Mouse Jitter, dan MediaPipe**) ditampilkan terpisah sebagai **Observasi Suplemen Fungsi Eksekutif**.

### Sitasi Resmi Dataset
* **OSF Repository:** Hicks, S. (2021). *HYPERAKTIV: An Activity Dataset from Patients with Attention-Deficit/Hyperactivity Disorder (ADHD)*. Open Science Framework. https://doi.org/10.17605/OSF.IO/3AGWR
* **Paper (BibTeX):**
  ```bibtex
  @inproceedings{Hicks2021,
    title = {{HYPERAKTIV: An Activity Dataset from Adult Patients with Attention-Deficit/Hyperactivity Disorder (ADHD)}},
    author = {Steven Hicks and Andrea Stautland and Ole Bernt Fasmer and Wenche Førland and Hugo Lewi Hammer and Pål Halvorsen and Kristin Mjeldheim and Ketil Joachim Oedegaard and Berge Osnes and Vigdis Elin Giæver Syrstad and Michael Riegler and Petter Jakobsen},
    booktitle = {Proceedings of the 12th ACM Multimedia Systems Conference},
    doi = {10.1145/3458305.3478454},
    year = {2021}
  }
  ```

---

## Arsitektur & Fitur Utama

1. **Baterai 3 Tes Fungsi Eksekutif**
   - **Sub-tes 1 — Go/No-Go CPT (Tempo Bervariasi):** Mengukur *Mean RT*, *Reaction Time Variability (RTV)*, *Omission Error*, *Commission Error*, *Focus Decay*, dan *Mouse Jitter*.
   - **Sub-tes 2 — Color-Word Stroop Test (Suplemen):** Mengukur kontrol interferensi kognitif (*Stroop Interference ms* & akurasi).
   - **Sub-tes 3 — Time Estimation Task (Suplemen):** Mengukur *time blindness* (deviasi persepsi waktu tanpa jam).
   - Tersedia **Mode Standar (~2 Menit)** dan **Mode Demo Cepat (~45 Detik)**.
2. **Computer Vision Lokal di Browser (MediaPipe FaceLandmarker)**
   - Berjalan 100% lokal di browser selama Sub-tes 1.
   - Dilengkapi **kalibrasi netral 2 detik**, **filter kedipan mata** (mencegah *false positive* saat berkedip), dan **debounce 400 ms**.
3. **Skala Klinis Terstandar + Inconsistency Check**
   - **18 item resmi WHO ASRS v1.1** (Bagian A & B), **Kriteria DSM-5** (onset < 12 tahun & dampak ≥ 2 area hidup), dan **Penyaring Pembanding** (Tidur/Burnout, GAD-2, PHQ-2).
   - Dilengkapi **CAARS-style Inconsistency Check** pada pasangan item serupa.
4. **Pemetaan 5 Domain Eksekutif & Jembatan ke Psikolog**
   - Grafik profil 5 domain fungsi eksekutif, kontribusi fitur SHAP-style XAI, checklist persiapan konsultasi (rapor masa kecil + jalur BPJS/HIMPSI/telekonsultasi), tombol **Cetak / Simpan PDF Klinis**, serta opsional **Local AI (Ollama)** gratis untuk sintesis naratif.

---

## Menjalankan & Melatih Ulang Model dari CSV Asli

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
