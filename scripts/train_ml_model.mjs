import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const PATIENT_CSV = resolve(__dirname, '../data/hyperaktiv/patient_info.csv');
const CPT_CSV = resolve(__dirname, '../data/hyperaktiv/CPT_II_ConnersContinuousPerformanceTest.csv');
const OUT_PATH = resolve(__dirname, '../src/data/trainedModel.json');

function parseSemicolonCsv(filePath) {
  const raw = readFileSync(filePath, 'utf8').replace(/^\uFEFF/, '');
  const lines = raw
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l.length > 0);
  const headers = lines[0].split(';').map((h) => h.trim());
  return lines.slice(1).map((line) => {
    const cols = line.split(';');
    const obj = {};
    for (let i = 0; i < headers.length; i++) {
      obj[headers[i]] = (cols[i] ?? '').trim();
    }
    return obj;
  });
}

function toNum(val) {
  if (val === undefined || val === null || val === '') return NaN;
  return Number(val.replace(',', '.'));
}

function clamp(v, min, max) {
  return Math.max(min, Math.min(max, v));
}

function sigmoid(z) {
  return 1 / (1 + Math.exp(-clamp(z, -30, 30)));
}

function computeRocAuc(yTrue, yPred) {
  const pairs = yTrue.map((y, idx) => ({ y, p: yPred[idx] }));
  const pos = pairs.filter((d) => d.y === 1);
  const neg = pairs.filter((d) => d.y === 0);
  if (pos.length === 0 || neg.length === 0) return 0.5;
  let wins = 0;
  for (const pItem of pos) {
    for (const nItem of neg) {
      if (pItem.p > nItem.p) wins += 1;
      else if (pItem.p === nItem.p) wins += 0.5;
    }
  }
  return wins / (pos.length * neg.length);
}

const FEATURES = [
  { key: 'asrsTotal', label: 'Skor Total WHO ASRS v1.1 (0–72)' },
  { key: 'anxietyNorm', label: 'Skor Kecemasan (HADS-A / GAD-2)' },
  { key: 'depressionNorm', label: 'Skor Mood/Depresi (HADS-D / PHQ-2)' },
  { key: 'omissionPercent', label: 'Persentase Kelalaian CPT (Omission %)' },
  { key: 'commissionPercent', label: 'Persentase Impulsivitas CPT (Commission %)' },
  { key: 'meanRtMs', label: 'Rata-rata Waktu Reaksi CPT (HitRT ms)' },
  { key: 'rtVariabilityMs', label: 'Variabilitas Waktu Reaksi CPT (RTV ms)' },
];

const patientRows = parseSemicolonCsv(PATIENT_CSV);
const cptRows = parseSemicolonCsv(CPT_CSV);

const cptById = new Map();
for (const row of cptRows) {
  const id = row['ID'];
  if (!id) continue;

  const omissionPct = toNum(row['Percent Omissions']);
  const commissionPct = toNum(row['Percent Commissions']);
  const hitRt = toNum(row['Raw Score HitRT']);

  // Compute exact reaction time variability (SD of valid positive trial responses Response1..Response360)
  const validRts = [];
  for (let i = 1; i <= 360; i++) {
    const rt = toNum(row[`Response${i}`]);
    if (Number.isFinite(rt) && rt > 0) {
      validRts.push(rt);
    }
  }
  if (validRts.length < 2 || !Number.isFinite(omissionPct) || !Number.isFinite(commissionPct) || !Number.isFinite(hitRt)) {
    continue;
  }

  const meanTrialRt = validRts.reduce((a, b) => a + b, 0) / validRts.length;
  const variance =
    validRts.reduce((a, b) => a + Math.pow(b - meanTrialRt, 2), 0) / (validRts.length - 1);
  const rtVariabilityMs = Math.sqrt(variance);

  cptById.set(id, {
    omissionPercent: omissionPct,
    commissionPercent: commissionPct,
    meanRtMs: hitRt,
    rtVariabilityMs,
  });
}

const dataset = [];
for (const p of patientRows) {
  const id = p['ID'];
  const adhd = toNum(p['ADHD']);
  const asrs = toNum(p['ASRS']);
  const hadsA = toNum(p['HADS_A']);
  const hadsD = toNum(p['HADS_D']);
  const cpt = cptById.get(id);

  if (
    (adhd !== 0 && adhd !== 1) ||
    !Number.isFinite(asrs) ||
    !Number.isFinite(hadsA) ||
    !Number.isFinite(hadsD) ||
    !cpt
  ) {
    continue;
  }

  dataset.push({
    id,
    y: adhd,
    x: [
      asrs,
      clamp(hadsA / 21, 0, 1),
      clamp(hadsD / 21, 0, 1),
      cpt.omissionPercent,
      cpt.commissionPercent,
      cpt.meanRtMs,
      cpt.rtVariabilityMs,
    ],
  });
}

