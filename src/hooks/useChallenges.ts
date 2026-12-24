'use client';

import { useState, useEffect, useCallback, useRef } from 'react';
import { Challenge, ChallengeTier, HabitCategory } from '@/lib/types';
import { getChallenges, saveChallenges, hydrateFromCloud } from '@/lib/storage';
import { generateId, getToday } from '@/lib/utils';
import {
  addDaysLocal,
  diffDaysLocal,
  evaluateStrictChallenge,
  getUnlockTodayStr,
} from '@/lib/challengeEngine';

function evaluateChallengeList(list: Challenge[]): {
  evaluated: Challenge[];
  anyChanged: boolean;
} {
  const todayStr = getUnlockTodayStr();
  let anyChanged = false;
  const evaluated = list.map((c) => {
    const res = evaluateStrictChallenge(c, todayStr);
    if (res.changed) anyChanged = true;
    return res.challenge;
  });
  return { evaluated, anyChanged };
}

export function useChallenges() {
  const [challenges, setChallenges] = useState<Challenge[]>([]);
  const [loaded, setLoaded] = useState(false);
  const cloudHydratedRef = useRef(false);
  const hydrationPromiseRef = useRef<Promise<Challenge[] | null> | null>(null);
  const challengesRef = useRef<Challenge[]>([]);

  const persist = useCallback((updated: Challenge[]) => {
    challengesRef.current = updated;
    saveChallenges(updated);
  }, []);

  useEffect(() => {
    let isMounted = true;
    queueMicrotask(() => {
      if (!isMounted) return;
      const stored = getChallenges();
      const { evaluated, anyChanged } = evaluateChallengeList(stored);
      challengesRef.current = evaluated;
      setChallenges(evaluated);
      if (anyChanged) saveChallenges(evaluated);
      setLoaded(true);
    });

    const p = hydrateFromCloud()
      .then((cloudData) => {
        cloudHydratedRef.current = true;
        if (cloudData && Array.isArray(cloudData.challenges)) {
          const { evaluated, anyChanged } = evaluateChallengeList(cloudData.challenges);
          challengesRef.current = evaluated;
          if (isMounted) setChallenges(evaluated);
          if (anyChanged) saveChallenges(evaluated);
          return evaluated;
        }
        return null;
      })
      .catch(() => {
        cloudHydratedRef.current = true;
        return null;
      });
    hydrationPromiseRef.current = p;

    return () => {
      isMounted = false;
    };
  }, []);

  const addChallenge = useCallback(
    async (data: {
      title: string;
      description: string;
      category: HabitCategory;
      durationDays: number;
      startDate?: string;
      color: string;
      emoji: string;
      targetHabitId?: string;
      dailyTarget?: number;
      dailyUnit?: string;
    }) => {
      const now = new Date().toISOString();
      const todayStr = getToday();
      const resolvedStartDate = data.startDate || todayStr;
      const newChallenge: Challenge = {
        ...data,
        id: generateId(),
        baseDurationDays: data.durationDays,
        startDate: resolvedStartDate,
        currentDay: 1,
        checkins: {},
        dayLogs: {},
        status: 'active',
        createdAt: now,
        strictMode: true,
        strictArmedDate: todayStr,
        excusesMax: 2,
        excusesUsed: 0,
        debtDays: 0,
        penaltyDays: 0,
        resetCount: 0,
        excusedDates: [],
      };

      // Ensure cloud hydration finishes before persisting so a fresh browser never overwrites existing challenges
      let baseList: Challenge[] | null = null;
      if (!cloudHydratedRef.current && hydrationPromiseRef.current) {
        baseList = await hydrationPromiseRef.current;
      }

      const source = baseList && baseList.length > 0 ? baseList : challengesRef.current;
      const deduped = source.filter((c) => c.id !== newChallenge.id);
      const next = [...deduped, newChallenge];
      persist(next);
      setChallenges(next);
    },
    [persist]
  );

  const logChallengeDay = useCallback(
    (challengeId: string, dayNumber: number, tier: ChallengeTier, percent: number) => {
      const todayStr = getUnlockTodayStr();
      setChallenges((prev) => {
        const next = prev.map((c) => {
          if (c.id !== challengeId) return c;
          const startDate = c.startDate || todayStr;
          const targetDate = addDaysLocal(startDate, dayNumber - 1);

          // Block logging future dates
          if (targetDate > todayStr) return c;

          const nowIso = new Date().toISOString();
          const key = `day-${dayNumber}`;
          const newCheckins = { ...c.checkins };
          const newDayLogs = { ...(c.dayLogs || {}) };

          const prevDebt = c.debtDays ?? 0;
          const is2xCompensation = (tier === '2X' || percent >= 180) && prevDebt > 0;

          let nextDebtDays = prevDebt;
          if (is2xCompensation) {
            // Find the earliest unlogged excused day inside the challenge window and recover it
            const excusedList = [...(c.excusedDates || [])].sort();
            let recoveredMissedDayNum: number | null = null;
            for (const excDate of excusedList) {
              const excDayNum = diffDaysLocal(startDate, excDate) + 1;
              if (
                excDayNum >= 1 &&
                excDayNum <= c.durationDays &&
                excDayNum !== dayNumber &&
                !newCheckins[`day-${excDayNum}`]
              ) {
                recoveredMissedDayNum = excDayNum;
                break;
              }
            }

            if (recoveredMissedDayNum !== null) {
              const recKey = `day-${recoveredMissedDayNum}`;
              const missedShare = Math.min(100, Math.round(percent / 2));
              const todayShare = Math.max(10, percent - missedShare);
              newCheckins[recKey] = true;
              newDayLogs[recKey] = {
                tier: 'A',
                percent: missedShare,
                loggedAt: nowIso,
              };
              newCheckins[key] = true;
              newDayLogs[key] = {
                tier: '2X',
                percent: todayShare,
                loggedAt: nowIso,
              };
              nextDebtDays = Math.max(0, prevDebt - 1);
            } else {
              newCheckins[key] = true;
              newDayLogs[key] = {
                tier,
                percent: Math.min(100, percent),
                loggedAt: nowIso,
              };
              nextDebtDays = Math.max(0, prevDebt - 1);
            }
          } else {
            newCheckins[key] = true;
            newDayLogs[key] = {
              tier: tier === '2X' ? 'A' : tier,
              percent: Math.min(100, percent),
              loggedAt: nowIso,
            };
          }

          const completedDays = Object.values(newCheckins).filter(Boolean).length;
          const isDone = completedDays >= c.durationDays && nextDebtDays === 0;

          return {
            ...c,
            checkins: newCheckins,
            dayLogs: newDayLogs,
            debtDays: nextDebtDays,
            lastPenaltyNotice:
              is2xCompensation && nextDebtDays === 0 ? undefined : c.lastPenaltyNotice,
            currentDay: Math.min(Math.max(1, dayNumber), c.durationDays),
            status: isDone ? ('completed' as const) : ('active' as const),
          };
        });
        persist(next);
        return next;
      });
    },
    [persist]
  );

  const clearChallengeDay = useCallback(
    (challengeId: string, dayNumber: number) => {
      const todayStr = getUnlockTodayStr();
      setChallenges((prev) => {
        const next = prev.map((c) => {
          if (c.id !== challengeId) return c;
          const startDate = c.startDate || todayStr;
          const targetDate = addDaysLocal(startDate, dayNumber - 1);
          if (targetDate > todayStr) return c;

          const key = `day-${dayNumber}`;
          const prevLog = c.dayLogs?.[key];
          const wasChecked = !!c.checkins?.[key];
          const newCheckins = { ...c.checkins, [key]: false };
          const newDayLogs = { ...(c.dayLogs || {}) };
          delete newDayLogs[key];

          let nextDebtDays = c.debtDays ?? 0;
          const excusedSet = new Set(c.excusedDates || []);
          if (wasChecked && (excusedSet.has(targetDate) || prevLog?.tier === '2X')) {
            // Count unlogged excused days to keep debtDays accurate
            const unloggedExcusedCount = Array.from(excusedSet).filter((excDate) => {
              const excDay = diffDaysLocal(startDate, excDate) + 1;
              return excDay >= 1 && excDay <= c.durationDays && !newCheckins[`day-${excDay}`];
            }).length;
            nextDebtDays = Math.max(nextDebtDays, unloggedExcusedCount);
          }

          return {
            ...c,
            checkins: newCheckins,
            dayLogs: newDayLogs,
            debtDays: nextDebtDays,
            currentDay: Math.min(Math.max(1, dayNumber), c.durationDays),
            status: 'active' as const,
          };
        });
        persist(next);
        return next;
      });
    },
    [persist]
  );

  const checkinDay = useCallback(
    (challengeId: string, dayNumber: number) => {
      const todayStr = getUnlockTodayStr();
      setChallenges((prev) => {
        const next = prev.map((c) => {
          if (c.id !== challengeId) return c;
          const targetDate = addDaysLocal(c.startDate || todayStr, dayNumber - 1);
          if (targetDate > todayStr) return c;
          const key = `day-${dayNumber}`;
          const nextChecked = !c.checkins[key];
          const newCheckins = { ...c.checkins, [key]: nextChecked };
          const newDayLogs = { ...(c.dayLogs || {}) };
          if (nextChecked) {
            newDayLogs[key] = { tier: 'A', percent: 100, loggedAt: new Date().toISOString() };
          } else {
            delete newDayLogs[key];
          }
          const completedDays = Object.values(newCheckins).filter(Boolean).length;
          const isDone = completedDays >= c.durationDays && (c.debtDays ?? 0) === 0;
          return {
            ...c,
            checkins: newCheckins,
            dayLogs: newDayLogs,
            currentDay: Math.min(Math.max(1, dayNumber), c.durationDays),
            status: isDone ? ('completed' as const) : ('active' as const),
          };
        });
        persist(next);
        return next;
      });
    },
    [persist]
  );

  const enableStrictMode = useCallback(
    (challengeId: string) => {
      const todayStr = getToday();
      setChallenges((prev) => {
        const next = prev.map((c) =>
          c.id === challengeId
            ? {
                ...c,
                strictMode: true,
                strictArmedDate: todayStr,
                excusesMax: c.excusesMax ?? 2,
                excusesUsed: c.excusesUsed ?? 0,
                debtDays: c.debtDays ?? 0,
                penaltyDays: c.penaltyDays ?? 0,
                resetCount: c.resetCount ?? 0,
                excusedDates: c.excusedDates ?? [],
              }
            : c
        );
        persist(next);
        return next;
      });
    },
    [persist]
  );

  const dismissNotice = useCallback(
    (challengeId: string) => {
      setChallenges((prev) => {
        const next = prev.map((c) =>
          c.id === challengeId ? { ...c, lastPenaltyNotice: undefined } : c
        );
        persist(next);
        return next;
      });
    },
    [persist]
  );

  const deleteChallenge = useCallback(
    (id: string) => {
      setChallenges((prev) => {
        const next = prev.filter((c) => c.id !== id);
        persist(next);
        return next;
      });
    },
    [persist]
  );

  const updateChallenge = useCallback(
    (id: string, partial: Partial<Challenge>) => {
      setChallenges((prev) => {
        const next = prev.map((c) => {
          if (c.id !== id) return c;
          const updated: Challenge = { ...c, ...partial };
          if (partial.startDate && partial.startDate !== c.startDate) {
            updated.lastStrictCheckedDate = undefined;
            if (!updated.strictArmedDate || partial.startDate > updated.strictArmedDate) {
              updated.strictArmedDate = partial.startDate;
            }
          }
          return updated;
        });
        persist(next);
        return next;
      });
    },
    [persist]
  );

  return {
    challenges,
    loaded,
    addChallenge,
    logChallengeDay,
    clearChallengeDay,
    checkinDay,
    enableStrictMode,
    dismissNotice,
    deleteChallenge,
    updateChallenge,
  };
}
