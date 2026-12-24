'use client';

import { useState } from 'react';
import { createPortal } from 'react-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { Challenge, ChallengeDayLog, ChallengeTier } from '@/lib/types';
import {
  TIER_CONFIG,
  TIER_ORDER,
  calculateTargetUnits,
  percentToTier,
} from '@/lib/challengeEngine';
import { BatteryCharging, Flame, Lock, ShieldAlert, Sparkles, Trash2, X, Zap } from 'lucide-react';
import { triggerHaptic } from '@/lib/haptics';

interface TierPickerModalProps {
  open: boolean;
  challenge: Challenge;
  dayNum: number;
  dateLabel: string;
  isToday: boolean;
  isExcused: boolean;
  existingLog: ChallengeDayLog | null;
  debtDays: number;
  canJumpToToday?: boolean;
  onJumpToToday?: () => void;
  onSelect: (tier: ChallengeTier, percent: number) => void;
  onClear: () => void;
  onClose: () => void;
}

export default function TierPickerModal({
  open,
  challenge,
  dayNum,
  dateLabel,
  isToday,
  isExcused,
  existingLog,
  debtDays,
  canJumpToToday = false,
  onJumpToToday,
  onSelect,
  onClear,
  onClose,
}: TierPickerModalProps) {
  const maxCustomPercent = debtDays > 0 && isToday ? 200 : 100;
  const [customPercent, setCustomPercent] = useState<number>(
    Math.min(maxCustomPercent, existingLog?.percent ?? 75)
  );
  const isLockedExcusedMissedDay = isExcused && !existingLog && !isToday;

  const unitLabel = challenge.dailyUnit?.trim() || 'units';
  const hasTarget = typeof challenge.dailyTarget === 'number' && challenge.dailyTarget > 0;
  const customTier = percentToTier(customPercent);
  const customTierMeta = TIER_CONFIG[customTier];
  const customUnits = calculateTargetUnits(challenge.dailyTarget, customPercent);

  const pick = (tier: ChallengeTier, percent: number) => {
    triggerHaptic(tier === '2X' || tier === 'A' ? 'success' : 'light');
    onSelect(tier, percent);
    onClose();
  };

  const content = (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-[120] flex items-center justify-center p-3 sm:p-4 bg-black/80 backdrop-blur-md"
          onClick={onClose}
        >
          <motion.div
            initial={{ opacity: 0, y: 24, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 16, scale: 0.96 }}
            transition={{ type: 'spring', stiffness: 320, damping: 26 }}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-3xl bg-[#0d1220] border border-white/15 shadow-2xl overflow-hidden max-h-[85dvh] flex flex-col"
          >
            {/* Header */}
            <div className="p-4 sm:p-5 border-b border-white/10 flex items-start justify-between gap-3 bg-gradient-to-r from-purple-950/40 via-[#0d1220] to-indigo-950/30">
              <div>
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="text-lg">{challenge.emoji}</span>
                  <h4 className="text-sm sm:text-base font-bold text-white">
                    Day {dayNum} · {dateLabel}
                  </h4>
                  {isToday && (
                    <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-purple-500/25 text-purple-200 border border-purple-400/40">
                      TODAY
                    </span>
                  )}
                  {isExcused && (
                    <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-amber-500/20 text-amber-300 border border-amber-400/40">
                      🛡️ Shielded
                    </span>
                  )}
                </div>
                <p className="text-xs text-slate-400 mt-1">
                  Pick today&apos;s energy tier to fill your test tube &amp; keep your streak alive!
                </p>
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close energy tier picker"
                className="p-1.5 rounded-xl bg-white/5 hover:bg-white/10 text-slate-400 hover:text-white transition-colors"
              >
                <X size={16} />
              </button>
            </div>

            <div className="p-4 sm:p-5 space-y-3.5 overflow-y-auto no-scrollbar flex-1">
              {isLockedExcusedMissedDay ? (
                <div className="p-4 rounded-2xl bg-amber-500/10 border border-amber-400/35 space-y-3 text-center">
                  <div className="w-11 h-11 mx-auto rounded-2xl bg-amber-500/20 border border-amber-400/40 flex items-center justify-center text-amber-300">
                    <Lock size={20} />
                  </div>
                  <div className="space-y-1">
                    <h5 className="text-sm font-bold text-amber-200">
                      Shielded Missed Day ({dateLabel})
                    </h5>
                    <p className="text-xs text-slate-300 leading-relaxed">
                      You skipped this day, so it cannot be marked directly. Do{' '}
                      <strong className="text-amber-300">
                        {hasTarget
                          ? `${calculateTargetUnits(challenge.dailyTarget, 200)} ${unitLabel} (2× / 200%)`
                          : '2× (200%) compensation'}
                      </strong>{' '}
                      on <strong>Today</strong> to recover this day and restore your streak!
                    </p>
                  </div>
                  {canJumpToToday && onJumpToToday && (
                    <button
                      type="button"
                      onClick={() => {
                        triggerHaptic('light');
                        onJumpToToday();
                      }}
                      className="w-full py-2.5 px-4 rounded-xl bg-gradient-to-r from-amber-500 to-orange-500 text-black font-extrabold text-xs shadow-lg hover:brightness-110 transition-all"
                    >
                      ⚡ Go to Today &amp; Log 2× Compensation
                    </button>
                  )}
                </div>
              ) : (
                <>
              {/* Debt Warning 2X Option (Only on Today when debt exists) */}
              {debtDays > 0 && isToday && (
                <motion.button
                  type="button"
                  whileTap={{ scale: 0.98 }}
                  onClick={() => pick('2X', 200)}
                  className="w-full p-3.5 rounded-2xl border-2 border-amber-400/60 bg-gradient-to-r from-amber-500/20 via-orange-500/15 to-amber-500/10 text-left flex items-center justify-between gap-3 shadow-lg shadow-amber-500/10 hover:brightness-110 transition-all"
                >
                  <div className="flex items-start gap-2.5">
                    <div className="w-9 h-9 rounded-xl bg-amber-500/25 border border-amber-400/50 flex items-center justify-center shrink-0 text-amber-300">
                      <Zap size={18} className="fill-amber-300" />
                    </div>
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-extrabold text-amber-200 uppercase tracking-wide">
                          ⚡ Compensate Missed Day (2×)
                        </span>
                        <span className="text-[10px] px-1.5 py-0.5 rounded-md bg-amber-500/30 text-amber-100 font-bold">
                          200%
                        </span>
                      </div>
                      <p className="text-[11px] text-amber-100/80 mt-0.5">
                        {hasTarget
                          ? `Do ${calculateTargetUnits(challenge.dailyTarget, 200)} ${unitLabel} today (${challenge.dailyTarget} missed + ${challenge.dailyTarget} today) to restore streak!`
                          : `Do 200% today to recover your missed shielded day & restore streak!`}
                      </p>
                    </div>
                  </div>
                  <ShieldAlert size={18} className="text-amber-300 shrink-0" />
                </motion.button>
              )}

              {/* A / B / C / D Energy Tier Cards */}
              <div className="grid grid-cols-1 gap-2">
                {TIER_ORDER.map((tierKey) => {
                  const meta = TIER_CONFIG[tierKey];
                  const isActive = existingLog?.tier === tierKey;
                  const targetCount = calculateTargetUnits(challenge.dailyTarget, meta.percent);

                  return (
                    <motion.button
                      key={tierKey}
                      type="button"
                      whileTap={{ scale: 0.98 }}
                      onClick={() => pick(tierKey, meta.percent)}
                      className={`relative overflow-hidden w-full p-3 rounded-2xl border text-left transition-all flex items-center justify-between gap-3 ${
                        isActive
                          ? 'bg-white/10 border-white/40 shadow-md'
                          : 'bg-white/[0.03] border-white/10 hover:bg-white/[0.07] hover:border-white/20'
                      }`}
                    >
                      {/* Mini horizontal liquid bar indicator along bottom */}
                      <div
                        className="absolute left-0 bottom-0 h-1 transition-all"
                        style={{
                          width: `${meta.percent}%`,
                          backgroundColor: meta.color,
                          opacity: 0.8,
                        }}
                      />

                      <div className="flex items-center gap-3 min-w-0">
                        <div
                          className="w-10 h-10 rounded-xl flex items-center justify-center font-black text-base shrink-0 border"
                          style={{
                            backgroundColor: `${meta.color}22`,
                            borderColor: `${meta.color}55`,
                            color: meta.color,
                          }}
                        >
                          {tierKey}
                        </div>
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <span className="text-xs sm:text-sm font-bold text-white">
                              {meta.label}
                            </span>
                            {isActive && (
                              <span className="text-[9px] font-bold px-1.5 py-0.5 rounded bg-white/15 text-white">
                                SELECTED
                              </span>
                            )}
                          </div>
                          <p className="text-[11px] text-slate-400 truncate mt-0.5">
                            {meta.desc}
                          </p>
                        </div>
                      </div>

                      <div className="text-right shrink-0">
                        <div className="text-sm font-black" style={{ color: meta.color }}>
                          {meta.percent}%
                        </div>
                        {hasTarget && targetCount !== null && (
                          <div className="text-[10px] text-slate-300 font-semibold">
                            {targetCount} {unitLabel}
                          </div>
                        )}
                      </div>
                    </motion.button>
                  );
                })}
              </div>

              {/* Custom Percentage Slider */}
              <div className="p-3.5 rounded-2xl bg-black/40 border border-white/10 space-y-2.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-slate-300 font-semibold flex items-center gap-1.5">
                    <BatteryCharging size={14} style={{ color: customTierMeta.color }} />
                    Custom % Done
                  </span>
                  <div className="flex items-center gap-2">
                    {hasTarget && customUnits !== null && (
                      <span className="text-[11px] text-slate-300 font-semibold">
                        ≈ {customUnits} {unitLabel}
                      </span>
                    )}
                    <span
                      className="text-xs font-black px-2 py-0.5 rounded-full border"
                      style={{
                        backgroundColor: `${customTierMeta.color}20`,
                        borderColor: `${customTierMeta.color}50`,
                        color: customTierMeta.color,
                      }}
                    >
                      Tier {customTier} · {customPercent}%
                    </span>
                  </div>
                </div>

                <input
                  type="range"
                  min={5}
                  max={maxCustomPercent}
                  step={5}
                  value={customPercent}
                  onChange={(e) => setCustomPercent(Number(e.target.value))}
                  aria-label="Custom completion percentage"
                  className="w-full accent-purple-500 cursor-pointer"
                />

                <div className="flex items-center justify-between gap-2">
                  <span className="text-[10px] text-slate-500 flex items-center gap-1">
                    <Flame size={11} className="text-emerald-400" /> Every tier A–D saves your daily streak
                  </span>
                  <button
                    type="button"
                    onClick={() => pick(customTier, customPercent)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-purple-600 hover:bg-purple-500 text-white text-xs font-bold transition-colors shrink-0"
                  >
                    <Sparkles size={12} /> Log {customPercent}%
                  </button>
                </div>
              </div>

              {/* Clear existing log */}
              {existingLog && (
                <button
                  type="button"
                  onClick={() => {
                    triggerHaptic('light');
                    onClear();
                    onClose();
                  }}
                  className="w-full py-2.5 rounded-xl bg-red-500/10 hover:bg-red-500/20 border border-red-500/25 text-red-300 text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors"
                >
                  <Trash2 size={13} /> Clear Day {dayNum} Log
                </button>
              )}
                </>
              )}
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );

  if (typeof document === 'undefined') return null;
  return createPortal(content, document.body);
}
