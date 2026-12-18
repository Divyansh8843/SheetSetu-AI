import React, { useEffect, useRef, useState } from 'react';
import { Card } from './Card';

function useAnimatedNumber(target: number, duration = 420): number {
  const [display, setDisplay] = useState(target);
  const currentRef = useRef(target);

  useEffect(() => {
    const start = currentRef.current;
    if (start === target) return;

    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (prefersReduced) {
      currentRef.current = target;
      setDisplay(target);
      return;
    }

    const startTime = performance.now();
    let rafId = 0;

    const tick = (now: number) => {
      const elapsed = now - startTime;
      const t = Math.min(1, elapsed / duration);
      // Cubic ease-out
      const eased = 1 - Math.pow(1 - t, 3);
      const next = Math.round(start + (target - start) * eased);
      currentRef.current = next;
      setDisplay(next);
      if (t < 1) {
        rafId = requestAnimationFrame(tick);
      }
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [target, duration]);

  return display;
}

export function StatCard({
  label,
  value,
  sublabel,
  icon,
  tone = 'blue',
}: {
  label: string;
  value: number;
  sublabel?: string;
  icon: React.ReactNode;
  tone?: 'blue' | 'amber' | 'green' | 'red' | 'navy';
}) {
  const animated = useAnimatedNumber(value);

  const iconToneMap = {
    blue: 'bg-blue-50 text-[#2563EB]',
    amber: 'bg-amber-50 text-amber-600',
    green: 'bg-emerald-50 text-emerald-600',
    red: 'bg-red-50 text-red-600',
    navy: 'bg-slate-100 text-[#0B1F3A]',
  };

  return (
    <Card padding="md" className="flex items-start justify-between gap-4">
      <div className="min-w-0">
        <p className="text-xs sm:text-sm font-medium text-slate-500 truncate">{label}</p>
        <p className="mt-1.5 text-2xl sm:text-3xl font-bold tracking-tight text-[#0B1F3A] tabular-nums">
          {animated.toLocaleString('en-IN')}
        </p>
        {sublabel && (
          <p className="mt-1 text-xs text-slate-500 leading-snug">{sublabel}</p>
        )}
      </div>
      <div
        className={`w-11 h-11 rounded-xl flex items-center justify-center shrink-0 ${iconToneMap[tone]}`}
        aria-hidden="true"
      >
        {icon}
      </div>
    </Card>
  );
}
