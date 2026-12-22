'use client';

import { useId } from 'react';
import { motion, AnimatePresence, useReducedMotion } from 'framer-motion';
import { ChallengeTier } from '@/lib/types';
import { TIER_CONFIG } from '@/lib/challengeEngine';
import { FlaskConical, Sparkles } from 'lucide-react';

interface ChallengeTestTubeProps {
  fillPercent: number; // 0-100
  dominantTier: ChallengeTier;
  averageTierPercent: number;
  completedDays: number;
  durationDays: number;
  burstTick?: number;
  showBurst?: boolean;
  lastLoggedPercent?: number | null;
}

const BUBBLES = [
  { cx: 34, r: 2.8, delay: 0, dur: 2.4, xShift: -3 },
  { cx: 48, r: 3.6, delay: 0.4, dur: 2.9, xShift: 4 },
  { cx: 58, r: 2.2, delay: 0.9, dur: 2.1, xShift: -2 },
  { cx: 41, r: 3.1, delay: 1.3, dur: 2.7, xShift: 3 },
  { cx: 53, r: 2.5, delay: 1.7, dur: 2.3, xShift: -4 },
  { cx: 45, r: 1.9, delay: 0.2, dur: 1.9, xShift: 2 },
];

export default function ChallengeTestTube({
  fillPercent,
  dominantTier,
  averageTierPercent,
  completedDays,
  durationDays,
  burstTick = 0,
  showBurst = false,
  lastLoggedPercent = null,
}: ChallengeTestTubeProps) {
  const uid = useId().replace(/:/g, '');
  const prefersReducedMotion = useReducedMotion();
  const clamped = Math.max(0, Math.min(100, fillPercent));
  const tierMeta = TIER_CONFIG[dominantTier] || TIER_CONFIG.A;

  // Inner glass chamber geometry inside SVG viewBox 0 0 96 190
  // Chamber starts at y=24, ends at y=166 (height 142), rounded bottom rx=24
  const chamberTop = 24;
  const chamberHeight = 142;
  const liquidHeight = (clamped / 100) * chamberHeight;
  const liquidY = chamberTop + (chamberHeight - liquidHeight);

  const gradColorTop =
    dominantTier === '2X'
      ? '#fbbf24'
      : dominantTier === 'A'
      ? '#34d399'
      : dominantTier === 'B'
      ? '#38bdf8'
      : dominantTier === 'C'
      ? '#fbbf24'
      : '#c084fc';

  const gradColorBottom =
    dominantTier === '2X'
      ? '#ea580c'
      : dominantTier === 'A'
      ? '#059669'
      : dominantTier === 'B'
      ? '#2563eb'
      : dominantTier === 'C'
      ? '#d97706'
      : '#7e22ce';

  return (
    <div className="relative flex flex-col items-center justify-between p-3.5 rounded-2xl bg-black/35 border border-white/10 min-w-[124px] select-none">
      {/* Header label */}
      <div className="flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-slate-300 mb-1">
        <FlaskConical size={11} style={{ color: tierMeta.color }} />
        <span>Test Tube</span>
      </div>

      {/* Floating +XX% splash burst inside upper glass area */}
      <AnimatePresence>
        {showBurst && burstTick > 0 && lastLoggedPercent !== null && (
          <motion.div
            key={burstTick}
            initial={{ opacity: 0, y: 18, scale: 0.75 }}
            animate={{ opacity: 1, y: 0, scale: 1.05 }}
            exit={{ opacity: 0, y: -14, scale: 0.85 }}
            transition={{ duration: 0.45, ease: 'easeOut' }}
            className="pointer-events-none absolute top-14 z-20 flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-extrabold shadow-lg border backdrop-blur-sm"
            style={{
              backgroundColor: `${tierMeta.color}40`,
              borderColor: `${tierMeta.color}85`,
              color: '#fff',
            }}
          >
            <Sparkles size={10} />+{lastLoggedPercent}%
          </motion.div>
        )}
      </AnimatePresence>

      {/* SVG Test Tube */}
      <div className="relative w-24 h-44 flex items-center justify-center">
        {/* Ambient radial glow behind liquid */}
        <motion.div
          animate={
            prefersReducedMotion
              ? { opacity: clamped > 0 ? 0.35 : 0.08 }
              : {
                  opacity: clamped > 0 ? [0.28, 0.48, 0.28] : 0.08,
                  scale: burstTick > 0 ? [1, 1.15, 1] : 1,
                }
          }
          transition={{ duration: 2.6, repeat: Infinity, ease: 'easeInOut' }}
          className="absolute inset-x-3 bottom-3 top-10 rounded-full blur-xl pointer-events-none"
          style={{ backgroundColor: tierMeta.color }}
        />

        <svg viewBox="0 0 96 184" className="w-full h-full overflow-visible relative z-10">
          <defs>
            <clipPath id={`tube-clip-${uid}`}>
              <path d="M 24 24 L 72 24 L 72 142 A 24 24 0 0 1 24 142 Z" />
            </clipPath>

            <linearGradient id={`liquid-grad-${uid}`} x1="0%" y1="0%" x2="0%" y2="100%">
              <stop offset="0%" stopColor={gradColorTop} stopOpacity="0.95" />
              <stop offset="55%" stopColor={tierMeta.color} stopOpacity="0.92" />
              <stop offset="100%" stopColor={gradColorBottom} stopOpacity="1" />
            </linearGradient>

            <linearGradient id={`glass-shine-${uid}`} x1="0%" y1="0%" x2="100%" y2="0%">
              <stop offset="0%" stopColor="rgba(255,255,255,0.28)" />
              <stop offset="35%" stopColor="rgba(255,255,255,0.04)" />
              <stop offset="100%" stopColor="rgba(255,255,255,0)" />
            </linearGradient>
          </defs>

          {/* Outer Glass Rim Lip */}
          <rect
            x="19"
            y="16"
            width="58"
            height="8"
            rx="4"
            fill="rgba(255,255,255,0.08)"
            stroke="rgba(255,255,255,0.3)"
            strokeWidth="1.4"
          />

          {/* Glass Body Background */}
          <path
            d="M 24 24 L 72 24 L 72 142 A 24 24 0 0 1 24 142 Z"
            fill="rgba(15, 23, 42, 0.72)"
            stroke="rgba(255,255,255,0.22)"
            strokeWidth="1.6"
          />

          {/* Clipped Animated Liquid */}
          <g clipPath={`url(#tube-clip-${uid})`}>
            {clamped > 0 && (
              <motion.g
                initial={false}
                animate={{ y: liquidY }}
                transition={
                  prefersReducedMotion
                    ? { duration: 0.2 }
                    : { type: 'spring', stiffness: 75, damping: 14 }
                }
              >
                {/* Back wave */}
                <motion.path
                  d="M -48 0 Q -24 -7 0 0 T 48 0 T 96 0 T 144 0 L 144 175 L -48 175 Z"
                  fill={gradColorBottom}
                  fillOpacity="0.65"
                  animate={
                    prefersReducedMotion
                      ? undefined
                      : { x: [0, -48] }
                  }
                  transition={{
                    duration: 3.4,
                    repeat: Infinity,
                    ease: 'linear',
                  }}
                />

                {/* Front wave */}
                <motion.path
                  d="M -48 2 Q -24 8 0 2 T 48 2 T 96 2 T 144 2 L 144 175 L -48 175 Z"
                  fill={`url(#liquid-grad-${uid})`}
                  animate={
                    prefersReducedMotion
                      ? undefined
                      : { x: [-48, 0] }
                  }
                  transition={{
                    duration: 2.3,
                    repeat: Infinity,
                    ease: 'linear',
                  }}
                />
              </motion.g>
            )}

            {/* Effervescent rising bubbles inside liquid */}
            {clamped > 5 &&
              !prefersReducedMotion &&
              BUBBLES.map((b, i) => (
                <motion.circle
                  key={i}
                  cx={b.cx}
                  r={b.r}
                  fill="rgba(255,255,255,0.48)"
                  initial={{ cy: 164, opacity: 0 }}
                  animate={{
                    cy: [164, Math.max(liquidY + 6, 34)],
                    cx: [b.cx, b.cx + b.xShift, b.cx],
                    opacity: [0, 0.75, 0],
                  }}
                  transition={{
                    duration: b.dur,
                    delay: b.delay,
                    repeat: Infinity,
                    ease: 'easeOut',
                  }}
                />
              ))}
          </g>

          {/* Specular Glass Highlight Reflection */}
          <path
            d="M 28 28 L 36 28 L 36 140 A 18 18 0 0 1 28 140 Z"
            fill={`url(#glass-shine-${uid})`}
          />

          {/* Calibration Tick Marks (25%, 50%, 75%, 100%) */}
          {[
            { pct: '100', y: 28 },
            { pct: '75', y: 63 },
            { pct: '50', y: 98 },
            { pct: '25', y: 133 },
          ].map((tick) => (
            <g key={tick.pct}>
              <line
                x1="61"
                y1={tick.y}
                x2="70"
                y2={tick.y}
                stroke="rgba(255,255,255,0.35)"
                strokeWidth="1.2"
                strokeLinecap="round"
              />
              <text
                x="58"
                y={tick.y + 2.5}
                textAnchor="end"
                fontSize="6.5"
                fontFamily="monospace"
                fill="rgba(203,213,225,0.55)"
              >
                {tick.pct}
              </text>
            </g>
          ))}
        </svg>
      </div>

      {/* Metrics Footer */}
      <div className="text-center mt-1 space-y-1 w-full">
        <div className="text-lg font-black tracking-tight text-white leading-none">
          {clamped}%
        </div>
        <div className="text-[10px] text-slate-400 font-medium">
          {completedDays}/{durationDays} days
        </div>
        {completedDays > 0 && (
          <div
            className="mx-auto inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[9px] font-bold border"
            style={{
              backgroundColor: `${tierMeta.color}18`,
              borderColor: `${tierMeta.color}45`,
              color: tierMeta.color,
            }}
          >
            Avg Grade {tierMeta.shortLabel} ({averageTierPercent}%)
          </div>
        )}
      </div>
    </div>
  );
}
