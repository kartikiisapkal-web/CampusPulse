import type { PriorityLevel, SeverityLevel } from '../types/index.ts';

export interface PriorityInput {
  severity: SeverityLevel;
  /** 0 indicates the reporter did not specify a count of affected students. */
  affectedPeople: number;
  aiUrgency: SeverityLevel;
  possibleDuplicate: boolean;
  similarReportsCount?: number;
}

export interface PriorityResult {
  priority: PriorityLevel;
  priorityScore: number;
  priorityReasons: string[];
  breakdown: {
    severityPoints: number;
    affectedPeoplePoints: number;
    urgencyPoints: number;
    recurrencePoints: number;
  };
}

/**
 * Transparent, explainable priority scoring engine (0–100 points).
 *
 * Weights:
 *   1. Reporter Severity:          up to 36 pts (Low 8, Medium 18, High 28, Critical 36)
 *   2. Estimated Affected People:  up to 30 pts (Not specified: 0, 1-5: 5, 6-25: 12, 26-75: 20, 76-200: 26, 201+: 30)
 *   3. Analyzed Urgency:           up to 26 pts (Low 6, Medium 14, High 22, Critical 26)
 *   4. Similar / Recurring Signal: up to  8 pts (Similar reports detected: +8, Single report: +0)
 *
 * Thresholds:
 *   75 – 100 => Critical
 *   52 –  74 => High
 *   30 –  51 => Medium
 *    0 –  29 => Low
 */
const SEVERITY_WEIGHTS: Record<SeverityLevel, number> = {
  Low: 8,
  Medium: 18,
  High: 28,
  Critical: 36,
};

const URGENCY_WEIGHTS: Record<SeverityLevel, number> = {
  Low: 6,
  Medium: 14,
  High: 22,
  Critical: 26,
};

function scoreAffectedPeople(count: number): { points: number; label: string } {
  const numeric = Number(count);
  if (!Number.isFinite(numeric) || numeric <= 0) {
    return { points: 0, label: 'not specified by reporter' };
  }
  const safeCount = Math.max(1, Math.min(50000, Math.round(numeric)));
  if (safeCount >= 201) {
    return { points: 30, label: `${safeCount} students/people (campus-wide impact)` };
  }
  if (safeCount >= 76) {
    return { points: 26, label: `${safeCount} students/people (building-scale impact)` };
  }
  if (safeCount >= 26) {
    return { points: 20, label: `${safeCount} students/people (multi-room or hall impact)` };
  }
  if (safeCount >= 6) {
    return { points: 12, label: `${safeCount} students/people (classroom or group impact)` };
  }
  return { points: 5, label: `${safeCount} ${safeCount === 1 ? 'person' : 'people'} (localized impact)` };
}

export function calculatePriority(input: PriorityInput): PriorityResult {
  const severityPoints = SEVERITY_WEIGHTS[input.severity] ?? SEVERITY_WEIGHTS.Medium;
  const affected = scoreAffectedPeople(input.affectedPeople);
  const urgencyPoints = URGENCY_WEIGHTS[input.aiUrgency] ?? URGENCY_WEIGHTS.Medium;

  const hasSimilar = input.possibleDuplicate || (input.similarReportsCount ?? 0) > 0;
  const recurrencePoints = hasSimilar ? 8 : 0;

  const rawScore = severityPoints + affected.points + urgencyPoints + recurrencePoints;
  const priorityScore = Math.max(0, Math.min(100, rawScore));

  let priority: PriorityLevel = 'Low';
  if (priorityScore >= 75) {
    priority = 'Critical';
  } else if (priorityScore >= 52) {
    priority = 'High';
  } else if (priorityScore >= 30) {
    priority = 'Medium';
  }

  const priorityReasons: string[] = [
    `Reported severity (${input.severity}): +${severityPoints} / 36 pts`,
    `Affected students (${affected.label}): +${affected.points} / 30 pts`,
    `Analyzed urgency (${input.aiUrgency}): +${urgencyPoints} / 26 pts`,
    hasSimilar
      ? `Similar open campus reports detected: +${recurrencePoints} / 8 pts`
      : 'No overlapping open reports detected: +0 / 8 pts',
    `Composite score ${priorityScore}/100 assigns ${priority} priority`,
  ];

  return {
    priority,
    priorityScore,
    priorityReasons,
    breakdown: {
      severityPoints,
      affectedPeoplePoints: affected.points,
      urgencyPoints,
      recurrencePoints,
    },
  };
}
