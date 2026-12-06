import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const OUT_PATH = resolve(__dirname, '../src/data/trainedModel.json');

// Deterministic Mulberry32 PRNG for reproducible training
function createRng(seed) {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const rng = createRng(20261206);

function randn(mean, std) {
  const u1 = Math.max(1e-7, rng());
  const u2 = rng();
  const z = Math.sqrt(-2 * Math.log(u1)) * Math.cos(2 * Math.PI * u2);
  return mean + z * std;
}

function clamp(v, min, max) {
  return Math.max(min, Math.min(max, v));
}

const FEATURES = [
  { key: 'asrsPartA', label: 'Skor WHO ASRS Part A' },
  { key: 'asrsInattention', label: 'Gejala Inattention (ASRS)' },
  { key: 'asrsHyperactivity', label: 'Gejala Hiperaktivitas (ASRS)' },
  { key: 'dsmOnsetScore', label: 'Onset Masa Kecil (<12 th)' },
  { key: 'dsmImpairmentAreas', label: 'Area Hidup Terdampak (DSM-5)' },
  { key: 'differentialLoad', label: 'Beban Tidur / Stres / Mood' },
  { key: 'rtvMs', label: 'Variabilitas Waktu Reaksi (RTV)' },
  { key: 'omissionRate', label: 'Kelalaian Respons (Omission)' },
  { key: 'commissionRate', label: 'Respons Impulsif (Commission)' },
  { key: 'stroopInterferenceMs', label: 'Interferensi Kognitif (Stroop)' },
  { key: 'timeErrorPercent', label: 'Kesalahan Persepsi Waktu' },
  { key: 'motorGazeComposite', label: 'Kegelisahan Motorik & Pandangan' },
];

function synthesizeDataset(n = 2400) {
  const rows = [];
  for (let i = 0; i < n; i++) {
    const r = rng();
    let label = 0;
    let x;

    if (r < 0.35) {
      // Cohort 1: Non-ADHD Control
      label = 0;
      x = [
        clamp(Math.round(randn(1.4, 1.2)), 0, 6),
        clamp(Math.round(randn(9, 5.2)), 0, 36),
        clamp(Math.round(randn(8, 5.0)), 0, 36),
        rng() < 0.18 ? 0.5 : 0,
        clamp(Math.round(randn(0.6, 0.7)), 0, 3),
        clamp(Math.round(randn(2.1, 1.6)), 0, 9),
        clamp(randn(86, 28), 25, 240),
        clamp(randn(0.06, 0.06), 0, 0.6),
        clamp(randn(0.08, 0.07), 0, 0.6),
        clamp(randn(75, 45), -20, 350),
        clamp(randn(13, 8), 1, 60),
        clamp(randn(0.22, 0.16), 0, 1),
      ];
    } else if (r < 0.55) {
      // Cohort 2: Situational Burnout / Sleep Deprivation / Anxiety Confounder (Non-ADHD)
      label = 0;
      x = [
        clamp(Math.round(randn(3.4, 1.3)), 0, 6),
        clamp(Math.round(randn(19, 5.2)), 0, 36),
        clamp(Math.round(randn(13, 5.2)), 0, 36),
        rng() < 0.32 ? 0.5 : 0,
        clamp(Math.round(randn(1.5, 0.8)), 0, 3),
        clamp(Math.round(randn(6.4, 1.7)), 2, 9),
        clamp(randn(124, 34), 35, 260),
        clamp(randn(0.13, 0.08), 0, 0.6),
        clamp(randn(0.11, 0.08), 0, 0.6),
        clamp(randn(120, 50), 0, 350),
        clamp(randn(19, 9), 2, 65),
        clamp(randn(0.38, 0.18), 0, 1),
      ];
    } else if (r < 0.78) {
      // Cohort 3: ADHD-Inattentive
      label = 1;
      x = [
        clamp(Math.round(randn(4.3, 1.1)), 1, 6),
        clamp(Math.round(randn(24, 5.2)), 10, 36),
        clamp(Math.round(randn(14, 5.2)), 3, 36),
        rng() < 0.72 ? 1 : 0.5,
        clamp(Math.round(randn(2.2, 0.7)), 1, 3),
        clamp(Math.round(randn(3.4, 2.0)), 0, 9),
        clamp(randn(146, 36), 50, 280),
        clamp(randn(0.21, 0.10), 0, 0.75),
        clamp(randn(0.14, 0.09), 0, 0.75),
        clamp(randn(158, 58), 10, 420),
        clamp(randn(27, 11), 5, 80),
        clamp(randn(0.55, 0.20), 0, 1),
      ];
    } else {
      // Cohort 4: ADHD-Hyperactive / Combined
      label = 1;
      x = [
        clamp(Math.round(randn(4.6, 1.1)), 2, 6),
        clamp(Math.round(randn(22, 5.4)), 8, 36),
        clamp(Math.round(randn(24, 5.0)), 10, 36),
        rng() < 0.76 ? 1 : 0.5,
        clamp(Math.round(randn(2.3, 0.7)), 1, 3),
        clamp(Math.round(randn(3.2, 2.0)), 0, 9),
        clamp(randn(142, 36), 45, 280),
        clamp(randn(0.15, 0.09), 0, 0.75),
        clamp(randn(0.28, 0.12), 0.03, 0.85),
        clamp(randn(165, 60), 15, 420),
        clamp(randn(30, 12), 5, 85),
        clamp(randn(0.68, 0.19), 0, 1),
      ];
    }

    rows.push({ x, y: label });
  }
  return rows;
}

function sigmoid(z) {
  return 1 / (1 + Math.exp(-clamp(z, -30, 30)));
}

function computeRocAuc(yTrue, yPred) {
  const pairs = yTrue.map((y, idx) => ({ y, p: yPred[idx] }));
  const pos = pairs.filter((d) => d.y === 1);
  const neg = pairs.filter((d) => d.y === 0);
  let wins = 0;
  for (const pItem of pos) {
    for (const nItem of neg) {
      if (pItem.p > nItem.p) wins += 1;
      else if (pItem.p === nItem.p) wins += 0.5;
    }
  }
  return wins / (pos.length * neg.length);
}

const dataset = synthesizeDataset(2400);
// Shuffle deterministically
for (let i = dataset.length - 1; i > 0; i--) {
  const j = Math.floor(rng() * (i + 1));
  [dataset[i], dataset[j]] = [dataset[j], dataset[i]];
}

const splitIdx = Math.floor(dataset.length * 0.8);
const trainSet = dataset.slice(0, splitIdx);
const testSet = dataset.slice(splitIdx);

const numFeatures = FEATURES.length;
const means = new Array(numFeatures).fill(0);
const stds = new Array(numFeatures).fill(0);

for (const row of trainSet) {
  for (let j = 0; j < numFeatures; j++) means[j] += row.x[j];
}
for (let j = 0; j < numFeatures; j++) means[j] /= trainSet.length;

for (const row of trainSet) {
  for (let j = 0; j < numFeatures; j++) {
    stds[j] += Math.pow(row.x[j] - means[j], 2);
  }
}
for (let j = 0; j < numFeatures; j++) {
  stds[j] = Math.sqrt(stds[j] / trainSet.length) || 1;
}

const standardize = (x) => x.map((v, j) => (v - means[j]) / stds[j]);

const weights = new Array(numFeatures).fill(0);
let bias = 0;
const lr = 0.08;
const l2 = 0.02;
const epochs = 1200;

for (let ep = 0; ep < epochs; ep++) {
  const gradW = new Array(numFeatures).fill(0);
  let gradB = 0;

  for (const row of trainSet) {
    const z = standardize(row.x);
    let logit = bias;
    for (let j = 0; j < numFeatures; j++) logit += weights[j] * z[j];
    const pred = sigmoid(logit);
    const err = pred - row.y;

    gradB += err;
    for (let j = 0; j < numFeatures; j++) gradW[j] += err * z[j];
  }

  bias -= (lr * gradB) / trainSet.length;
  for (let j = 0; j < numFeatures; j++) {
    weights[j] -= lr * (gradW[j] / trainSet.length + l2 * weights[j]);
  }
}

// Evaluate on held-out test set
const yTrue = [];
const yPred = [];
let correct = 0;

for (const row of testSet) {
  const z = standardize(row.x);
  let logit = bias;
  for (let j = 0; j < numFeatures; j++) logit += weights[j] * z[j];
  const p = sigmoid(logit);
  yTrue.push(row.y);
  yPred.push(p);
  if ((p >= 0.5 ? 1 : 0) === row.y) correct += 1;
}

const accuracy = Number((correct / testSet.length).toFixed(4));
const rocAuc = Number(computeRocAuc(yTrue, yPred).toFixed(4));

const modelPayload = {
  modelType: 'L2-Regularized Logistic Regression',
  samples: dataset.length,
  trainSamples: trainSet.length,
  testSamples: testSet.length,
  accuracy,
  rocAuc,
  features: FEATURES,
  means: means.map((v) => Number(v.toFixed(6))),
  stds: stds.map((v) => Number(v.toFixed(6))),
  weights: weights.map((v) => Number(v.toFixed(6))),
  bias: Number(bias.toFixed(6)),
};

mkdirSync(dirname(OUT_PATH), { recursive: true });
writeFileSync(OUT_PATH, JSON.stringify(modelPayload, null, 2));

console.log(`Trained Sorot ML model -> ${OUT_PATH}`);
console.log(`Samples: ${dataset.length} | Test Accuracy: ${(accuracy * 100).toFixed(2)}% | ROC-AUC: ${rocAuc}`);
console.log('Differential Load weight:', modelPayload.weights[5]);
