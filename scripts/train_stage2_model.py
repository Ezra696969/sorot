"""
Melatih model TAHAP 2 Sorot dari data klinis HYPERAKTIV (Hicks dkk., 2021).

Kenapa "tahap 2":
  HYPERAKTIV membandingkan pasien ADHD dengan pasien psikiatri lain (cemas, depresi, bipolar),
  bukan dengan orang sehat. Jadi model ini hanya cocok dipakai untuk orang yang SUDAH punya
  keluhan, yaitu yang skrining ASRS-nya positif. Di aplikasi, model hanya dijalankan setelah
  lolos penyaring ASRS (lihat STAGE2_CONFIG di src/config.ts).

Fitur dipilih yang bisa disetarakan dengan yang diukur Sorot, dalam bentuk proporsi/rasio
supaya beda skala & beda alat tidak terlalu berpengaruh:
  - asrs_prop : ASRS total / skor maksimal   (HYPERAKTIV: 18 item /72, Sorot: screener 6 item /24)
  - anx_prop  : HADS-A / 21                  (Sorot: GAD-2 / 6)
  - dep_prop  : HADS-D / 21                  (Sorot: PHQ-2 / 6)
  - omission  : % target terlewat CPT-II     (Sorot: omission Go/No-Go)
  - rt_cv     : SD/mean waktu reaksi CPT-II  (Sorot: CV waktu reaksi Go/No-Go)
Commission sengaja TIDAK dipakai: proporsi stimulus pengecoh CPT-II dan Go/No-Go Sorot berbeda,
sehingga angkanya tidak sebanding.

Penyetaraan antar-alat di atas tetap PENDEKATAN, bukan kalibrasi resmi. Perlu divalidasi
dengan data pilot yang mengerjakan Sorot.

Jalankan:  python3 scripts/train_stage2_model.py
Hasil:     src/data/stage2Model.json
"""
import json
from pathlib import Path

import numpy as np
import pandas as pd
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import roc_auc_score
from sklearn.model_selection import StratifiedKFold, cross_val_predict
from sklearn.pipeline import make_pipeline
from sklearn.preprocessing import StandardScaler

ROOT = Path(__file__).resolve().parents[1]
DATA = ROOT / "data" / "hyperaktiv"
OUT = ROOT / "src" / "data" / "stage2Model.json"

FEATURES = [
    ("asrs_prop", "Skor gejala ASRS"),
    ("anx_prop", "Kecemasan"),
    ("dep_prop", "Suasana hati / depresi"),
    ("omission", "Respons terlewat (atensi)"),
    ("rt_cv", "Variasi waktu reaksi"),
]

patients = pd.read_csv(DATA / "patient_info.csv", sep=";", encoding="utf-8-sig")
cpt = pd.read_csv(DATA / "CPT_II_ConnersContinuousPerformanceTest.csv", sep=";", encoding="utf-8-sig")

rt_cols = [c for c in cpt.columns if c.startswith("Response")]
rts = cpt[rt_cols].apply(pd.to_numeric, errors="coerce").where(lambda x: x > 0)
cpt_feat = pd.DataFrame(
    {
        "ID": cpt["ID"],
        "omission": pd.to_numeric(cpt["Percent Omissions"], errors="coerce") / 100,
        "rt_cv": rts.std(axis=1) / rts.mean(axis=1),
    }
)

df = patients.merge(cpt_feat, on="ID", how="inner")
df["asrs_prop"] = pd.to_numeric(df["ASRS"], errors="coerce") / 72
df["anx_prop"] = pd.to_numeric(df["HADS_A"], errors="coerce") / 21
df["dep_prop"] = pd.to_numeric(df["HADS_D"], errors="coerce") / 21
df["y"] = pd.to_numeric(df["ADHD"], errors="coerce")

keys = [k for k, _ in FEATURES]
df = df.dropna(subset=keys + ["y"])
X = df[keys].to_numpy(float)
y = df["y"].astype(int).to_numpy()

model = make_pipeline(StandardScaler(), LogisticRegression(C=1.0, max_iter=1000))
cv = StratifiedKFold(n_splits=5, shuffle=True, random_state=2026)
cv_prob = cross_val_predict(model, X, y, cv=cv, method="predict_proba")[:, 1]
cv_auc = roc_auc_score(y, cv_prob)
asrs_only_auc = roc_auc_score(y, df["asrs_prop"])

model.fit(X, y)
scaler: StandardScaler = model.named_steps["standardscaler"]
lr: LogisticRegression = model.named_steps["logisticregression"]

payload = {
    "modelType": "Logistic Regression (L2), fitur distandarkan",
    "purpose": "Tahap 2: menjelaskan faktor yang menonjol pada orang yang skrining ASRS-nya positif",
    "datasetSource": "HYPERAKTIV (Hicks dkk., 2021), OSF 10.17605/OSF.IO/3AGWR",
    "population": "Pasien psikiatri dewasa di Norwegia: ADHD vs gangguan lain (cemas, depresi, bipolar)",
    "samples": int(len(y)),
    "adhdCount": int(y.sum()),
    "controlCount": int(len(y) - y.sum()),
    "cvRocAuc": round(float(cv_auc), 3),
    "asrsOnlyRocAuc": round(float(asrs_only_auc), 3),
    "features": [{"key": k, "label": label} for k, label in FEATURES],
    "means": [round(float(v), 6) for v in scaler.mean_],
    "stds": [round(float(v), 6) for v in scaler.scale_],
    "weights": [round(float(v), 6) for v in lr.coef_[0]],
    "bias": round(float(lr.intercept_[0]), 6),
}
OUT.write_text(json.dumps(payload, indent=2, ensure_ascii=False))
print(f"n={len(y)} (ADHD {y.sum()}, kontrol klinis {len(y) - y.sum()})")
print(f"5-fold CV ROC-AUC model : {cv_auc:.3f}")
print(f"ROC-AUC ASRS saja       : {asrs_only_auc:.3f}")
print("Bobot:", dict(zip(keys, payload["weights"])))
print(f"Tersimpan di {OUT}")
