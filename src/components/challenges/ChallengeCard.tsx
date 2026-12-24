'use client';

import { useState, useMemo, useRef, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Challenge, ChallengeTier } from '@/lib/types';
import { formatDate } from '@/lib/utils';
import {
  TIER_CONFIG,
  computeChallengeMetrics,
  diffDaysLocal,
  getDayLog,
  getUnlockTodayStr,
  parseLocalDateStr,
} from '@/lib/challengeEngine';
import ChallengeTestTube from './ChallengeTestTube';
import TierPickerModal from './TierPickerModal';
import {
  AlertTriangle,
  Calendar,
  Edit2,
  Flame,
  Lock,
  Shield,
  ShieldAlert,
  Trash2,
  Trophy,
  X,
  Zap,
} from 'lucide-react';
import { triggerHaptic } from '@/lib/haptics';

interface ChallengeCardProps {
  challenge: Challenge;
  onLogDay: (challengeId: string, dayNumber: number, tier: ChallengeTier, percent: number) => void;
  onClearDay: (challengeId: string, dayNumber: number) => void;
  onDelete: (challengeId: string) => void;
  onUpdateStartDate?: (challengeId: string, startDate: string) => void;
  onEnableStrictMode?: (challengeId: string) => void;
  onDismissNotice?: (challengeId: string) => void;
}

const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

