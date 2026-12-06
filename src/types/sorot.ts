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
}

export interface TriageQuestion {
  id: string;
  category: 'attention' | 'impulsivity' | 'sleep_burnout' | 'history';
  question: string;
  contextHint: string;
  options: {
    label: string;
    value: number; // 0..3
    tag: 'adhd_trait' | 'situational' | 'neutral';
  }[];
}

export interface TriageAnswer {
  questionId: string;
  category: TriageQuestion['category'];
  value: number;
  tag: 'adhd_trait' | 'situational' | 'neutral';
  label: string;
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
