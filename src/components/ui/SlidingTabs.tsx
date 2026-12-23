import React, { useRef, useLayoutEffect, useEffect, useState, useCallback } from 'react';
import { motion, useMotionValue, useSpring, useTransform } from 'motion/react';
import { soundEffects } from '../../services/audio';

export interface SlidingTabItem<T extends string> {
  id: T;
  label: string;
  icon?: React.ReactNode;
}

interface SlidingTabsProps<T extends string> {
  items: SlidingTabItem<T>[];
  value: T;
  onChange: (value: T) => void;
  className?: string;
  pillClassName?: string;
  tabClassName?: string;
  activeTextClassName?: string;
  inactiveTextClassName?: string;
  size?: 'xs' | 'sm';
  fullWidth?: boolean;
}

/**
 * 04. Tab Pill Glide:
 * Dual-edge spring segmented indicator where the leading edge accelerates and stretches
 * forward first while the trailing edge catches up with spring easing.
 */
export function SlidingTabs<T extends string>({
  items,
  value,
  onChange,
  className = 'bg-neutral-100 border border-neutral-200 p-0.5 rounded-lg',
  pillClassName = 'bg-neutral-900 rounded-md',
  tabClassName = '',
  activeTextClassName = 'text-white',
  inactiveTextClassName = 'text-neutral-600 hover:text-neutral-900',
  size = 'xs',
  fullWidth = false,
}: SlidingTabsProps<T>) {
  const containerRef = useRef<HTMLDivElement>(null);
  const buttonRefs = useRef<Record<string, HTMLButtonElement | null>>({});
  const [measured, setMeasured] = useState(false);

  const leftTarget = useMotionValue(0);
  const rightTarget = useMotionValue(0);

  // Assign distinct spring rates dynamically depending on movement direction:
  // when moving right, right edge leads (fast) & left edge trails (slow).
  const prevIndexRef = useRef(items.findIndex((i) => i.id === value));
  const [movingRight, setMovingRight] = useState(true);

  const fastConfig = { stiffness: 520, damping: 32, mass: 0.65 };
  const slowConfig = { stiffness: 250, damping: 26, mass: 0.95 };

  const leftSpring = useSpring(leftTarget, movingRight ? slowConfig : fastConfig);
  const rightSpring = useSpring(rightTarget, movingRight ? fastConfig : slowConfig);

  const indicatorLeft = useTransform(leftSpring, (l) => l);
  const indicatorWidth = useTransform(
    [leftSpring, rightSpring],
    ([l, r]: number[]) => Math.max(8, r - l)
  );

  const measureActive = useCallback(
    (snap = false) => {
      const container = containerRef.current;
      const btn = buttonRefs.current[value];
      if (!container || !btn) return;
      const cRect = container.getBoundingClientRect();
      const bRect = btn.getBoundingClientRect();
      const nextLeft = bRect.left - cRect.left + container.scrollLeft;
      const nextRight = nextLeft + bRect.width;

      if (snap) {
        leftTarget.set(nextLeft);
        rightTarget.set(nextRight);
        leftSpring.jump(nextLeft);
        rightSpring.jump(nextRight);
      } else {
        leftTarget.set(nextLeft);
        rightTarget.set(nextRight);
      }
      setMeasured(true);
    },
    [value, leftTarget, rightTarget, leftSpring, rightSpring]
  );

  useLayoutEffect(() => {
    const newIndex = items.findIndex((i) => i.id === value);
    if (newIndex !== prevIndexRef.current && prevIndexRef.current >= 0) {
      setMovingRight(newIndex >= prevIndexRef.current);
      prevIndexRef.current = newIndex;
    }
    measureActive(!measured);
  }, [value, items, measured, measureActive]);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;
    const ro = new ResizeObserver(() => measureActive(true));
    ro.observe(container);
    return () => ro.disconnect();
  }, [measureActive]);

  const padClass = size === 'sm' ? 'px-3 py-1.5 text-xs' : 'px-2.5 py-1 text-xs';

  return (
    <div
      ref={containerRef}
      role="tablist"
      className={`relative inline-flex items-center gap-0.5 select-none ${
        fullWidth ? 'w-full' : ''
      } ${className}`}
    >
      {/* Gliding Dual-Spring Pill */}
      {measured && (
        <motion.span
          aria-hidden="true"
          data-sliding-pill="true"
          style={{ left: indicatorLeft, width: indicatorWidth }}
          className={`pointer-events-none absolute top-0.5 bottom-0.5 z-0 ${pillClassName}`}
        />
      )}

      {items.map((item) => {
        const isActive = item.id === value;
        return (
          <button
            key={item.id}
            ref={(el) => {
              buttonRefs.current[item.id] = el;
            }}
            type="button"
            role="tab"
            aria-selected={isActive}
            data-sliding-tab-active={isActive ? 'true' : undefined}
            onClick={() => {
              if (item.id !== value) {
                soundEffects.playTabGlide();
              }
              onChange(item.id);
            }}
            className={`relative z-10 inline-flex items-center justify-center gap-1.5 font-medium transition-colors duration-150 whitespace-nowrap shrink-0 cursor-pointer ${
              fullWidth ? 'flex-1' : ''
            } ${padClass} ${isActive ? activeTextClassName : inactiveTextClassName} ${tabClassName}`}
          >
            {item.icon}
            <span>{item.label}</span>
          </button>
        );
      })}
    </div>
  );
}
