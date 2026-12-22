'use client';

import { useState, useEffect, useCallback } from 'react';
import { Challenge, ChallengeTier, HabitCategory } from '@/lib/types';
import { getChallenges, saveChallenges, hydrateFromCloud } from '@/lib/storage';
import { generateId, getToday } from '@/lib/utils';
import { evaluateStrictChallenge } from '@/lib/challengeEngine';

function evaluateChallengeList(list: Challenge[]): {
  evaluated: Challenge[];
  anyChanged: boolean;
} {
  const todayStr = getToday();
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

  const persist = useCallback((updated: Challenge[]) => {
    saveChallenges(updated);
  }, []);

  useEffect(() => {
    let isMounted = true;
    queueMicrotask(() => {
      if (!isMounted) return;
      const stored = getChallenges();
      const { evaluated, anyChanged } = evaluateChallengeList(stored);
      setChallenges(evaluated);
      if (anyChanged) saveChallenges(evaluated);
      setLoaded(true);
    });

    hydrateFromCloud().then((cloudData) => {
      if (isMounted && cloudData && Array.isArray(cloudData.challenges)) {
        const { evaluated, anyChanged } = evaluateChallengeList(cloudData.challenges);
        setChallenges(evaluated);
        if (anyChanged) saveChallenges(evaluated);
      }
    });

    return () => {
      isMounted = false;
    };
  }, []);

  const addChallenge = useCallback(
    (data: {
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
      setChallenges((prev) => {
        const next = [...prev, newChallenge];
        persist(next);
        return next;
      });
    },
    [persist]
  );

  const logChallengeDay = useCallback(
    (challengeId: string, dayNumber: number, tier: ChallengeTier, percent: number) => {
      setChallenges((prev) => {
        const next = prev.map((c) => {
          if (c.id !== challengeId) return c;
          const key = `day-${dayNumber}`;
          const newCheckins = { ...c.checkins, [key]: true };
          const newDayLogs = {
            ...(c.dayLogs || {}),
            [key]: {
              tier,
              percent,
              loggedAt: new Date().toISOString(),
            },
          };

          const completedDays = Object.values(newCheckins).filter(Boolean).length;
          const prevDebt = c.debtDays ?? 0;
          const clearedDebt = (tier === '2X' || percent >= 180) && prevDebt > 0;
          const nextDebtDays = clearedDebt ? prevDebt - 1 : prevDebt;
          const isDone = completedDays >= c.durationDays && nextDebtDays === 0;

          return {
            ...c,
            checkins: newCheckins,
            dayLogs: newDayLogs,
            debtDays: nextDebtDays,
            lastPenaltyNotice: clearedDebt && nextDebtDays === 0 ? undefined : c.lastPenaltyNotice,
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
      setChallenges((prev) => {
        const next = prev.map((c) => {
          if (c.id !== challengeId) return c;
          const key = `day-${dayNumber}`;
          const newCheckins = { ...c.checkins, [key]: false };
          const newDayLogs = { ...(c.dayLogs || {}) };
          delete newDayLogs[key];
          return {
            ...c,
            checkins: newCheckins,
            dayLogs: newDayLogs,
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
      setChallenges((prev) => {
        const next = prev.map((c) => {
          if (c.id !== challengeId) return c;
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
        const next = prev.map((c) => (c.id === id ? { ...c, ...partial } : c));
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
