'use client';

import { useState, useEffect, useRef } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useHabits } from '@/hooks/useHabits';
import { useChallenges } from '@/hooks/useChallenges';
import HabitCard from '@/components/habits/HabitCard';
import HeatMap from '@/components/habits/HeatMap';
import ChallengeCard from '@/components/challenges/ChallengeCard';
import Button from '@/components/ui/Button';
import GlassCard from '@/components/ui/GlassCard';
import Confetti from '@/components/ui/Confetti';
import { Habit, HabitCategory, HABIT_CATEGORIES, ChallengeTier } from '@/lib/types';
import { getToday } from '@/lib/utils';
import { computeChallengeMetrics } from '@/lib/challengeEngine';
import { Plus, Sparkles, Calendar, Zap, Filter, Flame, Trophy, ChevronDown } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { triggerHaptic } from '@/lib/haptics';

export default function HabitsPage() {
  const router = useRouter();
  const { habits, loaded: habitsLoaded, updateHabit, deleteHabit, toggleCompletion } = useHabits();
  const {
    challenges,
    loaded: challengesLoaded,
    logChallengeDay,
    clearChallengeDay,
    enableStrictMode,
    dismissNotice,
    deleteChallenge,
    updateChallenge,
  } = useChallenges();

  const [activeTab, setActiveTab] = useState<'habits' | 'challenges'>('habits');
  const [challengeFilter, setChallengeFilter] = useState<'all' | 'active' | 'completed'>('all');
  const [showCompletedVault, setShowCompletedVault] = useState(true);
  const [selectedCategory, setSelectedCategory] = useState<string>('All');
  const [selectedFrequency, setSelectedFrequency] = useState<'all' | 'daily' | 'weekly'>('all');
  const [selectedHeatmapHabitId, setSelectedHeatmapHabitId] = useState<string | null>(null);
  const [confettiTrigger, setConfettiTrigger] = useState(false);
  const confettiTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get('tab') === 'challenges') {
      queueMicrotask(() => setActiveTab('challenges'));
    }
    return () => {
      if (confettiTimerRef.current) clearTimeout(confettiTimerRef.current);
    };
  }, []);

  const loaded = habitsLoaded && challengesLoaded;

  if (!loaded) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <div className="w-10 h-10 border-4 border-purple-500/20 border-t-purple-500 rounded-full animate-spin" />
      </div>
    );
  }

  const handleHabitToggle = (id: string) => {
    toggleCompletion(id);
    const habit = habits.find((h) => h.id === id);
    const today = getToday();
    if (habit && !habit.completions[today]) {
      setConfettiTrigger(true);
      if (confettiTimerRef.current) clearTimeout(confettiTimerRef.current);
      confettiTimerRef.current = setTimeout(() => setConfettiTrigger(false), 2000);
    }
  };

  const handleChallengeLogDay = (
    challengeId: string,
    dayNumber: number,
    tier: ChallengeTier,
    percent: number
  ) => {
    logChallengeDay(challengeId, dayNumber, tier, percent);
    if (tier === 'A' || tier === '2X' || percent >= 80) {
      setConfettiTrigger(true);
      if (confettiTimerRef.current) clearTimeout(confettiTimerRef.current);
      confettiTimerRef.current = setTimeout(() => setConfettiTrigger(false), 2000);
    }
  };

  const todayStr = getToday();
  const activeChallenges = challenges.filter(
    (c) => !computeChallengeMetrics(c, todayStr).isCompleted
  );
  const completedChallenges = challenges.filter(
    (c) => computeChallengeMetrics(c, todayStr).isCompleted
  );

  const filteredHabits = habits.filter((habit) => {
    const matchCategory = selectedCategory === 'All' || habit.category === selectedCategory;
    const matchFrequency = selectedFrequency === 'all' || habit.frequency === selectedFrequency;
    return matchCategory && matchFrequency;
  });

  const heatmapHabit = habits.find((h) => h.id === selectedHeatmapHabitId) || habits[0];

  return (
    <div className="space-y-6 sm:space-y-10 pb-28 sm:pb-12">
      <Confetti trigger={confettiTrigger} />

      {/* Header */}
      <div className="flex items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-white tracking-tight flex items-center gap-2">
            <span>Habits & Challenges</span>
            <span className="text-xs px-2.5 py-0.5 rounded-full bg-purple-500/20 text-purple-300 font-bold border border-purple-500/30">
              {habits.length} {habits.length === 1 ? 'habit' : 'habits'}
            </span>
          </h1>
          <p className="text-xs sm:text-sm text-gray-400 mt-1">
            Build atomic daily routines and conquer 21/66-day transformation sprints.
          </p>
        </div>

        <div className="flex items-center gap-2">
          {activeTab === 'habits' ? (
            <Link
              href="/habits/new"
              onClick={() => triggerHaptic('light')}
              className="inline-flex items-center justify-center gap-2 px-4 py-2 rounded-2xl bg-gradient-to-r from-purple-600 via-indigo-600 to-blue-600 hover:brightness-110 active:scale-95 text-white font-bold text-xs sm:text-sm shadow-lg shadow-purple-600/30 transition-all shrink-0"
            >
              <Plus size={16} />
              <span className="hidden xs:inline">New Habit</span>
              <span className="xs:hidden">Habit</span>
            </Link>
          ) : (
            <Link
              href="/challenges/new"
              onClick={() => triggerHaptic('light')}
              className="inline-flex items-center justify-center gap-2 px-4 py-2 rounded-2xl bg-gradient-to-r from-amber-500 to-orange-600 hover:brightness-110 active:scale-95 text-white font-bold text-xs sm:text-sm shadow-lg shadow-amber-500/30 transition-all shrink-0"
            >
              <Zap size={16} />
              <span className="hidden xs:inline">New Challenge</span>
              <span className="xs:hidden">Challenge</span>
            </Link>
          )}
        </div>
      </div>

      {/* Segmented View Switcher: Habits vs Challenges */}
      <div className="flex items-center gap-2 p-1.5 rounded-2xl bg-white/[0.04] border border-white/10 w-fit">
        <button
          onClick={() => {
            triggerHaptic('light');
            setActiveTab('habits');
          }}
          className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition-all ${
            activeTab === 'habits'
              ? 'bg-gradient-to-r from-purple-600 to-indigo-600 text-white shadow-md shadow-purple-600/20'
              : 'text-gray-400 hover:text-white'
          }`}
        >
          <Flame size={14} className={activeTab === 'habits' ? 'text-amber-400' : ''} />
          <span>Daily Habits ({habits.length})</span>
        </button>

        <button
          onClick={() => {
            triggerHaptic('light');
            setActiveTab('challenges');
          }}
          className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition-all ${
            activeTab === 'challenges'
              ? 'bg-gradient-to-r from-purple-600 to-indigo-600 text-white shadow-md shadow-purple-600/20'
              : 'text-gray-400 hover:text-white'
          }`}
        >
          <Trophy size={14} className={activeTab === 'challenges' ? 'text-amber-400' : ''} />
          <span>Sprints & Challenges ({challenges.length})</span>
        </button>
      </div>

      {/* VIEW 1: DATABASE-BACKED HABITS */}
      {activeTab === 'habits' && (
        <div className="space-y-6">
          {/* Filter Bar */}
          <div className="space-y-3">
            <div className="overflow-x-auto no-scrollbar flex items-center gap-2 pb-1 -mx-4 px-4 sm:mx-0 sm:px-0 touch-pan-x">
              <button
                onClick={() => setSelectedCategory('All')}
                className={`px-3.5 py-1.5 rounded-full text-xs font-semibold shrink-0 transition-all ${
                  selectedCategory === 'All'
                    ? 'bg-gradient-to-r from-purple-600 to-indigo-600 text-white shadow-md shadow-purple-600/20'
                    : 'bg-white/[0.04] text-gray-400 hover:text-white border border-white/5'
                }`}
              >
                All Categories
              </button>
              {HABIT_CATEGORIES.map((cat) => (
                <button
                  key={cat.name}
                  onClick={() => setSelectedCategory(cat.name)}
                  className={`px-3.5 py-1.5 rounded-full text-xs font-semibold shrink-0 transition-all flex items-center gap-1.5 ${
                    selectedCategory === cat.name
                      ? 'bg-gradient-to-r from-purple-600 to-indigo-600 text-white shadow-md shadow-purple-600/20'
                      : 'bg-white/[0.04] text-gray-400 hover:text-white border border-white/5'
                  }`}
                >
                  <span>{cat.emoji}</span>
                  <span>{cat.name}</span>
                </button>
              ))}
            </div>

            <div className="flex items-center justify-between">
              <div className="flex items-center gap-1 bg-white/[0.04] p-1 rounded-xl border border-white/5">
                {(['all', 'daily', 'weekly'] as const).map((freq) => (
                  <button
                    key={freq}
                    onClick={() => setSelectedFrequency(freq)}
                    className={`px-3 py-1 rounded-lg text-xs font-medium transition-all ${
                      selectedFrequency === freq
                        ? 'bg-purple-500/30 text-purple-200 font-semibold shadow-sm'
                        : 'text-gray-400 hover:text-white'
                    }`}
                  >
                    {freq.charAt(0).toUpperCase() + freq.slice(1)}
                  </button>
                ))}
              </div>

              <span className="text-xs text-gray-500 font-medium">
                {filteredHabits.length} {filteredHabits.length === 1 ? 'habit' : 'habits'}
              </span>
            </div>
          </div>

          {/* Habit Cards List */}
          {filteredHabits.length === 0 ? (
            <GlassCard>
              <div className="text-center py-12 px-4">
                <Filter size={32} className="text-gray-600 mx-auto mb-2" />
                <h3 className="text-base font-semibold text-white">No habits found</h3>
                <p className="text-xs text-gray-400 mt-1">Add your own habits directly into your Supabase database.</p>
                <Link
                  href="/habits/new"
                  onClick={() => triggerHaptic('light')}
                  className="mt-4 inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-purple-600 text-white text-xs font-bold"
                >
                  <Plus size={14} /> Add Habit
                </Link>
              </div>
            </GlassCard>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              <AnimatePresence mode="popLayout">
                {filteredHabits.map((habit) => (
                  <HabitCard
                    key={habit.id}
                    habit={habit}
                    onToggle={handleHabitToggle}
                    onEdit={(h) => router.push(`/habits/edit?id=${h.id}`)}
                    onDelete={deleteHabit}
                  />
                ))}
              </AnimatePresence>
            </div>
          )}

          {/* Habit History Heatmap Viewer */}
          {habits.length > 0 && (
            <GlassCard delay={0.2}>
              <div className="p-5 sm:p-7">
                <div className="flex items-center justify-between gap-3 mb-4 flex-wrap">
                  <div className="flex items-center gap-2">
                    <Calendar size={18} className="text-purple-400" />
                    <h3 className="text-sm font-bold text-white">Annual Consistency Heatmap</h3>
                  </div>
                  <div className="flex items-center gap-2">
                    <select
                      value={heatmapHabit?.id || ''}
                      onChange={(e) => setSelectedHeatmapHabitId(e.target.value)}
                      className="bg-white/10 border border-white/15 rounded-xl px-3 py-1.5 text-xs text-white focus:outline-none focus:border-purple-500"
                    >
                      {habits.map((h) => (
                        <option key={h.id} value={h.id} className="bg-gray-950 text-white">
                          {h.emoji} {h.name}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                {heatmapHabit && <HeatMap habit={heatmapHabit} />}
              </div>
            </GlassCard>
          )}
        </div>
      )}

      {/* VIEW 2: DATABASE-BACKED CHALLENGES */}
      {activeTab === 'challenges' && (
        <div className="space-y-6">
          <div className="rounded-3xl p-5 sm:p-7 bg-gradient-to-r from-purple-950/40 via-indigo-950/30 to-blue-950/40 border border-purple-500/20 backdrop-blur-xl">
            <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
              <div className="flex items-start gap-3.5">
                <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-amber-400 to-orange-500 flex items-center justify-center shrink-0 shadow-lg shadow-orange-500/20">
                  <Zap size={22} className="text-white fill-white" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-white">
                    21 & 66 Day Habit Transformation Challenges
                  </h3>
                  <p className="text-xs text-gray-300 mt-1 max-w-xl leading-relaxed">
                    Build rock-solid consistency day by day. Tap any day number below to record your streak completion!
                  </p>
                </div>
              </div>
              <Link
                href="/challenges/new"
                onClick={() => triggerHaptic('light')}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-600 text-black font-bold text-xs shadow-md shrink-0 transition-colors"
              >
                <Plus size={14} /> Custom Challenge
              </Link>
            </div>
          </div>

          {challenges.length === 0 ? (
            <GlassCard>
              <div className="text-center py-12 px-4">
                <Trophy size={32} className="text-gray-600 mx-auto mb-2" />
                <h3 className="text-base font-semibold text-white">No active challenges</h3>
                <p className="text-xs text-gray-400 mt-1">Start a 21-day or 66-day sprint to transform your habits.</p>
                <Link
                  href="/challenges/new"
                  onClick={() => triggerHaptic('light')}
                  className="mt-4 inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-amber-500 text-black text-xs font-bold"
                >
                  <Plus size={14} /> Start Challenge
                </Link>
              </div>
            </GlassCard>
          ) : (
            <div className="space-y-6">
              {/* Filter Pills: All / Active / Completed */}
              <div className="flex items-center justify-between flex-wrap gap-2">
                <div className="flex items-center gap-1 bg-white/[0.04] p-1 rounded-xl border border-white/10">
                  {(
                    [
                      { id: 'all', label: `All (${challenges.length})` },
                      { id: 'active', label: `Active (${activeChallenges.length})` },
                      { id: 'completed', label: `Completed (${completedChallenges.length})` },
                    ] as const
                  ).map((f) => (
                    <button
                      key={f.id}
                      type="button"
                      onClick={() => setChallengeFilter(f.id)}
                      className={`px-3 py-1 rounded-lg text-xs font-semibold transition-all ${
                        challengeFilter === f.id
                          ? 'bg-purple-500/30 text-purple-200 shadow-sm'
                          : 'text-gray-400 hover:text-white'
                      }`}
                    >
                      {f.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Active Challenges */}
              {(challengeFilter === 'all' || challengeFilter === 'active') && (
                <div className="space-y-3">
                  {activeChallenges.length === 0 ? (
                    <GlassCard>
                      <div className="text-center py-8 px-4 text-xs text-gray-400">
                        All current challenges are completed! Launch a new sprint whenever ready.
                      </div>
                    </GlassCard>
                  ) : (
                    <div className="grid grid-cols-1 xl:grid-cols-2 gap-4 sm:gap-6">
                      <AnimatePresence mode="popLayout">
                        {activeChallenges.map((challenge) => (
                          <ChallengeCard
                            key={challenge.id}
                            challenge={challenge}
                            onLogDay={handleChallengeLogDay}
                            onClearDay={clearChallengeDay}
                            onDelete={deleteChallenge}
                            onUpdateStartDate={(id, startDate) => updateChallenge(id, { startDate })}
                            onEnableStrictMode={enableStrictMode}
                            onDismissNotice={dismissNotice}
                          />
                        ))}
                      </AnimatePresence>
                    </div>
                  )}
                </div>
              )}

              {/* Completed Challenges Trophy Vault */}
              {completedChallenges.length > 0 &&
                (challengeFilter === 'all' || challengeFilter === 'completed') && (
                  <div className="space-y-3 pt-2 border-t border-white/10">
                    <button
                      type="button"
                      onClick={() => setShowCompletedVault((v) => !v)}
                      className="w-full flex items-center justify-between px-4 py-2.5 rounded-2xl bg-emerald-500/10 border border-emerald-500/25 text-left hover:bg-emerald-500/15 transition-colors"
                    >
                      <div className="flex items-center gap-2">
                        <Trophy size={16} className="text-emerald-400" />
                        <span className="text-xs sm:text-sm font-bold text-emerald-200">
                          Completed Challenges Trophy Vault ({completedChallenges.length})
                        </span>
                      </div>
                      <ChevronDown
                        size={16}
                        className={`text-emerald-300 transition-transform ${
                          showCompletedVault || challengeFilter === 'completed' ? 'rotate-180' : ''
                        }`}
                      />
                    </button>

                    {(showCompletedVault || challengeFilter === 'completed') && (
                      <div className="grid grid-cols-1 xl:grid-cols-2 gap-4 sm:gap-6">
                        <AnimatePresence mode="popLayout">
                          {completedChallenges.map((challenge) => (
                            <ChallengeCard
                              key={challenge.id}
                              challenge={challenge}
                              onLogDay={handleChallengeLogDay}
                              onClearDay={clearChallengeDay}
                              onDelete={deleteChallenge}
                              onUpdateStartDate={(id, startDate) => updateChallenge(id, { startDate })}
                              onEnableStrictMode={enableStrictMode}
                              onDismissNotice={dismissNotice}
                            />
                          ))}
                        </AnimatePresence>
                      </div>
                    )}
                  </div>
                )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
