import React, { useEffect, useRef } from 'react';
import { soundEffects } from '../../services/audio';
import { registerTideToggle } from './tideToggleElement';

// Register <tg-tide> synchronously before any SpringToggle renders
registerTideToggle();

interface SpringToggleProps {
  checked: boolean;
  onChange: (checked: boolean) => void;
  label?: string;
  id?: string;
  disabled?: boolean;
}

interface TgTideElement extends HTMLElement {
  checked: boolean;
  toggle: () => void;
}

/**
 * Shared toggle switch across the entire app powered by the Tide (<tg-tide>) web component:
 * a wave rolls through the track, the glass bubble surfs it, and a fish leaps out.
 */
export const SpringToggle: React.FC<SpringToggleProps> = ({
  checked,
  onChange,
  label,
  id,
  disabled = false,
}) => {
  const elRef = useRef<TgTideElement | null>(null);
  const onChangeRef = useRef(onChange);
  const checkedRef = useRef(checked);
  const syncingFromPropRef = useRef(false);

  onChangeRef.current = onChange;
  checkedRef.current = checked;

  useEffect(() => {
    registerTideToggle();
    const el = elRef.current;
    if (!el) return;

    const handleChange = (e: Event) => {
      if (syncingFromPropRef.current) return;
      const custom = e as CustomEvent<{ checked?: boolean }>;
      const next = Boolean(custom.detail?.checked ?? el.hasAttribute('checked'));
      if (next !== checkedRef.current) {
        soundEffects.playToggle(next);
        onChangeRef.current(next);
      }
    };

    el.addEventListener('change', handleChange);
    return () => {
      el.removeEventListener('change', handleChange);
    };
  }, []);

  // Keep the custom element's checked attribute aligned with React state without shadowing prototype getter/setter
  useEffect(() => {
    const el = elRef.current;
    if (!el) return;
    if (el.hasAttribute('checked') !== checked) {
      syncingFromPropRef.current = true;
      el.toggleAttribute('checked', checked);
      syncingFromPropRef.current = false;
    }
  }, [checked]);

  return (
    <div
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
            onChangeRef.current(next);
          }
        }
      }}
      className={`relative inline-flex items-center justify-center w-[64px] h-[36px] rounded-full overflow-hidden shrink-0 select-none border border-black/10 shadow-xs focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-neutral-900 ${
        disabled ? 'opacity-45 pointer-events-none' : 'cursor-pointer'
      }`}
    >
      {React.createElement('tg-tide', {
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
