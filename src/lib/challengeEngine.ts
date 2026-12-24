import { Challenge, ChallengeDayLog, ChallengeTier } from './types';
import { formatDate } from './utils';

export interface TierMeta {
  tier: ChallengeTier;
  label: string;
  shortLabel: string;
  percent: number;
  color: string;
  bgClass: string;
  borderClass: string;
  textClass: string;
  desc: string;
}

export const TIER_ORDER: ('A' | 'B' | 'C' | 'D')[] = ['A', 'B', 'C', 'D'];

export const TIER_CONFIG: Record<ChallengeTier, TierMeta> = {
  '2X': {
    tier: '2X',
    label: '2× Debt Clear',
    shortLabel: '2×',
    percent: 200,
    color: '#f59e0b',
    bgClass: 'from-amber-400 to-orange-500',
    borderClass: 'border-amber-400/60',
    textClass: 'text-amber-300',
    desc: 'Double effort (200%) — clears missed-day shield debt & saves streak',
  },
  A: {
    tier: 'A',
    label: 'Tier A · Full Ready',
    shortLabel: 'A',
    percent: 100,
    color: '#10b981',
    bgClass: 'from-emerald-500 to-teal-400',
    borderClass: 'border-emerald-400/60',
    textClass: 'text-emerald-300',
    desc: '100% effort — fully charged & hit the full daily goal',
  },
  B: {
    tier: 'B',
    label: 'Tier B · Tired (Half)',
    shortLabel: 'B',
    percent: 50,
    color: '#3b82f6',
    bgClass: 'from-blue-500 to-cyan-400',
    borderClass: 'border-blue-400/60',
    textClass: 'text-blue-300',
    desc: '50% effort — tired today, did half to keep momentum alive',
  },
  C: {
    tier: 'C',
    label: 'Tier C · Low Energy',
    shortLabel: 'C',
    percent: 25,
    color: '#f59e0b',
    bgClass: 'from-amber-500 to-yellow-400',
    borderClass: 'border-amber-400/50',
    textClass: 'text-amber-300',
    desc: '25% effort — low battery, did ~2–3 quick reps/mins',
  },
  D: {
    tier: 'D',
    label: 'Tier D · Bare Minimum',
    shortLabel: 'D',
    percent: 10,
    color: '#a855f7',
    bgClass: 'from-purple-500 to-fuchsia-400',
    borderClass: 'border-purple-400/50',
    textClass: 'text-purple-300',
    desc: '10% effort — mentally exhausted, did 1–2 minimum just to not break',
  },
};

export function percentToTier(percent: number): ChallengeTier {
  if (percent >= 180) return '2X';
  if (percent >= 80) return 'A';
  if (percent >= 40) return 'B';
  if (percent >= 18) return 'C';
  return 'D';
}

export function calculateTargetUnits(dailyTarget: number | undefined, percent: number): number | null {
  if (!dailyTarget || dailyTarget <= 0) return null;
  return Math.max(1, Math.round((dailyTarget * percent) / 100));
}

export function parseLocalDateStr(dateStr: string): Date {
  const parts = (dateStr || '').split('-').map(Number);
  if (parts.length === 3 && parts.every(Number.isFinite)) {
    return new Date(parts[0], parts[1] - 1, parts[2]);
  }
  const now = new Date();
  return new Date(now.getFullYear(), now.getMonth(), now.getDate());
}

export function addDaysLocal(dateStr: string, offset: number): string {
  const d = parseLocalDateStr(dateStr);
  d.setDate(d.getDate() + offset);
  return formatDate(d);
}

export function diffDaysLocal(fromStr: string, toStr: string): number {
  const from = parseLocalDateStr(fromStr);
  const to = parseLocalDateStr(toStr);
  return Math.round((to.getTime() - from.getTime()) / (1000 * 60 * 60 * 24));
}

/**
 * Tomorrow's day cell unlocks strictly at 12:01 AM (00:01) local time.
 * Between 00:00:00 and 00:00:59, still counts as the previous calendar day.
 */
