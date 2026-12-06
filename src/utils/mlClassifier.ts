import trainedModel from '../data/trainedModel.json';
import { WHO_ASRS_ITEMS } from '../data/clinicalScales';
import type { ClinicalScaleResponses, TelemetryMetrics } from '../types/sorot';

export interface MlPredictionResult {
  probabilityPercent: number;
  modelMeta: {
    datasetSource: string;
    validationMethod: string;
    accuracy: number;
    rocAuc: number;
    samples: number;
    adhdCount: number;
    controlCount: number;
  };
  featureContributions: {
    label: string;
    impact: number;
    direction: 'increase' | 'decrease';
  }[];
  asrsPartAPositiveCount: number;
  asrsInattentionScore: number;
  asrsHyperactivityScore: number;
}

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

function sigmoid(z: number): number {
  return 1 / (1 + Math.exp(-clamp(z, -30, 30)));
}

/**
 * Computes ADHD probability strictly using the 7 clinical & CPT features
 * aligned 1:1 with the real open-access HYPERAKTIV patient dataset
 * (Hicks et al., 2021, OSF: 10.17605/OSF.IO/3AGWR).
 *
 * No fabricated weights are applied to Stroop, Time Estimation, Mouse Jitter, or MediaPipe;
 * those are reported separately as supplementary executive-function observations.
 */
export function predictAdhdRisk(
  metrics: TelemetryMetrics,
  clinical: ClinicalScaleResponses
): MlPredictionResult {
  let asrsPartAPositiveCount = 0;
  let asrsInattentionScore = 0;
  let asrsHyperactivityScore = 0;

  for (const item of WHO_ASRS_ITEMS) {
    const val = clinical.asrs[item.id] ?? 0;
    if (item.part === 'A' && val >= item.positiveThreshold) {
      asrsPartAPositiveCount += 1;
    }
    if (item.domain === 'inattention') {
      asrsInattentionScore += val;
    } else {
      asrsHyperactivityScore += val;
    }
  }

  const asrsTotal = asrsInattentionScore + asrsHyperactivityScore; // 0..72
  const anxietyNorm = clamp(clinical.anxiety / 6, 0, 1);
  const depressionNorm = clamp(clinical.mood / 6, 0, 1);
  const omissionPercent = metrics.omissionRate * 100;
  const commissionPercent = metrics.commissionRate * 100;
  const meanRtMs = metrics.meanReactionTimeMs > 0 ? metrics.meanReactionTimeMs : trainedModel.means[5];
  const rtVariabilityMs = metrics.reactionTimeVariabilityMs;

  const rawFeatures = [
    asrsTotal,
    anxietyNorm,
    depressionNorm,
    omissionPercent,
    commissionPercent,
    meanRtMs,
    rtVariabilityMs,
  ];

  let logit = trainedModel.bias;
  const contributions: MlPredictionResult['featureContributions'] = [];

  for (let i = 0; i < trainedModel.features.length; i++) {
    const z = (rawFeatures[i] - trainedModel.means[i]) / (trainedModel.stds[i] || 1);
    const impact = trainedModel.weights[i] * z;
    logit += impact;

    contributions.push({
      label: trainedModel.features[i].label,
      impact: Number(impact.toFixed(3)),
      direction: impact >= 0 ? 'increase' : 'decrease',
    });
  }

  contributions.sort((a, b) => Math.abs(b.impact) - Math.abs(a.impact));

  const prob = sigmoid(logit);
  const probabilityPercent = clamp(Math.round(prob * 100), 5, 97);

  return {
    probabilityPercent,
    modelMeta: {
      datasetSource: trainedModel.datasetSource,
      validationMethod: trainedModel.validationMethod,
      accuracy: Math.round(trainedModel.accuracy * 1000) / 10,
      rocAuc: trainedModel.rocAuc,
      samples: trainedModel.samples,
      adhdCount: trainedModel.adhdCount,
      controlCount: trainedModel.controlCount,
    },
    featureContributions: contributions,
    asrsPartAPositiveCount,
    asrsInattentionScore,
    asrsHyperactivityScore,
  };
}
