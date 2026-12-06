export type StimulusType = 'go' | 'nogo';

export interface CognitiveTrial {
  id: number;
  stimulus: StimulusType;
  symbol: string;
  responded: boolean;
  reactionTimeMs: number | null;
  correct: boolean;
  timestamp: number;
}

export interface VisionMetrics {
  enabled: boolean;
  framesAnalyzed: number;
  gazeOffScreenEvents: number;
  gazeOffScreenPercent: number; // 0..100
  headFidgetEvents: number;
  blinkCount: number;
}

export interface StroopMetrics {
  totalTrials: number;
  accuracyPercent: number;
  congruentMeanRtMs: number;
  incongruentMeanRtMs: number;
  interferenceMs: number;
}

export interface TimeEstimationMetrics {
  rounds: number;
  meanAbsoluteErrorPercent: number;
  biasDirection: 'underestimate' | 'overestimate' | 'accurate';
}

export interface TelemetryMetrics {
  totalTrials: number;
  meanReactionTimeMs: number;
  reactionTimeVariabilityMs: number;
  omissionErrors: number; // Missed 'go'
  commissionErrors: number; // Clicked 'nogo' (impulsivity)
  omissionRate: number; // 0..1
  commissionRate: number; // 0..1
  firstHalfMeanRtMs: number;
  secondHalfMeanRtMs: number;
  focusDecayPercent: number; // Positive = slowed down / fatigued
  mouseJitterEvents: number;
  trials: CognitiveTrial[];
  visionMetrics: VisionMetrics | null;
  stroop: StroopMetrics;
  timeEstimation: TimeEstimationMetrics;
}

export interface AsrsItem {
  id: string;
  number: number;
  part: 'A' | 'B';
  domain: 'inattention' | 'hyperactivity';
  text: string;
  positiveThreshold: 2 | 3;
}

export interface ClinicalScaleResponses {
  asrs: Record<string, number>; // item id -> 0..4
  dsmOnsetUnder12: 'yes' | 'unsure' | 'no';
  dsmImpairmentAreas: number; // 0..3
  sleepBurnout: number; // 0..3
  gad2Item1: number; // 0..3
  gad2Item2: number; // 0..3
  phq2Item1: number; // 0..3
  phq2Item2: number; // 0..3
  anxiety: number; // 0..6 (GAD-2 total: gad2Item1 + gad2Item2)
  mood: number; // 0..6 (PHQ-2 total: phq2Item1 + phq2Item2)
}

export type ScreeningBand = 'Rendah' | 'Sedang (Perlu Observasi)' | 'Tinggi (Disarankan Konsultasi)';

export type DominantProfile =
  | 'Fokus Stabil'
  | 'Cenderung Inattentive (Mudah Terdistraksi)'
  | 'Cenderung Impulsif'
  | 'Kombinasi (Inattentive & Impulsif)'
  | 'Kelelahan Situasional / Burnout';

export interface ExplainableReport {
  band: ScreeningBand;
  scorePercent: number;
  profile: DominantProfile;
  asrsPartAPositiveCount: number;
  asrsInattentionScore: number;
  asrsHyperactivityScore: number;
  dsmCriteriaMet: boolean;
  differentialFlag: string | null;
  consistencyStatus: 'Konsisten' | 'Perlu Verifikasi (Jawaban Kurang Konsisten)';
  consistencyDetail: string;
  mlModelMeta: {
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
  executiveProfile: {
    domain: string;
    score: number;
    status: 'Kuat' | 'Cukup' | 'Perlu Dukungan';
  }[];
  xaiFindings: {
    title: string;
    detail: string;
    severity: 'normal' | 'moderate' | 'high';
  }[];
  recommendations: {
    title: string;
    description: string;
    tag: string;
  }[];
  clinicalSummaryText: string;
}
