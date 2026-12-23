import React, { useEffect, useRef } from 'react';
import { soundEffects } from '../../services/audio';
import { registerEclipseToggle } from './eclipseToggleElement';

// Register <tg-eclipse> synchronously before any EclipseToggle renders
registerEclipseToggle();

export interface ToggleOrigin {
  x: number;
  y: number;
}

interface EclipseToggleProps {
  checked: boolean;
  onChange: (checked: boolean, origin?: ToggleOrigin) => void;
  label?: string;
  id?: string;
  disabled?: boolean;
  size?: 'sm' | 'md';
  className?: string;
}

interface TgEclipseElement extends HTMLElement {
  checked: boolean;
  toggle: () => void;
}

/**
 * Solar eclipse toggle (<tg-eclipse>) used in selected places such as Theme switching
 * and Spotlight. Emits the switch center coordinates so theme ripples can expand from it.
 */
export const EclipseToggle: React.FC<EclipseToggleProps> = ({
  checked,
  onChange,
  label,
  id,
  disabled = false,
  size = 'md',
  className = '',
}) => {
  const wrapRef = useRef<HTMLDivElement | null>(null);
  const elRef = useRef<TgEclipseElement | null>(null);
  const onChangeRef = useRef(onChange);
  const checkedRef = useRef(checked);
  const syncingFromPropRef = useRef(false);

  onChangeRef.current = onChange;
  checkedRef.current = checked;

  useEffect(() => {
    registerEclipseToggle();
    const el = elRef.current;
    if (!el) return;

    const handleChange = (e: Event) => {
      if (syncingFromPropRef.current) return;
      const custom = e as CustomEvent<{ checked?: boolean }>;
      const next = Boolean(custom.detail?.checked ?? el.hasAttribute('checked'));
      if (next !== checkedRef.current) {
        soundEffects.playToggle(next);
        const rect = wrapRef.current?.getBoundingClientRect();
        const origin = rect
          ? { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 }
          : undefined;
        onChangeRef.current(next, origin);
      }
    };

    el.addEventListener('change', handleChange);
    return () => {
      el.removeEventListener('change', handleChange);
    };
  }, []);

  useEffect(() => {
    const el = elRef.current;
    if (!el) return;
    if (el.hasAttribute('checked') !== checked) {
      syncingFromPropRef.current = true;
      el.toggleAttribute('checked', checked);
      syncingFromPropRef.current = false;
    }
  }, [checked]);

  const sizeClass = size === 'sm' ? 'w-[56px] h-[30px]' : 'w-[72px] h-[38px]';

  return (
    <div
      ref={wrapRef}
      id={id}
      role="switch"
      aria-checked={checked}
      aria-label={label}
      aria-disabled={disabled}
      tabIndex={disabled ? -1 : 0}
      onKeyDown={(e) => {
        if (disabled) return;
        if (e.key === ' ' || e.key === 'Enter') {
          e.preventDefault();
          const el = elRef.current;
          if (el && typeof el.toggle === 'function') {
            el.toggle();
          } else {
            const next = !checkedRef.current;
            soundEffects.playToggle(next);
            const rect = wrapRef.current?.getBoundingClientRect();
            const origin = rect
              ? { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 }
              : undefined;
            onChangeRef.current(next, origin);
          }
        }
      }}
      className={`relative inline-flex items-center justify-center ${sizeClass} rounded-full overflow-hidden shrink-0 select-none border border-white/15 shadow-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan-400 ${
        disabled ? 'opacity-45 pointer-events-none' : 'cursor-pointer'
      } ${className}`}
    >
      {React.createElement('tg-eclipse', {
        ref: elRef,
        fill: '1.14',
        'data-initial-checked': checked ? '1' : '0',
        style: {
          display: 'block',
          width: '100%',
          height: '100%',
        },
      })}
    </div>
  );
};
