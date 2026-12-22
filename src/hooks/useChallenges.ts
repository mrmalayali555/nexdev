'use client';

import { useState, useEffect, useCallback } from 'react';
import { Challenge, HabitCategory } from '@/lib/types';
import { getChallenges, saveChallenges, hydrateFromCloud } from '@/lib/storage';
import { generateId, getToday } from '@/lib/utils';

export function useChallenges() {
  const [challenges, setChallenges] = useState<Challenge[]>([]);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    let isMounted = true;
    queueMicrotask(() => {
      if (!isMounted) return;
      // 1. Initial local load
      const stored = getChallenges();
      setChallenges(stored);
      setLoaded(true);
    });

    // 2. Hydrate from live Supabase Postgres
    hydrateFromCloud().then((cloudData) => {
      if (isMounted && cloudData && Array.isArray(cloudData.challenges)) {
        setChallenges(cloudData.challenges);
      }
    });

    return () => {
      isMounted = false;
    };
  }, []);

  const persist = useCallback((updated: Challenge[]) => {
    saveChallenges(updated);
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
    }) => {
      const now = new Date().toISOString();
      const resolvedStartDate = data.startDate || getToday();
      const newChallenge: Challenge = {
        ...data,
        id: generateId(),
        startDate: resolvedStartDate,
        currentDay: 1,
        checkins: {},
        status: 'active',
        createdAt: now,
      };
      setChallenges((prev) => {
        const next = [...prev, newChallenge];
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
          const newCheckins = { ...c.checkins, [key]: !c.checkins[key] };
          const completedDays = Object.values(newCheckins).filter(Boolean).length;
          const isDone = completedDays >= c.durationDays;
          return {
            ...c,
            checkins: newCheckins,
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
    checkinDay,
    deleteChallenge,
    updateChallenge,
  };
}