export function getUnlockTodayStr(now: Date = new Date()): string {
  const d = new Date(now);
  if (d.getHours() === 0 && d.getMinutes() < 1) {
    d.setDate(d.getDate() - 1);
  }
  return formatDate(d);
}

export function getDayLog(challenge: Challenge, dayNum: number): ChallengeDayLog | null {
  const key = `day-${dayNum}`;
  const isChecked = !!challenge.checkins?.[key];
  const explicit = challenge.dayLogs?.[key];
  if (explicit) {
    return explicit;
  }
  if (isChecked) {
    return { tier: 'A', percent: 100 };
  }
  return null;
}

export interface ChallengeMetrics {
  completedDays: number;
  tubeFillPercent: number;
  totalEffortPercent: number;
  averageTierPercent: number;
  dominantTier: ChallengeTier;
  currentStreak: number;
  excusesMax: number;
  excusesUsed: number;
  excusesLeft: number;
  debtDays: number;
  penaltyDays: number;
  resetCount: number;
  isCompleted: boolean;
}

export function computeChallengeMetrics(challenge: Challenge, todayStr: string): ChallengeMetrics {
  const duration = Math.max(1, challenge.durationDays);
  let completedDays = 0;
  let totalEffortPercent = 0;

  for (let i = 1; i <= duration; i++) {
    const log = getDayLog(challenge, i);
    if (log) {
      completedDays += 1;
      totalEffortPercent += log.percent;
    }
  }

  const tubeFillPercent = Math.min(100, Math.round(totalEffortPercent / duration));
  const averageTierPercent = completedDays > 0 ? Math.round(totalEffortPercent / completedDays) : 100;
  const dominantTier = completedDays > 0 ? percentToTier(averageTierPercent) : 'A';

  // Consecutive streak up to today.
  // Any unlogged past day (even if excused/shielded and not yet compensated via 2x) breaks the active streak!
  const startDate = challenge.startDate || todayStr;
  const todayIndex = diffDaysLocal(startDate, todayStr) + 1; // 1-based day index for today

  let currentStreak = 0;
  const maxScan = Math.min(duration, Math.max(0, todayIndex));
  for (let idx = maxScan; idx >= 1; idx--) {
    const log = getDayLog(challenge, idx);
    if (log) {
      currentStreak += 1;
    } else if (idx === todayIndex) {
      // Today is still in progress
      continue;
    } else {
      break;
    }
  }

  const excusesMax = challenge.excusesMax ?? 2;
  const excusesUsed = challenge.excusesUsed ?? 0;
  const excusesLeft = Math.max(0, excusesMax - excusesUsed);
  const debtDays = challenge.debtDays ?? 0;
  const penaltyDays = challenge.penaltyDays ?? 0;
  const resetCount = challenge.resetCount ?? 0;
  const isCompleted =
    (completedDays >= duration && debtDays === 0) || challenge.status === 'completed';

  return {
    completedDays,
    tubeFillPercent,
    totalEffortPercent,
    averageTierPercent,
    dominantTier,
    currentStreak,
    excusesMax,
    excusesUsed,
    excusesLeft,
    debtDays,
    penaltyDays,
    resetCount,
    isCompleted,
  };
}

/**
 * Evaluates missed calendar days strictly up to yesterday.
 * - Miss 1 & Miss 2: consume 1 of 2 Excuse Shields, mark the date excused,
 *   warn the user, and add +1 debt day requiring 2x (200%) compensation tomorrow.
 * - Miss 3 (0 excuses left): reset startDate to today, wipe prior check-ins/logs,
 *   add the wiped days (minimum +2) as penalty days, refresh shields to 2, and record notice.
 */
