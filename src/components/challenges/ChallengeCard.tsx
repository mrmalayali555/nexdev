'use client';

import { useState, useMemo } from 'react';
import { motion } from 'framer-motion';
import { Challenge } from '@/lib/types';
import { formatDate, getToday } from '@/lib/utils';
import { Check, Flame, Trophy, Calendar, Trash2, Edit2 } from 'lucide-react';
import { triggerHaptic } from '@/lib/haptics';

interface ChallengeCardProps {
  challenge: Challenge;
  onCheckinDay: (challengeId: string, dayNumber: number) => void;
  onDelete: (challengeId: string) => void;
  onUpdateStartDate?: (challengeId: string, startDate: string) => void;
}

function parseLocalDate(dateStr: string): Date {
  const parts = (dateStr || '').split('-').map(Number);
  if (parts.length === 3 && parts.every(Number.isFinite)) {
    return new Date(parts[0], parts[1] - 1, parts[2]);
  }
  const now = new Date();
  return new Date(now.getFullYear(), now.getMonth(), now.getDate());
}

const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

export default function ChallengeCard({
  challenge,
  onCheckinDay,
  onDelete,
  onUpdateStartDate,
}: ChallengeCardProps) {
  const [editingStart, setEditingStart] = useState(false);
  const [draftStartDate, setDraftStartDate] = useState(challenge.startDate || getToday());

  const completedDays = Object.values(challenge.checkins || {}).filter(Boolean).length;
  const progressPercent = Math.min(
    100,
    Math.round((completedDays / challenge.durationDays) * 100)
  );
  const isCompleted = progressPercent === 100 || challenge.status === 'completed';

  const handleDayClick = (dayNumber: number) => {
    triggerHaptic('light');
    onCheckinDay(challenge.id, dayNumber);
  };

  const todayStr = getToday();

  const { leadingEmptyCount, calendarDays, startLabel, endLabel } = useMemo(() => {
    const startObj = parseLocalDate(challenge.startDate || todayStr);
    // Align Monday = 0 .. Sunday = 6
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

  return (
    <motion.div
      initial={{ opacity: 0, y: 15 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, scale: 0.95 }}
      className={`relative overflow-hidden rounded-3xl p-5 sm:p-6 bg-[#0c111d]/90 border transition-all ${
        isCompleted
          ? 'border-emerald-500/30 bg-gradient-to-br from-emerald-950/20 to-gray-950'
          : 'border-white/10 hover:border-purple-500/30'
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
                {challenge.durationDays}-Day Challenge
              </span>
            </div>
            {challenge.description && (
              <p className="text-xs text-gray-400 mt-1 line-clamp-2">
                {challenge.description}
              </p>
            )}
          </div>
        </div>

        {/* Delete action */}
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

      {/* Start → End Calendar Range Bar (with inline Start Date editor) */}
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
      </div>

      {/* Progress Metric Bar */}
      <div className="mb-4">
        <div className="flex items-center justify-between text-xs mb-1.5">
          <span className="text-gray-400 font-medium flex items-center gap-1.5">
            <Flame size={14} className="text-amber-400" />
            <span>Progress: {completedDays} / {challenge.durationDays} days</span>
          </span>
          <span className="font-bold text-purple-300">{progressPercent}%</span>
        </div>
        <div className="w-full h-2 rounded-full bg-white/5 overflow-hidden">
          <motion.div
            initial={{ width: 0 }}
            animate={{ width: `${progressPercent}%` }}
            transition={{ duration: 0.8, ease: 'easeOut' }}
            className="h-full rounded-full"
            style={{
              backgroundColor: isCompleted ? '#10b981' : challenge.color,
            }}
          />
        </div>
      </div>

      {/* Interactive Calendar Check-in Grid */}
      <div>
        <div className="flex items-center justify-between mb-2">
          <span className="text-[11px] font-semibold text-gray-400 uppercase tracking-wider">
            Challenge Calendar (Tap Date to Mark)
          </span>
          {isCompleted && (
            <span className="text-xs font-bold text-emerald-400 flex items-center gap-1">
              <Trophy size={13} /> Completed!
            </span>
          )}
        </div>

        <div className="p-2.5 rounded-2xl bg-black/30 border border-white/5">
          {/* Weekday Headers */}
          <div className="grid grid-cols-7 gap-1.5 mb-1.5 text-center">
            {WEEKDAYS.map((wd) => (
              <span key={wd} className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                {wd}
              </span>
            ))}
          </div>

          {/* Calendar Cells */}
          <div className="grid grid-cols-7 gap-1.5 max-h-72 overflow-y-auto no-scrollbar pr-0.5">
            {Array.from({ length: leadingEmptyCount }).map((_, idx) => (
              <div key={`empty-${idx}`} className="h-11 sm:h-12 rounded-xl bg-white/[0.015]" />
            ))}

            {calendarDays.map((d) => {
              const isChecked = !!challenge.checkins?.[`day-${d.dayNum}`];
              const isToday = d.dateStr === todayStr;
              const isPast = d.dateStr < todayStr;

              return (
                <button
                  key={d.dayNum}
                  type="button"
                  onClick={() => handleDayClick(d.dayNum)}
                  className={`relative h-11 sm:h-12 rounded-xl flex flex-col items-center justify-center transition-all active:scale-90 border ${
                    isChecked
                      ? 'bg-gradient-to-tr from-emerald-500 to-teal-400 text-white border-emerald-400/50 shadow-md shadow-emerald-500/20'
                      : isToday
                      ? 'bg-purple-500/25 text-purple-100 border-2 border-purple-400 shadow-sm shadow-purple-500/20'
                      : isPast
                      ? 'bg-white/[0.04] text-gray-300 border-white/10 hover:bg-white/10'
                      : 'bg-white/[0.02] text-gray-500 border-white/5 hover:bg-white/[0.07] hover:text-gray-300'
                  }`}
                  title={`Day ${d.dayNum} (${d.fullDateLabel}): ${isChecked ? 'Completed' : 'Pending'}`}
                >
                  {d.showMonth ? (
                    <span
                      className={`text-[8px] font-bold uppercase leading-none ${
                        isChecked ? 'text-emerald-50' : isToday ? 'text-purple-300' : 'text-purple-400'
                      }`}
                    >
                      {d.monthShort}
                    </span>
                  ) : (
                    <span
                      className={`text-[8px] font-mono leading-none ${
                        isChecked ? 'text-emerald-100/90' : 'text-slate-500'
                      }`}
                    >
                      D{d.dayNum}
                    </span>
                  )}

                  <span className="text-xs sm:text-sm font-bold leading-tight mt-0.5 flex items-center gap-0.5">
                    {isChecked ? <Check size={13} className="stroke-[3]" /> : d.dayOfMonth}
                  </span>

                  {isToday && !isChecked && (
                    <span className="absolute top-1 right-1 w-1.5 h-1.5 rounded-full bg-purple-300 animate-pulse" />
                  )}
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </motion.div>
  );
}