const adhdCount = dataset.filter((d) => d.y === 1).length;
const controlCount = dataset.filter((d) => d.y === 0).length;

function fitStandardizedLogistic(trainRows, l2 = 0.1, epochs = 1500, lr = 0.08) {
  const numF = FEATURES.length;
  const means = new Array(numF).fill(0);
  const stds = new Array(numF).fill(0);

  for (const r of trainRows) {
    for (let j = 0; j < numF; j++) means[j] += r.x[j];
  }
  for (let j = 0; j < numF; j++) means[j] /= trainRows.length;

  for (const r of trainRows) {
    for (let j = 0; j < numF; j++) stds[j] += Math.pow(r.x[j] - means[j], 2);
  }
  for (let j = 0; j < numF; j++) stds[j] = Math.sqrt(stds[j] / trainRows.length) || 1;

  const standardize = (x) => x.map((v, j) => (v - means[j]) / stds[j]);

  const weights = new Array(numF).fill(0);
  let bias = 0;

  for (let ep = 0; ep < epochs; ep++) {
    const gradW = new Array(numF).fill(0);
    let gradB = 0;

    for (const r of trainRows) {
      const z = standardize(r.x);
      let logit = bias;
      for (let j = 0; j < numF; j++) logit += weights[j] * z[j];
      const pred = sigmoid(logit);
      const err = pred - r.y;
      gradB += err;
      for (let j = 0; j < numF; j++) gradW[j] += err * z[j];
    }

    bias -= (lr * gradB) / trainRows.length;
    for (let j = 0; j < numF; j++) {
      weights[j] -= lr * (gradW[j] / trainRows.length + l2 * weights[j]);
    }
  }

  return { means, stds, weights, bias, standardize };
}

// Stratified 5-Fold Cross-Validation
const posRows = dataset.filter((d) => d.y === 1);
const negRows = dataset.filter((d) => d.y === 0);
const folds = [[], [], [], [], []];
posRows.forEach((r, idx) => folds[idx % 5].push(r));
negRows.forEach((r, idx) => folds[idx % 5].push(r));

const oofTrue = [];
const oofPred = [];

for (let k = 0; k < 5; k++) {
  const valFold = folds[k];
  const trainFolds = folds.flatMap((f, idx) => (idx === k ? [] : f));
  const model = fitStandardizedLogistic(trainFolds, 0.1, 1500, 0.08);

  for (const r of valFold) {
    const z = model.standardize(r.x);
    let logit = model.bias;
    for (let j = 0; j < FEATURES.length; j++) logit += model.weights[j] * z[j];
    oofTrue.push(r.y);
    oofPred.push(sigmoid(logit));
  }
}

let cvCorrect = 0;
for (let i = 0; i < oofTrue.length; i++) {
  if ((oofPred[i] >= 0.5 ? 1 : 0) === oofTrue[i]) cvCorrect += 1;
}

const cvAccuracy = Number((cvCorrect / oofTrue.length).toFixed(4));
const cvRocAuc = Number(computeRocAuc(oofTrue, oofPred).toFixed(4));

// Fit final model on all complete clinical patients
const finalModel = fitStandardizedLogistic(dataset, 0.1, 1500, 0.08);

const payload = {
  modelType: 'L2-Regularized Logistic Regression',
  datasetSource:
    'HYPERAKTIV (Hicks et al., 2021, Haukeland University Hospital, OSF: 10.17605/OSF.IO/3AGWR)',
  validationMethod: 'Stratified 5-Fold Cross-Validation',
  samples: dataset.length,
  adhdCount,
  controlCount,
  accuracy: cvAccuracy,
  rocAuc: cvRocAuc,
  features: FEATURES,
  means: finalModel.means.map((v) => Number(v.toFixed(6))),
  stds: finalModel.stds.map((v) => Number(v.toFixed(6))),
  weights: finalModel.weights.map((v) => Number(v.toFixed(6))),
  bias: Number(finalModel.bias.toFixed(6)),
};

writeFileSync(OUT_PATH, JSON.stringify(payload, null, 2));

console.log(`Trained Sorot ML strictly on real HYPERAKTIV clinical patients -> ${OUT_PATH}`);
console.log(
  `Complete Samples: ${dataset.length} (ADHD: ${adhdCount}, Control: ${controlCount}) | 5-Fold CV Accuracy: ${(
    cvAccuracy * 100
  ).toFixed(2)}% | 5-Fold CV ROC-AUC: ${cvRocAuc}`
);
console.log('Feature weights:', FEATURES.map((f, i) => `${f.key}=${payload.weights[i]}`).join(', '));