export default function ChallengeCard({
  challenge,
  onLogDay,
  onClearDay,
  onDelete,
  onUpdateStartDate,
  onEnableStrictMode,
  onDismissNotice,
}: ChallengeCardProps) {
  const [todayStr, setTodayStr] = useState(() => getUnlockTodayStr());
  const [editingStart, setEditingStart] = useState(false);
  const [draftStartDate, setDraftStartDate] = useState(challenge.startDate || todayStr);
  const [pickerDay, setPickerDay] = useState<number | null>(null);
  const [burstTick, setBurstTick] = useState(0);
  const [showBurst, setShowBurst] = useState(false);
  const [lastLoggedPercent, setLastLoggedPercent] = useState<number | null>(null);
  const burstTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    const interval = setInterval(() => {
      const next = getUnlockTodayStr();
      setTodayStr((prev) => (prev === next ? prev : next));
    }, 30_000);
    return () => {
      clearInterval(interval);
      if (burstTimerRef.current) clearTimeout(burstTimerRef.current);
    };
  }, []);

  const todayDayNum = diffDaysLocal(challenge.startDate || todayStr, todayStr) + 1;
  const canLogToday = todayDayNum >= 1 && todayDayNum <= challenge.durationDays;
  const metrics = useMemo(
    () => computeChallengeMetrics(challenge, todayStr),
    [challenge, todayStr]
  );

  const excusedSet = useMemo(() => new Set(challenge.excusedDates || []), [challenge.excusedDates]);

  const { leadingEmptyCount, calendarDays, startLabel, endLabel } = useMemo(() => {
    const startObj = parseLocalDateStr(challenge.startDate || todayStr);
    const offset = (startObj.getDay() + 6) % 7;

    const days = Array.from({ length: challenge.durationDays }, (_, i) => {
      const dayNum = i + 1;
      const dateObj = new Date(startObj);
      dateObj.setDate(startObj.getDate() + i);
      const dateStr = formatDate(dateObj);
      const monthShort = dateObj.toLocaleDateString('en-US', { month: 'short' });
      const showMonth = i === 0 || dateObj.getDate() === 1;
      return {
        dayNum,
        dateObj,
        dateStr,
        dayOfMonth: dateObj.getDate(),
        monthShort,
        showMonth,
        fullDateLabel: dateObj.toLocaleDateString('en-US', {
          weekday: 'short',
          month: 'short',
          day: 'numeric',
        }),
      };
    });

    const endObj = days[days.length - 1]?.dateObj || startObj;
    return {
      leadingEmptyCount: offset,
      calendarDays: days,
      startLabel: startObj.toLocaleDateString('en-US', { month: 'short', day: 'numeric' }),
      endLabel: endObj.toLocaleDateString('en-US', { month: 'short', day: 'numeric' }),
    };
  }, [challenge.startDate, challenge.durationDays, todayStr]);

  const handleSaveStartDate = (e: React.FormEvent) => {
    e.preventDefault();
    if (draftStartDate && onUpdateStartDate) {
      onUpdateStartDate(challenge.id, draftStartDate);
      triggerHaptic('success');
    }
    setEditingStart(false);
  };

  const selectedDayInfo =
    pickerDay !== null ? calendarDays.find((d) => d.dayNum === pickerDay) || null : null;

  const dayProgressPercent = Math.min(
    100,
    Math.round((metrics.completedDays / Math.max(1, challenge.durationDays)) * 100)
  );

  return (
    <>
      <motion.div
        layout
        initial={{ opacity: 0, y: 15 }}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.95 }}
        className={`relative overflow-hidden rounded-3xl p-4 sm:p-6 bg-[#0c111d]/90 border transition-all ${
          metrics.isCompleted
            ? 'border-emerald-500/40 bg-gradient-to-br from-emerald-950/25 via-[#0c111d] to-gray-950 shadow-emerald-500/10'
            : metrics.debtDays > 0
            ? 'border-amber-500/40 hover:border-amber-400/60'
            : 'border-white/10 hover:border-purple-500/35'
        } backdrop-blur-xl shadow-xl`}
      >
        {/* Top Header */}
        <div className="flex items-start justify-between gap-3 mb-3">
          <div className="flex items-center gap-3 min-w-0">
            <div
              className="w-11 h-11 rounded-2xl flex items-center justify-center text-xl shrink-0 shadow-lg"
              style={{
                backgroundColor: `${challenge.color}25`,
                border: `1px solid ${challenge.color}40`,
              }}
            >
              {challenge.emoji}
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <h3 className="text-base font-bold text-white leading-tight">
                  {challenge.title}
                </h3>
                <span
                  className="text-[10px] font-bold px-2 py-0.5 rounded-full uppercase tracking-wider"
                  style={{
                    backgroundColor: `${challenge.color}20`,
                    color: challenge.color,
                    border: `1px solid ${challenge.color}40`,
                  }}
                >
                  {challenge.durationDays}-Day Sprint
                </span>
                {metrics.penaltyDays > 0 && (
                  <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-rose-500/15 text-rose-300 border border-rose-500/30">
                    +{metrics.penaltyDays}d Penalty
                  </span>
                )}
              </div>
              {challenge.description && (
                <p className="text-xs text-gray-400 mt-1 line-clamp-2">
                  {challenge.description}
                </p>
              )}
              {challenge.dailyTarget && (
                <p className="text-[11px] text-slate-400 mt-0.5">
                  Daily Target:{' '}
                  <strong className="text-slate-200">
                    {challenge.dailyTarget} {challenge.dailyUnit || 'units'}
                  </strong>
                </p>
              )}
            </div>
          </div>

          <button
            type="button"
            onClick={() => onDelete(challenge.id)}
            className="text-gray-600 hover:text-red-400 p-1.5 rounded-lg hover:bg-white/5 transition-colors shrink-0"
            title="Delete challenge"
            aria-label="Delete challenge"
          >
            <Trash2 size={15} />
          </button>
        </div>

        {/* Date Range + Strict Streak & 2-Shield Status HUD */}
        <div className="mb-3.5 flex items-center justify-between gap-2 flex-wrap">
          {editingStart && onUpdateStartDate ? (
            <form onSubmit={handleSaveStartDate} className="flex items-center gap-1.5 flex-wrap">
              <input
                type="date"
                value={draftStartDate}
                onChange={(e) => setDraftStartDate(e.target.value)}
                required
                aria-label="Edit challenge start date"
                className="px-2.5 py-1 rounded-lg bg-white/10 border border-purple-500/40 text-xs text-white [color-scheme:dark] focus:outline-none"
              />
              <button
                type="submit"
                className="px-2.5 py-1 rounded-lg bg-purple-600 hover:bg-purple-500 text-white text-xs font-bold"
              >
                Save
              </button>
              <button
                type="button"
                onClick={() => {
                  setDraftStartDate(challenge.startDate || todayStr);
                  setEditingStart(false);
                }}
                className="px-2 py-1 rounded-lg bg-white/5 hover:bg-white/10 text-gray-400 text-xs"
              >
                Cancel
              </button>
            </form>
          ) : (
            <div className="flex items-center gap-2 text-[11px] text-slate-300 bg-white/[0.04] border border-white/10 px-2.5 py-1 rounded-xl">
              <Calendar size={12} className="text-purple-400 shrink-0" />
              <span>
                <strong className="text-white">{startLabel}</strong> → {endLabel}
              </span>
              {onUpdateStartDate && (
                <button
                  type="button"
                  onClick={() => {
                    setDraftStartDate(challenge.startDate || todayStr);
                    setEditingStart(true);
                  }}
                  className="ml-1 text-slate-400 hover:text-purple-300 transition-colors"
                  title="Change start date"
                  aria-label="Change start date"
                >
                  <Edit2 size={11} />
                </button>
              )}
            </div>
          )}

          {/* Streak + Excuse Shields */}
          <div className="flex items-center gap-1.5 flex-wrap">
            <span className="inline-flex items-center gap-1 text-[11px] font-bold px-2.5 py-1 rounded-xl bg-emerald-500/10 border border-emerald-500/25 text-emerald-300">
              <Flame size={12} className="text-amber-400" />
              {metrics.currentStreak}d Streak
            </span>

            {challenge.strictMode ? (
              <div
                className={`inline-flex items-center gap-1 text-[11px] font-bold px-2.5 py-1 rounded-xl border ${
                  metrics.excusesLeft === 0
                    ? 'bg-rose-500/15 border-rose-500/40 text-rose-300'
                    : metrics.excusesLeft === 1
                    ? 'bg-amber-500/15 border-amber-500/40 text-amber-300'
                    : 'bg-indigo-500/15 border-indigo-500/30 text-indigo-200'
                }`}
                title="Excuse Shields remaining before streak reset + penalty"
              >
                {Array.from({ length: metrics.excusesMax }).map((_, idx) => {
                  const intact = idx < metrics.excusesLeft;
                  return (
                    <Shield
                      key={idx}
                      size={11}
                      className={
                        intact
                          ? 'text-cyan-300 fill-cyan-400/30'
                          : 'text-slate-600 opacity-50'
                      }
                    />
                  );
                })}
                <span>
                  {metrics.excusesLeft}/{metrics.excusesMax} Shields
                </span>
              </div>
            ) : (
              onEnableStrictMode &&
              !metrics.isCompleted && (
                <button
                  type="button"
                  onClick={() => onEnableStrictMode(challenge.id)}
                  className="inline-flex items-center gap-1 text-[10px] font-bold px-2.5 py-1 rounded-xl bg-white/5 hover:bg-amber-500/15 border border-white/10 hover:border-amber-500/35 text-slate-300 hover:text-amber-200 transition-colors"
                >
                  <Shield size={11} /> Enable Strict Shields
                </button>
              )
            )}
          </div>
        </div>

        {/* Strict Shield / 2x Debt Warning Banner */}
        <AnimatePresence>
          {(metrics.debtDays > 0 || challenge.lastPenaltyNotice) && (
            <motion.div
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: 'auto' }}
              exit={{ opacity: 0, height: 0 }}
              className={`mb-3.5 p-3 rounded-2xl border flex items-start justify-between gap-2.5 text-xs ${
                metrics.debtDays > 0
                  ? 'bg-amber-500/15 border-amber-400/40 text-amber-100'
                  : 'bg-rose-500/15 border-rose-400/40 text-rose-100'
              }`}
            >
              <div className="flex items-start gap-2">
                {metrics.debtDays > 0 ? (
                  <ShieldAlert size={16} className="text-amber-300 shrink-0 mt-0.5 animate-pulse" />
                ) : (
                  <AlertTriangle size={16} className="text-rose-300 shrink-0 mt-0.5" />
                )}
                <div className="space-y-1">
                  <p className="font-semibold leading-snug">
                    {challenge.lastPenaltyNotice ||
                      `Shield Activated! Complete 2× (200%) effort today to clear ${metrics.debtDays} pending compensation day(s).`}
                  </p>
                  {metrics.debtDays > 0 && (
                    <div className="flex items-center gap-2 flex-wrap pt-0.5">
                      <span className="inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-full bg-amber-400/20 text-amber-200 border border-amber-400/30">
                        <Zap size={10} /> {metrics.debtDays} × 200% Compensation Owed
                      </span>
                      {canLogToday && (
                        <button
                          type="button"
                          onClick={() => {
                            triggerHaptic('light');
                            setPickerDay(todayDayNum);
                          }}
                          className="inline-flex items-center gap-1 text-[10px] font-extrabold px-2.5 py-0.5 rounded-full bg-amber-400 text-black hover:bg-amber-300 transition-colors"
                        >
                          ⚡ Do 2× Today
                        </button>
                      )}
                    </div>
                  )}
                </div>
              </div>
              {onDismissNotice && challenge.lastPenaltyNotice && (
                <button
                  type="button"
                  onClick={() => onDismissNotice(challenge.id)}
                  aria-label="Dismiss warning"
                  className="p-1 rounded-lg hover:bg-white/10 text-white/60 hover:text-white shrink-0"
                >
                  <X size={13} />
                </button>
              )}
            </motion.div>
          )}
        </AnimatePresence>

        {/* Progress Bar */}
        <div className="mb-4">
          <div className="flex items-center justify-between text-xs mb-1.5">
            <span className="text-gray-400 font-medium">
              Days Checked: <strong className="text-white">{metrics.completedDays}</strong> / {challenge.durationDays}
            </span>
            {metrics.isCompleted ? (
              <span className="text-xs font-bold text-emerald-400 flex items-center gap-1">
                <Trophy size={13} /> Completed!
              </span>
            ) : (
              <span className="font-bold text-purple-300">{dayProgressPercent}% Days</span>
            )}
          </div>
          <div className="w-full h-2 rounded-full bg-white/5 overflow-hidden">
            <motion.div
              initial={false}
              animate={{ width: `${dayProgressPercent}%` }}
              transition={{ duration: 0.6, ease: 'easeOut' }}
              className="h-full rounded-full"
              style={{
                backgroundColor: metrics.isCompleted ? '#10b981' : challenge.color,
              }}
            />
          </div>
        </div>

        {/* Main Body: Test Tube + Calendar Grid */}
        <div className="flex flex-col sm:flex-row gap-3.5 items-stretch">
          {/* Animated Test Tube */}
          <ChallengeTestTube
            fillPercent={metrics.tubeFillPercent}
            dominantTier={metrics.dominantTier}
            averageTierPercent={metrics.averageTierPercent}
            completedDays={metrics.completedDays}
            durationDays={challenge.durationDays}
            burstTick={burstTick}
            showBurst={showBurst}
            lastLoggedPercent={lastLoggedPercent}
          />

          {/* Interactive Calendar Check-in Grid */}
          <div className="flex-1 min-w-0 flex flex-col">
            <div className="flex items-center justify-between mb-1.5">
              <span className="text-[10px] font-semibold text-gray-400 uppercase tracking-wider">
                Calendar (Tap Date → Tier A/B/C/D)
              </span>
              <span className="text-[10px] text-slate-500">
                A 100% · B 50% · C 25% · D 10%
              </span>
            </div>

            <div className="p-2.5 rounded-2xl bg-black/30 border border-white/5 flex-1">
              <div className="grid grid-cols-7 gap-1.5 mb-1.5 text-center">
                {WEEKDAYS.map((wd) => (
                  <span key={wd} className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                    {wd}
                  </span>
                ))}
              </div>

              <div className="grid grid-cols-7 gap-1.5 max-h-72 overflow-y-auto no-scrollbar pr-0.5">
                {Array.from({ length: leadingEmptyCount }).map((_, idx) => (
                  <div key={`empty-${idx}`} className="h-12 rounded-xl bg-white/[0.015]" />
                ))}

                {calendarDays.map((d) => {
                  const log = getDayLog(challenge, d.dayNum);
                  const isExcused = excusedSet.has(d.dateStr);
                  const isToday = d.dateStr === todayStr;
                  const isPast = d.dateStr < todayStr;
                  const isFuture = d.dateStr > todayStr;
                  const tierMeta = log ? TIER_CONFIG[log.tier] : null;
                  const cellFillHeight = log ? Math.min(100, Math.max(12, log.percent)) : 0;

                  return (
                    <motion.button
                      key={d.dayNum}
                      type="button"
                      disabled={isFuture}
                      whileTap={isFuture ? undefined : { scale: 0.9 }}
                      onClick={() => {
                        if (isFuture) return;
                        triggerHaptic('light');
                        setPickerDay(d.dayNum);
                      }}
                      className={`relative overflow-hidden h-12 rounded-xl flex flex-col items-center justify-between p-1 transition-colors border ${
                        log
                          ? 'text-white'
                          : isExcused
                          ? 'bg-amber-500/15 text-amber-200 border-amber-400/50 hover:bg-amber-500/25'
                          : isToday
                          ? 'bg-purple-500/20 text-purple-100 border-2 border-purple-400 hover:bg-purple-500/30'
                          : isPast
                          ? 'bg-white/[0.04] text-gray-300 border-white/10 hover:bg-white/10'
                          : 'bg-white/[0.015] text-slate-600/75 border-white/[0.04] cursor-not-allowed opacity-60'
                      }`}
                      style={
                        log && tierMeta
                          ? { borderColor: `${tierMeta.color}80` }
                          : undefined
                      }
                      title={`Day ${d.dayNum} (${d.fullDateLabel}): ${
                        isFuture
                          ? `Locked — Unlocks 12:01 AM on ${d.fullDateLabel}`
                          : log
                          ? `Tier ${log.tier} (${log.percent}%)`
                          : isExcused
                          ? 'Shielded / Missed — Compensate 2× Today'
                          : 'Pending'
                      }`}
                    >
                      {/* Bottom-up mini test-tube liquid fill inside day cell */}
                      {log && tierMeta && (
                        <motion.div
                          initial={false}
                          animate={{ height: `${cellFillHeight}%` }}
                          transition={{ type: 'spring', stiffness: 120, damping: 16 }}
                          className="absolute inset-x-0 bottom-0 pointer-events-none"
                          style={{
                            background: `linear-gradient(to top, ${tierMeta.color}CC, ${tierMeta.color}66)`,
                          }}
                        />
                      )}

                      {/* Top row: Month/DayNum + Tier Pill */}
                      <div className="relative z-10 w-full flex items-center justify-between px-0.5 leading-none">
                        <span
                          className={`text-[7.5px] font-bold uppercase ${
                            log
                              ? 'text-white/90'
                              : isFuture
                              ? 'text-slate-600'
                              : d.showMonth
                              ? 'text-purple-400'
                              : 'text-slate-500'
                          }`}
                        >
                          {d.showMonth ? d.monthShort : `D${d.dayNum}`}
                        </span>
                        {log && tierMeta ? (
                          <span className="text-[8px] font-black px-1 rounded bg-black/40 text-white">
                            {tierMeta.shortLabel}
                          </span>
                        ) : isExcused ? (
                          <span className="text-[8px]" aria-label="Excused">
                            🛡️
                          </span>
                        ) : isFuture ? (
                          <Lock size={8} className="text-slate-600" aria-label="Locked future day" />
                        ) : null}
                      </div>

                      {/* Center Date Number */}
                      <span className="relative z-10 text-xs font-extrabold leading-none">
                        {d.dayOfMonth}
                      </span>

                      {/* Bottom micro % label or Today dot */}
                      <div className="relative z-10 h-2 flex items-center justify-center">
                        {log ? (
                          <span className="text-[7px] font-mono font-bold text-white/90 leading-none">
                            {log.percent}%
                          </span>
                        ) : isToday ? (
                          <span className="w-1.5 h-1.5 rounded-full bg-purple-300 animate-pulse" />
                        ) : null}
                      </div>
                    </motion.button>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      </motion.div>

      {/* Energy Tier Picker Modal */}
      {selectedDayInfo && selectedDayInfo.dateStr <= todayStr && (
        <TierPickerModal
          key={`${challenge.id}-${selectedDayInfo.dayNum}`}
          open={true}
          challenge={challenge}
          dayNum={selectedDayInfo.dayNum}
          dateLabel={selectedDayInfo.fullDateLabel}
          isToday={selectedDayInfo.dateStr === todayStr}
          isExcused={excusedSet.has(selectedDayInfo.dateStr)}
          existingLog={getDayLog(challenge, selectedDayInfo.dayNum)}
          debtDays={metrics.debtDays}
          canJumpToToday={canLogToday}
          onJumpToToday={() => setPickerDay(todayDayNum)}
          onSelect={(tier, percent) => {
            onLogDay(challenge.id, selectedDayInfo.dayNum, tier, percent);
            setLastLoggedPercent(percent);
            setBurstTick((t) => t + 1);
            setShowBurst(true);
            if (burstTimerRef.current) clearTimeout(burstTimerRef.current);
            burstTimerRef.current = setTimeout(() => setShowBurst(false), 1100);
          }}
          onClear={() => onClearDay(challenge.id, selectedDayInfo.dayNum)}
          onClose={() => setPickerDay(null)}
        />
      )}
    </>
  );
}
