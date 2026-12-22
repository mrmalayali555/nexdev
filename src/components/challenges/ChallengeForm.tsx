'use client';

import { useState, useMemo } from 'react';
import Button from '@/components/ui/Button';
import { HabitCategory, HABIT_CATEGORIES } from '@/lib/types';
import { formatDate, getToday } from '@/lib/utils';
import { CalendarDays, Shield, Target } from 'lucide-react';
import { calculateTargetUnits } from '@/lib/challengeEngine';

interface ChallengeFormProps {
  onSubmit: (data: {
    title: string;
    description: string;
    category: HabitCategory;
    durationDays: number;
    startDate: string;
    color: string;
    emoji: string;
    dailyTarget?: number;
    dailyUnit?: string;
  }) => void;
  onCancel: () => void;
}

const PRESET_DURATIONS = [
  { days: 21, label: '21 Days', desc: 'Neural Genesis' },
  { days: 30, label: '30 Days', desc: 'Monthly Sprint' },
  { days: 66, label: '66 Days', desc: 'Habit Automation' },
  { days: 75, label: '75 Hard', desc: 'Mental Toughness' },
];

const EMOJIS = ['⚡', '🔥', '🧬', '🧘', '💪', '📚', '🎯', '🚀', '💎', '🏃', '💧', '🧠'];

function addDaysToDateStr(dateStr: string, offsetDays: number): Date | null {
  const parts = dateStr.split('-').map(Number);
  if (parts.length !== 3 || parts.some(Number.isNaN)) return null;
  const d = new Date(parts[0], parts[1] - 1, parts[2]);
  d.setDate(d.getDate() + offsetDays);
  return d;
}

