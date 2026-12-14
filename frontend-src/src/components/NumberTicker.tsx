import { useEffect } from 'react';
import { animate, motion, useMotionValue, useReducedMotion, useTransform } from 'motion/react';

interface NumberTickerProps {
  value: number;
  decimals?: number;
  suffix?: string;
  prefix?: string;
  className?: string;
  duration?: number;
}

/**
 * Hardware-friendly animated numeric ticker backed by MotionValues so React never
 * re-renders per frame while smoothly easing between analysis scores.
 */
export function NumberTicker({
  value,
  decimals = 0,
  suffix = '',
  prefix = '',
  className = '',
  duration = 0.45,
}: NumberTickerProps) {
  const prefersReduced = useReducedMotion();
  const count = useMotionValue(prefersReduced ? value : 0);
  const display = useTransform(count, () => `${prefix}${count.get().toFixed(decimals)}${suffix}`);

  useEffect(() => {
    if (prefersReduced) {
      count.set(value);
      return;
    }
    const controls = animate(count, value, {
      duration,
      ease: [0.22, 1, 0.36, 1],
    });
    return () => controls.stop();
  }, [count, duration, prefersReduced, value]);

  return <motion.span className={`tabular ${className}`}>{display}</motion.span>;
}
