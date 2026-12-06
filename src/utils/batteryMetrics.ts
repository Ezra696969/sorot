import type { StroopResult, StroopTrial, TimeResult, TimeRound } from '../types/sorot';

// Ringkasan metrik sub-tes 2 (Stroop) dan 3 (estimasi waktu).

const mean = (xs: number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : 0);

export function summarizeStroop(trials: StroopTrial[]): Omit<StroopResult, 'variant' | 'vision'> {
  const congRt = trials.filter((t) => t.congruent && t.correct).map((t) => t.rtMs);
  const incRt = trials.filter((t) => !t.congruent && t.correct).map((t) => t.rtMs);
  const inc = trials.filter((t) => !t.congruent);
  return {
    trials,
    congruentMeanRtMs: Math.round(mean(congRt)),
    incongruentMeanRtMs: Math.round(mean(incRt)),
    interferenceMs: congRt.length && incRt.length ? Math.round(mean(incRt) - mean(congRt)) : 0,
    accuracyPercent: trials.length ? Math.round((trials.filter((t) => t.correct).length / trials.length) * 100) : 0,
    incongruentAccuracyPercent: inc.length ? Math.round((inc.filter((t) => t.correct).length / inc.length) * 100) : 0,
  };
}

export function summarizeTime(rounds: TimeRound[]): Omit<TimeResult, 'vision'> {
  const abs = rounds.map((r) => (Math.abs(r.actualSec - r.targetSec) / r.targetSec) * 100);
  const signed = rounds.map((r) => r.actualSec - r.targetSec);
  const meanAbs = abs.length ? abs.reduce((a, b) => a + b, 0) / abs.length : 0;
  const meanSigned = signed.length ? signed.reduce((a, b) => a + b, 0) / signed.length : 0;
  return {
    rounds,
    meanAbsErrorPercent: Math.round(meanAbs),
    bias: meanAbs < 10 ? 'akurat' : meanSigned < 0 ? 'terlalu cepat' : 'terlalu lama',
  };
}
