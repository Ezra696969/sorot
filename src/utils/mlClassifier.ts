import trainedModel from '../data/trainedModel.json';
import { WHO_ASRS_ITEMS } from '../data/clinicalScales';
import type { ClinicalScaleResponses, TelemetryMetrics } from '../types/sorot';

export interface MlPredictionResult {
  probabilityPercent: number;
  modelMeta: {
    accuracy: number;
    rocAuc: number;
    samples: number;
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

  const dsmOnsetScore =
    clinical.dsmOnsetUnder12 === 'yes'
      ? 1
      : clinical.dsmOnsetUnder12 === 'unsure'
      ? 0.5
      : 0;

  const differentialLoad = clinical.sleepBurnout + clinical.anxiety + clinical.mood;

  // Fair camera-off normalization:
  // If MediaPipe camera is enabled, blend mouseJitter + gazeOffScreen + headFidget.
  // If camera is off, rely cleanly on normalized mouseJitter so the user is NEVER penalized.
  const mouseNorm = clamp(metrics.mouseJitterEvents / 28, 0, 1);
  const vm = metrics.visionMetrics;
  const motorGazeComposite =
    vm && vm.enabled
      ? clamp(
          mouseNorm * 0.35 +
            clamp(vm.gazeOffScreenPercent / 35, 0, 1) * 0.35 +
            clamp(vm.headFidgetEvents / 14, 0, 1) * 0.3,
          0,
          1
        )
      : mouseNorm;

  const rawFeatures = [
    asrsPartAPositiveCount,
    asrsInattentionScore,
    asrsHyperactivityScore,
    dsmOnsetScore,
    clinical.dsmImpairmentAreas,
    differentialLoad,
    metrics.reactionTimeVariabilityMs,
    metrics.omissionRate,
    metrics.commissionRate,
    metrics.stroop.interferenceMs,
    metrics.timeEstimation.meanAbsoluteErrorPercent,
    motorGazeComposite,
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
      accuracy: Math.round(trainedModel.accuracy * 100),
      rocAuc: trainedModel.rocAuc,
      samples: trainedModel.samples,
    },
    featureContributions: contributions.slice(0, 6),
    asrsPartAPositiveCount,
    asrsInattentionScore,
    asrsHyperactivityScore,
  };
}