export function evaluateStrictChallenge(
  challenge: Challenge,
  todayStr: string
): { challenge: Challenge; changed: boolean } {
  if (!challenge.strictMode || challenge.status === 'completed' || challenge.status === 'abandoned') {
    return { challenge, changed: false };
  }

  const startDate = challenge.startDate || todayStr;
  const armedDate = challenge.strictArmedDate || startDate;
  const evalStart = armedDate > startDate ? armedDate : startDate;
  const yesterdayStr = addDaysLocal(todayStr, -1);

  if (yesterdayStr < evalStart) {
    return { challenge, changed: false };
  }

  if (challenge.lastStrictCheckedDate && challenge.lastStrictCheckedDate >= yesterdayStr) {
    return { challenge, changed: false };
  }

  let scanDate = challenge.lastStrictCheckedDate
    ? addDaysLocal(challenge.lastStrictCheckedDate, 1)
    : evalStart;
  if (scanDate < evalStart) scanDate = evalStart;

  const excusesMax = challenge.excusesMax ?? 2;
  let excusesUsed = challenge.excusesUsed ?? 0;
  let debtDays = challenge.debtDays ?? 0;
  const excusedDates = [...(challenge.excusedDates || [])];
  const excusedSet = new Set(excusedDates);
  let lastPenaltyNotice = challenge.lastPenaltyNotice;
  let changed = false;

  while (scanDate <= yesterdayStr) {
    const dayNum = diffDaysLocal(startDate, scanDate) + 1;

    // Only enforce days within the challenge's active span
    if (dayNum >= 1 && dayNum <= challenge.durationDays) {
      const key = `day-${dayNum}`;
      const isDone = !!challenge.checkins?.[key] || !!challenge.dayLogs?.[key];

      if (!isDone && !excusedSet.has(scanDate)) {
        if (excusesUsed < excusesMax) {
          excusesUsed += 1;
          debtDays += 1;
          excusedDates.push(scanDate);
          excusedSet.add(scanDate);
          const missedLabel = parseLocalDateStr(scanDate).toLocaleDateString('en-US', {
            month: 'short',
            day: 'numeric',
          });
          const left = excusesMax - excusesUsed;
          const targetHint =
            challenge.dailyTarget && challenge.dailyTarget > 0
              ? `${challenge.dailyTarget * 2} ${challenge.dailyUnit || 'units'} (200%)`
              : '2× (200%) effort';
          lastPenaltyNotice =
            left > 0
              ? `Shield ${excusesUsed}/${excusesMax} used for ${missedLabel} (streak paused at 0). ${left} excuse left — do ${targetHint} today to recover ${missedLabel} & restore your streak!`
              : `Final Shield (2/2) used for ${missedLabel} (0 excuses left!). Do ${targetHint} today to recover ${missedLabel}, or next miss resets everything!`;
          changed = true;
        } else {
          // Out of excuses -> wipe progress up to yesterday, shift startDate to today, +penalty days
          const wipedSpan = Math.max(2, diffDaysLocal(startDate, todayStr));
          const oldStartLabel = parseLocalDateStr(startDate).toLocaleDateString('en-US', {
            month: 'short',
            day: 'numeric',
          });
          const newStartLabel = parseLocalDateStr(todayStr).toLocaleDateString('en-US', {
            month: 'short',
            day: 'numeric',
          });
          return {
            changed: true,
            challenge: {
              ...challenge,
              baseDurationDays: challenge.baseDurationDays ?? challenge.durationDays,
              durationDays: challenge.durationDays + wipedSpan,
              startDate: todayStr,
              currentDay: 1,
              checkins: {},
              dayLogs: {},
              excusedDates: [],
              excusesMax,
              excusesUsed: 0,
              debtDays: 0,
              penaltyDays: (challenge.penaltyDays ?? 0) + wipedSpan,
              resetCount: (challenge.resetCount ?? 0) + 1,
              strictArmedDate: todayStr,
              lastStrictCheckedDate: yesterdayStr,
              lastPenaltyNotice: `Streak broken after 0 shields left! Cleared ${oldStartLabel}→${yesterdayStr.slice(5)} (${wipedSpan}d), restarted ${newStartLabel} with +${wipedSpan} penalty days.`,
            },
          };
        }
      }
    }

    scanDate = addDaysLocal(scanDate, 1);
    changed = true;
  }

  if (!changed) {
    return { challenge, changed: false };
  }

  return {
    changed: true,
    challenge: {
      ...challenge,
      excusesMax,
      excusesUsed,
      debtDays,
      excusedDates,
      lastStrictCheckedDate: yesterdayStr,
      lastPenaltyNotice,
    },
  };
}