export default function ChallengeForm({ onSubmit, onCancel }: ChallengeFormProps) {
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState<HabitCategory>('Productivity');
  const [durationDays, setDurationDays] = useState(21);
  const [customDays, setCustomDays] = useState('');
  const [startDate, setStartDate] = useState(() => getToday());
  const [emoji, setEmoji] = useState('⚡');
  const [color, setColor] = useState('#8b5cf6');
  const [dailyTargetStr, setDailyTargetStr] = useState('');
  const [dailyUnit, setDailyUnit] = useState('');

  const resolvedDuration = useMemo(() => {
    if (!customDays.trim()) return durationDays;
    const parsed = parseInt(customDays, 10);
    return Number.isFinite(parsed) ? Math.min(365, Math.max(3, parsed)) : durationDays;
  }, [customDays, durationDays]);

  const endDatePreview = useMemo(() => {
    const endObj = addDaysToDateStr(startDate, resolvedDuration - 1);
    if (!endObj) return '';
    return endObj.toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    });
  }, [startDate, resolvedDuration]);

  const setRelativeStartDate = (offset: number) => {
    const d = new Date();
    d.setDate(d.getDate() + offset);
    setStartDate(formatDate(d));
  };

  const parsedTarget = useMemo(() => {
    const n = parseInt(dailyTargetStr, 10);
    return Number.isFinite(n) && n > 0 ? n : undefined;
  }, [dailyTargetStr]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !startDate) return;

    onSubmit({
      title: title.trim(),
      description: description.trim(),
      category,
      durationDays: resolvedDuration,
      startDate,
      color,
      emoji,
      dailyTarget: parsedTarget,
      dailyUnit: dailyUnit.trim() || undefined,
    });
  };

  return (
    <form onSubmit={handleSubmit} className="flex flex-col">
      {/* Fields Container */}
      <div className="p-5 sm:p-7 space-y-5">
        {/* Title */}
        <div>
          <label htmlFor="challenge-title" className="block text-xs font-semibold text-gray-400 mb-1.5">
            Challenge Title
          </label>
          <input
            id="challenge-title"
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="e.g. 21-Day Morning Meditation Sprint"
            required
            className="w-full px-4 py-2.5 rounded-2xl bg-white/5 border border-white/10 text-white placeholder:text-gray-600 text-sm focus:outline-none focus:border-purple-500/50"
          />
        </div>

        {/* Description */}
        <div>
          <label htmlFor="challenge-desc" className="block text-xs font-semibold text-gray-400 mb-1.5">
            Description & Objective
          </label>
          <textarea
            id="challenge-desc"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            rows={2}
            placeholder="What rules or commitment are you making?"
            className="w-full px-4 py-2 rounded-2xl bg-white/5 border border-white/10 text-white placeholder:text-gray-600 text-sm focus:outline-none focus:border-purple-500/50 resize-none"
          />
        </div>

        {/* Duration Selector */}
        <div className="space-y-2.5">
          <label className="block text-xs font-semibold text-gray-400">
            Challenge Duration
          </label>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            {PRESET_DURATIONS.map((preset) => (
              <button
                key={preset.days}
                type="button"
                onClick={() => {
                  setDurationDays(preset.days);
                  setCustomDays('');
                }}
                className={`p-2.5 rounded-xl text-center border transition-all ${
                  durationDays === preset.days && !customDays
                    ? 'bg-purple-500/20 border-purple-500/50 text-white shadow-md'
                    : 'bg-white/5 border-white/5 text-gray-400 hover:text-white'
                }`}
              >
                <div className="font-bold text-sm">{preset.label}</div>
                <div className="text-[10px] text-gray-400">{preset.desc}</div>
              </button>
            ))}
          </div>

          <div className="flex items-center gap-2">
            <label htmlFor="challenge-custom-days" className="text-xs text-gray-400 shrink-0">
              Or custom days:
            </label>
            <input
              id="challenge-custom-days"
              type="number"
              min={3}
              max={365}
              value={customDays}
              onChange={(e) => setCustomDays(e.target.value)}
              placeholder="e.g. 39, 60, 100"
              className="w-36 px-3 py-1.5 rounded-xl bg-white/5 border border-white/10 text-white placeholder:text-gray-600 text-xs focus:outline-none focus:border-purple-500/50"
            />
          </div>
        </div>

        {/* Starting Date Picker */}
        <div className="space-y-2">
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <label htmlFor="challenge-start-date" className="text-xs font-semibold text-gray-400 flex items-center gap-1.5">
              <CalendarDays size={14} className="text-purple-400" />
              <span>Challenge Starting Date</span>
            </label>
            {endDatePreview && (
              <span className="text-[11px] font-medium text-purple-300 bg-purple-500/10 border border-purple-500/25 px-2.5 py-0.5 rounded-full">
                {resolvedDuration} days • Ends {endDatePreview}
              </span>
            )}
          </div>

          <div className="flex flex-col sm:flex-row gap-2 sm:items-center">
            <input
              id="challenge-start-date"
              type="date"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
              required
              className="px-4 py-2.5 rounded-2xl bg-white/5 border border-white/10 text-white text-sm focus:outline-none focus:border-purple-500/50 [color-scheme:dark]"
            />

            <div className="flex items-center gap-1.5 flex-wrap">
              {[
                { label: 'Yesterday', offset: -1 },
                { label: 'Today', offset: 0 },
                { label: 'Tomorrow', offset: 1 },
              ].map((preset) => {
                const d = new Date();
                d.setDate(d.getDate() + preset.offset);
                const val = formatDate(d);
                return (
                  <button
                    key={preset.label}
                    type="button"
                    onClick={() => setRelativeStartDate(preset.offset)}
                    className={`px-3 py-1.5 rounded-xl text-xs font-semibold border transition-all ${
                      startDate === val
                        ? 'bg-purple-500/25 border-purple-500/50 text-purple-200'
                        : 'bg-white/5 border-white/10 text-gray-400 hover:text-white'
                    }`}
                  >
                    {preset.label}
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Daily Target & Energy Tier Preview */}
        <div className="space-y-2.5 p-3.5 rounded-2xl bg-black/25 border border-white/10">
          <label className="text-xs font-semibold text-gray-300 flex items-center gap-1.5">
            <Target size={14} className="text-emerald-400" />
            <span>Daily Target for A / B / C / D Test Tube (Optional)</span>
          </label>
          <div className="grid grid-cols-2 gap-2">
            <input
              id="challenge-daily-target"
              type="number"
              min={1}
              max={100000}
              value={dailyTargetStr}
              onChange={(e) => setDailyTargetStr(e.target.value)}
              placeholder="Target (e.g. 10)"
              className="px-3.5 py-2 rounded-xl bg-white/5 border border-white/10 text-white placeholder:text-gray-600 text-xs focus:outline-none focus:border-purple-500/50"
            />
            <input
              id="challenge-daily-unit"
              type="text"
              maxLength={32}
              value={dailyUnit}
              onChange={(e) => setDailyUnit(e.target.value)}
              placeholder="Unit (e.g. pushups, mins)"
              className="px-3.5 py-2 rounded-xl bg-white/5 border border-white/10 text-white placeholder:text-gray-600 text-xs focus:outline-none focus:border-purple-500/50"
            />
          </div>
          <div className="grid grid-cols-4 gap-1.5 text-center pt-1">
            {[
              { tier: 'A', pct: 100, color: 'text-emerald-300 bg-emerald-500/15 border-emerald-500/30' },
              { tier: 'B', pct: 50, color: 'text-blue-300 bg-blue-500/15 border-blue-500/30' },
              { tier: 'C', pct: 25, color: 'text-amber-300 bg-amber-500/15 border-amber-500/30' },
              { tier: 'D', pct: 10, color: 'text-purple-300 bg-purple-500/15 border-purple-500/30' },
            ].map((t) => {
              const count = calculateTargetUnits(parsedTarget, t.pct);
              return (
                <div key={t.tier} className={`px-2 py-1.5 rounded-xl border text-[10px] font-bold ${t.color}`}>
                  <div>{t.tier} · {t.pct}%</div>
                  {count !== null && (
                    <div className="text-[9px] text-white/80 font-medium truncate">
                      {count} {dailyUnit.trim() || 'units'}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        {/* Strict Streak Info Banner */}
        <div className="p-3 rounded-2xl bg-amber-500/10 border border-amber-500/25 flex items-start gap-2.5 text-[11px] text-amber-100/90">
          <Shield size={16} className="text-amber-400 shrink-0 mt-0.5" />
          <div>
            <span className="font-bold text-amber-300">Strict Streak + 2 Excuse Shields Active:</span>{' '}
            Missing a day uses 1 of 2 shields &amp; requires <strong>2× (200%)</strong> next day. Missing after 0 shields restarts from today with <strong>+penalty days</strong>. Even Tier D (10%) protects your streak!
          </div>
        </div>

        {/* Category */}
        <div>
          <label className="block text-xs font-semibold text-gray-400 mb-1.5">
            Category
          </label>
          <div className="flex flex-wrap gap-1.5">
            {HABIT_CATEGORIES.map((cat) => (
              <button
                key={cat.name}
                type="button"
                onClick={() => {
                  setCategory(cat.name);
                  setColor(cat.color);
                }}
                className={`px-3 py-1.5 rounded-xl text-xs font-medium transition-all ${
                  category === cat.name ? 'scale-105' : 'opacity-60 hover:opacity-100'
                }`}
                style={{
                  backgroundColor: `${cat.color}20`,
                  color: cat.color,
                  border: category === cat.name ? `1px solid ${cat.color}60` : '1px solid transparent',
                }}
              >
                {cat.emoji} {cat.name}
              </button>
            ))}
          </div>
        </div>

        {/* Emoji Picker */}
        <div>
          <div className="flex items-center justify-between mb-1.5">
            <label htmlFor="challenge-emoji" className="block text-xs font-semibold text-gray-400">
              Icon / Custom Emoji
            </label>
            <span className="text-xs text-purple-400">Selected: {emoji}</span>
          </div>

          <div className="flex items-center gap-2 mb-2.5">
            <div className="w-10 h-10 rounded-xl bg-purple-500/20 border border-purple-500/40 flex items-center justify-center text-lg shrink-0">
              {emoji || '⚡'}
            </div>
            <input
              id="challenge-emoji"
              type="text"
              value={emoji}
              onChange={(e) => setEmoji(e.target.value.trim() ? e.target.value : '⚡')}
              placeholder="Type or paste any custom emoji..."
              className="flex-1 px-3 py-2 rounded-xl bg-white/5 border border-white/10 text-white placeholder:text-gray-500 text-xs focus:outline-none focus:border-purple-500/50"
            />
          </div>

          <div className="flex flex-wrap gap-2">
            {EMOJIS.map((e) => (
              <button
                key={e}
                type="button"
                onClick={() => setEmoji(e)}
                className={`w-9 h-9 rounded-xl flex items-center justify-center text-base transition-all ${
                  emoji === e
                    ? 'bg-purple-500/30 border border-purple-500/60 scale-110 shadow-sm'
                    : 'bg-white/5 border border-white/5 hover:bg-white/10'
                }`}
              >
                {e}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Action Bar */}
      <div className="px-5 py-4 sm:py-5 border-t border-white/10 bg-white/[0.02] flex flex-col sm:flex-row items-center justify-end gap-3">
        <Button variant="ghost" onClick={onCancel} className="w-full sm:w-auto px-5 py-2.5 text-gray-400 hover:text-white order-2 sm:order-1">
          Cancel
        </Button>
        <Button type="submit" className="w-full sm:w-auto px-7 py-3 font-bold text-sm shadow-xl shadow-amber-500/25 order-1 sm:order-2 bg-gradient-to-r from-amber-500 to-orange-600 hover:brightness-110 active:scale-95 text-white">
          Start Challenge
        </Button>
      </div>
    </form>
  );
}
