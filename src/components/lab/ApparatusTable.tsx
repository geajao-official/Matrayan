import React, { useState } from 'react';
import {
  ApparatusIconKey,
  LAB_APPARATUS,
  LAB_EXPERIMENTS,
  LabApparatusItem,
  LabExperimentId,
} from './labExperiments';

interface ApparatusTableProps {
  activeExperimentId: LabExperimentId;
}

/**
 * Crisp monochrome technical SVG figure for each Class 9-10 lab instrument.
 */
const ApparatusFigure: React.FC<{ icon: ApparatusIconKey }> = ({ icon }) => {
  const stroke = '#171717';
  const muted = '#737373';
  const fillSoft = '#f5f5f5';

  switch (icon) {
    case 'beaker':
      return (
        <svg viewBox="0 0 64 56" className="w-14 h-12">
          <path d="M16 12 H48 V44 Q48 48 44 48 H20 Q16 48 16 44 Z" fill={fillSoft} stroke={stroke} strokeWidth="2" />
          <path d="M14 12 H50" stroke={stroke} strokeWidth="2.2" strokeLinecap="round" />
          <path d="M18 32 H46" stroke="#2563eb" strokeWidth="1.5" strokeDasharray="3 2" />
          <rect x="17" y="32" width="30" height="15" rx="2" fill="#dbeafe" opacity="0.65" />
          <line x1="22" y1="20" x2="28" y2="20" stroke={muted} strokeWidth="1.4" />
          <line x1="22" y1="26" x2="28" y2="26" stroke={muted} strokeWidth="1.4" />
          <line x1="22" y1="38" x2="28" y2="38" stroke={muted} strokeWidth="1.4" />
        </svg>
      );
    case 'conical_flask':
      return (
        <svg viewBox="0 0 64 56" className="w-14 h-12">
          <path d="M26 8 H38 V20 L50 45 Q51 48 47 48 H17 Q13 48 14 45 L26 20 Z" fill={fillSoft} stroke={stroke} strokeWidth="2" />
          <path d="M20 35 L44 35 L48 46 H16 Z" fill="#fce7f3" opacity="0.8" />
          <line x1="24" y1="8" x2="40" y2="8" stroke={stroke} strokeWidth="2.2" strokeLinecap="round" />
        </svg>
      );
    case 'burette':
      return (
        <svg viewBox="0 0 64 56" className="w-14 h-12">
          <rect x="28" y="4" width="8" height="36" fill={fillSoft} stroke={stroke} strokeWidth="1.8" />
          <rect x="29" y="16" width="6" height="23" fill="#dbeafe" />
          <line x1="24" y1="38" x2="40" y2="38" stroke={stroke} strokeWidth="2.4" strokeLinecap="round" />
          <path d="M30 40 L32 50 L34 40" fill="none" stroke={stroke} strokeWidth="1.8" />
          {[10, 16, 22, 28, 34].map((y) => (
            <line key={y} x1="29" y1={y} x2="33" y2={y} stroke={muted} strokeWidth="1" />
          ))}
        </svg>
      );
    case 'pipette':
      return (
        <svg viewBox="0 0 64 56" className="w-14 h-12">
          <path d="M30 4 H34 V20 Q39 27 34 34 V48 L32 52 L30 48 V34 Q25 27 30 20 Z" fill={fillSoft} stroke={stroke} strokeWidth="1.8" />
          <line x1="28" y1="12" x2="36" y2="12" stroke="#dc2626" strokeWidth="1.4" />
        </svg>
      );
    case 'test_tube':
      return (
        <svg viewBox="0 0 64 56" className="w-14 h-12">
          <rect x="24" y="6" width="16" height="38" rx="8" fill={fillSoft} stroke={stroke} strokeWidth="2" />
          <line x1="22" y1="6" x2="42" y2="6" stroke={stroke} strokeWidth="2.2" strokeLinecap="round" />
          <path d="M25 26 H39 V38 A7 7 0 0 1 25 38 Z" fill="#dbeafe" />
          <circle cx="30" cy="31" r="1.5" fill="#2563eb" />
          <circle cx="34" cy="29" r="1.2" fill="#2563eb" />
        </svg>
      );
    case 'bunsen_burner':
      return (
        <svg viewBox="0 0 64 56" className="w-14 h-12">
          <path d="M32 6 Q40 16 32 24 Q24 16 32 6 Z" fill="#fed7aa" stroke="#ea580c" strokeWidth="1.5" />
          <path d="M32 13 Q36 18 32 23 Q28 18 32 13 Z" fill="#93c5fd" />
          <rect x="28" y="24" width="8" height="19" fill={fillSoft} stroke={stroke} strokeWidth="1.8" />
          <path d="M18 48 H46 L41 43 H23 Z" fill="#e5e5e5" stroke={stroke} strokeWidth="1.8" />
        </svg>
      );
    case 'tripod':
      return (
        <svg viewBox="0 0 64 56" className="w-14 h-12">
          <ellipse cx="32" cy="18" rx="18" ry="4" fill={fillSoft} stroke={stroke} strokeWidth="2" />
          <line x1="18" y1="20" x2="12" y2="48" stroke={stroke} strokeWidth="2.2" strokeLinecap="round" />
          <line x1="32" y1="22" x2="32" y2="49" stroke={stroke} strokeWidth="2.2" strokeLinecap="round" />
          <line x1="46" y1="20" x2="52" y2="48" stroke={stroke} strokeWidth="2.2" strokeLinecap="round" />
        </svg>
      );
    case 'tongs':
      return (
        <svg viewBox="0 0 64 56" className="w-14 h-12">
          <path d="M14 14 Q28 24 44 40" fill="none" stroke={stroke} strokeWidth="2.2" strokeLinecap="round" />
          <path d="M18 10 Q32 20 48 36" fill="none" stroke={stroke} strokeWidth="2.2" strokeLinecap="round" />
          <circle cx="28" cy="23" r="3" fill={fillSoft} stroke={stroke} strokeWidth="1.8" />
          <circle cx="15" cy="12" r="4" fill="none" stroke={muted} strokeWidth="1.5" />
          <circle cx="48" cy="40" r="4" fill="none" stroke={muted} strokeWidth="1.5" />
        </svg>
      );
    case 'clamp_stand':
      return (
        <svg viewBox="0 0 64 56" className="w-14 h-12">
          <rect x="12" y="44" width="40" height="5" rx="1" fill="#e5e5e5" stroke={stroke} strokeWidth="1.8" />
          <line x1="22" y1="44" x2="22" y2="8" stroke={stroke} strokeWidth="2.4" strokeLinecap="round" />
          <line x1="22" y1="16" x2="44" y2="16" stroke={stroke} strokeWidth="2.2" strokeLinecap="round" />
          <rect x="38" y="13" width="8" height="6" rx="1" fill={fillSoft} stroke={stroke} strokeWidth="1.6" />
        </svg>
      );
    case 'pendulum_bob':
      return (
        <svg viewBox="0 0 64 56" className="w-14 h-12">
          <line x1="18" y1="8" x2="46" y2="8" stroke={stroke} strokeWidth="2.4" />
          <line x1="32" y1="8" x2="32" y2="33" stroke={muted} strokeWidth="1.6" />
          <circle cx="32" cy="40" r="8" fill="#fef08a" stroke={stroke} strokeWidth="2" />
        </svg>
      );
    case 'meter_scale':
      return (
        <svg viewBox="0 0 64 56" className="w-14 h-12">
          <rect x="6" y="21" width="52" height="14" rx="2" fill={fillSoft} stroke={stroke} strokeWidth="1.8" />
          {[12, 18, 24, 30, 36, 42, 48, 52].map((x, i) => (
            <line key={x} x1={x} y1="21" x2={x} y2={i % 2 === 0 ? 29 : 26} stroke={stroke} strokeWidth="1.4" />
          ))}
        </svg>
      );
    case 'stopwatch':
      return (
        <svg viewBox="0 0 64 56" className="w-14 h-12">
          <rect x="28" y="6" width="8" height="4" rx="1" fill={stroke} />
          <circle cx="32" cy="30" r="17" fill={fillSoft} stroke={stroke} strokeWidth="2" />
          <line x1="32" y1="30" x2="32" y2="19" stroke={stroke} strokeWidth="2" strokeLinecap="round" />
          <line x1="32" y1="30" x2="41" y2="33" stroke="#dc2626" strokeWidth="1.6" strokeLinecap="round" />
          <circle cx="32" cy="30" r="2" fill={stroke} />
        </svg>
      );
    case 'protractor':
      return (
        <svg viewBox="0 0 64 56" className="w-14 h-12">
          <path d="M10 38 A22 22 0 0 1 54 38 Z" fill={fillSoft} stroke={stroke} strokeWidth="2" />
          <path d="M20 38 A12 12 0 0 1 44 38" fill="none" stroke={muted} strokeWidth="1.2" strokeDasharray="2 2" />
          <line x1="32" y1="38" x2="32" y2="16" stroke={muted} strokeWidth="1.2" />
          <line x1="32" y1="38" x2="45" y2="24" stroke="#2563eb" strokeWidth="1.6" />
        </svg>
      );
    case 'battery':
      return (
        <svg viewBox="0 0 64 56" className="w-14 h-12">
          <rect x="14" y="18" width="36" height="24" rx="3" fill={fillSoft} stroke={stroke} strokeWidth="2" />
          <rect x="20" y="13" width="6" height="5" fill="#dc2626" />
          <rect x="38" y="13" width="6" height="5" fill={stroke} />
          <text x="23" y="34" fontSize="12" textAnchor="middle" fill="#dc2626" fontWeight="bold">+</text>
          <text x="41" y="34" fontSize="12" textAnchor="middle" fill={stroke} fontWeight="bold">−</text>
        </svg>
      );
    case 'ammeter':
    case 'voltmeter':
      return (
        <svg viewBox="0 0 64 56" className="w-14 h-12">
          <rect x="12" y="10" width="40" height="36" rx="4" fill={fillSoft} stroke={stroke} strokeWidth="2" />
          <path d="M20 34 A12 12 0 0 1 44 34" fill="none" stroke={muted} strokeWidth="1.5" />
          <line x1="32" y1="34" x2="39" y2="22" stroke={icon === 'ammeter' ? '#2563eb' : '#dc2626'} strokeWidth="2" strokeLinecap="round" />
          <text x="32" y="43" fontSize="9" textAnchor="middle" fontFamily="monospace" fontWeight="bold" fill={stroke}>
            {icon === 'ammeter' ? 'A' : 'V'}
          </text>
        </svg>
      );
    case 'rheostat':
      return (
        <svg viewBox="0 0 64 56" className="w-14 h-12">
          <rect x="12" y="24" width="40" height="14" rx="2" fill={fillSoft} stroke={stroke} strokeWidth="2" />
          <path d="M16 31 L20 26 L24 36 L28 26 L32 36 L36 26 L40 36 L44 26 L48 31" fill="none" stroke={muted} strokeWidth="1.5" />
          <line x1="12" y1="16" x2="52" y2="16" stroke={stroke} strokeWidth="2" />
          <rect x="28" y="12" width="8" height="12" rx="1" fill="#171717" />
        </svg>
      );
    case 'switch_key':
      return (
        <svg viewBox="0 0 64 56" className="w-14 h-12">
          <rect x="14" y="32" width="36" height="10" rx="2" fill={fillSoft} stroke={stroke} strokeWidth="2" />
          <circle cx="22" cy="30" r="3" fill={stroke} />
          <circle cx="42" cy="30" r="3" fill={stroke} />
          <line x1="22" y1="30" x2="40" y2="18" stroke={stroke} strokeWidth="2.6" strokeLinecap="round" />
        </svg>
      );
    case 'wire':
      return (
        <svg viewBox="0 0 64 56" className="w-14 h-12">
          <path d="M10 38 C20 10, 44 48, 54 18" fill="none" stroke="#dc2626" strokeWidth="2.4" strokeLinecap="round" />
          <circle cx="10" cy="38" r="3" fill={stroke} />
          <circle cx="54" cy="18" r="3" fill={stroke} />
        </svg>
      );
    case 'prism':
      return (
        <svg viewBox="0 0 64 56" className="w-14 h-12">
          <polygon points="32,10 52,44 12,44" fill="#e0f2fe" stroke={stroke} strokeWidth="2" />
          <line x1="6" y1="30" x2="22" y2="27" stroke={stroke} strokeWidth="2" />
          <line x1="42" y1="27" x2="58" y2="22" stroke="#dc2626" strokeWidth="1.6" />
          <line x1="43" y1="29" x2="58" y2="28" stroke="#16a34a" strokeWidth="1.6" />
          <line x1="44" y1="31" x2="58" y2="34" stroke="#2563eb" strokeWidth="1.6" />
        </svg>
      );
    case 'ray_box':
      return (
        <svg viewBox="0 0 64 56" className="w-14 h-12">
          <rect x="8" y="18" width="28" height="20" rx="2" fill="#e5e5e5" stroke={stroke} strokeWidth="2" />
          <polygon points="36,24 56,16 56,40 36,32" fill="#fef08a" opacity="0.7" />
          <line x1="36" y1="28" x2="56" y2="28" stroke="#eab308" strokeWidth="2" />
        </svg>
      );
    case 'model_kit':
      return (
        <svg viewBox="0 0 64 56" className="w-14 h-12">
          <line x1="32" y1="26" x2="18" y2="40" stroke={stroke} strokeWidth="2.2" />
          <line x1="32" y1="26" x2="46" y2="40" stroke={stroke} strokeWidth="2.2" />
          <line x1="32" y1="26" x2="32" y2="10" stroke={stroke} strokeWidth="2.2" />
          <circle cx="32" cy="26" r="7" fill="#dc2626" stroke={stroke} strokeWidth="1.8" />
          <circle cx="18" cy="40" r="5" fill={fillSoft} stroke={stroke} strokeWidth="1.8" />
          <circle cx="46" cy="40" r="5" fill={fillSoft} stroke={stroke} strokeWidth="1.8" />
          <circle cx="32" cy="10" r="5" fill="#2563eb" stroke={stroke} strokeWidth="1.8" />
        </svg>
      );
    case 'indicator_bottle':
      return (
        <svg viewBox="0 0 64 56" className="w-14 h-12">
          <rect x="27" y="8" width="10" height="8" rx="1" fill={stroke} />
          <path d="M26 16 H38 L44 26 V46 Q44 48 41 48 H23 Q20 48 20 46 V26 Z" fill={fillSoft} stroke={stroke} strokeWidth="1.8" />
          <rect x="22" y="30" width="20" height="10" fill="#fce7f3" stroke="#db2777" strokeWidth="1" />
        </svg>
      );
    case 'wash_bottle':
      return (
        <svg viewBox="0 0 64 56" className="w-14 h-12">
          <rect x="22" y="20" width="20" height="28" rx="4" fill={fillSoft} stroke={stroke} strokeWidth="1.8" />
          <path d="M32 20 V10 H48 L52 14" fill="none" stroke={stroke} strokeWidth="2" strokeLinecap="round" />
          <rect x="23" y="32" width="18" height="15" rx="2" fill="#dbeafe" />
        </svg>
      );
    case 'dropper':
      return (
        <svg viewBox="0 0 64 56" className="w-14 h-12">
          <ellipse cx="42" cy="16" rx="7" ry="10" transform="rotate(42 42 16)" fill="#404040" stroke={stroke} strokeWidth="1.6" />
          <path d="M36 22 L16 44 L12 48 L18 44 L38 24 Z" fill={fillSoft} stroke={stroke} strokeWidth="1.8" />
          <circle cx="11" cy="51" r="2" fill="#2563eb" />
        </svg>
      );
    case 'thermometer':
      return (
        <svg viewBox="0 0 64 56" className="w-14 h-12">
          <rect x="28" y="6" width="8" height="32" rx="4" fill={fillSoft} stroke={stroke} strokeWidth="1.8" />
          <circle cx="32" cy="42" r="7" fill="#dc2626" stroke={stroke} strokeWidth="1.8" />
          <rect x="30.5" y="18" width="3" height="20" fill="#dc2626" />
        </svg>
      );
    case 'safety_goggles':
      return (
        <svg viewBox="0 0 64 56" className="w-14 h-12">
          <rect x="8" y="20" width="20" height="16" rx="5" fill="#e0f2fe" stroke={stroke} strokeWidth="2" />
          <rect x="36" y="20" width="20" height="16" rx="5" fill="#e0f2fe" stroke={stroke} strokeWidth="2" />
          <path d="M28 28 Q32 23 36 28" fill="none" stroke={stroke} strokeWidth="2.2" />
        </svg>
      );
    case 'balance':
      return (
        <svg viewBox="0 0 64 56" className="w-14 h-12">
          <rect x="12" y="34" width="40" height="14" rx="2" fill={fillSoft} stroke={stroke} strokeWidth="2" />
          <rect x="18" y="26" width="28" height="4" rx="1" fill="#e5e5e5" stroke={stroke} strokeWidth="1.6" />
          <line x1="32" y1="30" x2="32" y2="34" stroke={stroke} strokeWidth="2" />
          <rect x="22" y="38" width="20" height="6" rx="1" fill="#171717" />
        </svg>
      );
    case 'microscope':
      return (
        <svg viewBox="0 0 64 56" className="w-14 h-12">
          <rect x="14" y="44" width="34" height="5" rx="1.5" fill="#e5e5e5" stroke={stroke} strokeWidth="1.8" />
          <path d="M40 44 Q46 28 36 16" fill="none" stroke={stroke} strokeWidth="3" strokeLinecap="round" />
          <rect x="24" y="10" width="8" height="20" rx="1" transform="rotate(18 28 20)" fill={fillSoft} stroke={stroke} strokeWidth="1.8" />
          <line x1="18" y1="35" x2="38" y2="35" stroke={stroke} strokeWidth="2.4" />
        </svg>
      );
    case 'slide':
      return (
        <svg viewBox="0 0 64 56" className="w-14 h-12">
          <rect x="8" y="22" width="48" height="14" rx="1.5" fill="#f0f9ff" stroke={stroke} strokeWidth="1.8" />
          <rect x="24" y="24" width="16" height="10" fill="#bbf7d0" opacity="0.7" stroke="#16a34a" strokeWidth="1" />
        </svg>
      );
    case 'petri_dish':
      return (
        <svg viewBox="0 0 64 56" className="w-14 h-12">
          <ellipse cx="32" cy="34" rx="22" ry="7" fill={fillSoft} stroke={stroke} strokeWidth="1.8" />
          <ellipse cx="32" cy="28" rx="22" ry="7" fill="#dcfce7" opacity="0.7" stroke={stroke} strokeWidth="1.8" />
        </svg>
      );
    case 'forceps':
      return (
        <svg viewBox="0 0 64 56" className="w-14 h-12">
          <path d="M48 10 Q30 22 14 42" fill="none" stroke={stroke} strokeWidth="2" strokeLinecap="round" />
          <path d="M48 10 Q36 28 18 46" fill="none" stroke={stroke} strokeWidth="2" strokeLinecap="round" />
        </svg>
      );
    case 'scalpel':
      return (
        <svg viewBox="0 0 64 56" className="w-14 h-12">
          <path d="M12 44 L36 20 L40 24 L16 48 Z" fill="#e5e5e5" stroke={stroke} strokeWidth="1.8" />
          <path d="M36 20 Q48 8 54 12 L40 24 Z" fill={fillSoft} stroke={stroke} strokeWidth="1.8" />
        </svg>
      );
    case 'cell_model':
      return (
        <svg viewBox="0 0 64 56" className="w-14 h-12">
          <ellipse cx="32" cy="28" rx="22" ry="16" fill="#dcfce7" stroke="#15803d" strokeWidth="2" />
          <circle cx="38" cy="26" r="7" fill="#c4b5fd" stroke="#5b21b6" strokeWidth="1.6" />
          <ellipse cx="22" cy="28" rx="8" ry="6" fill="#bae6fd" stroke="#0284c7" strokeWidth="1.4" />
          <ellipse cx="26" cy="18" rx="4" ry="2" fill="#22c55e" />
        </svg>
      );
    case 'heart_model':
      return (
        <svg viewBox="0 0 64 56" className="w-14 h-12">
          <path d="M32 48 C16 36, 12 24, 18 17 C24 11, 32 18, 32 22 C32 18, 40 11, 46 17 C52 24, 48 36, 32 48 Z" fill="#fecaca" stroke="#dc2626" strokeWidth="2" />
          <line x1="32" y1="22" x2="32" y2="46" stroke="#991b1b" strokeWidth="1.6" />
          <path d="M24 15 V8 M40 15 V8" stroke="#2563eb" strokeWidth="2.5" />
        </svg>
      );
    case 'stethoscope':
      return (
        <svg viewBox="0 0 64 56" className="w-14 h-12">
          <path d="M18 10 V22 C18 32, 34 32, 34 22 V10" fill="none" stroke={stroke} strokeWidth="2.2" strokeLinecap="round" />
          <path d="M26 30 V38 C26 46, 46 46, 46 34" fill="none" stroke={stroke} strokeWidth="2.2" strokeLinecap="round" />
          <circle cx="46" cy="30" r="6" fill={fillSoft} stroke={stroke} strokeWidth="2" />
        </svg>
      );
    case 'vernier_caliper':
      return (
        <svg viewBox="0 0 64 56" className="w-14 h-12">
          <rect x="6" y="20" width="52" height="9" rx="1" fill={fillSoft} stroke={stroke} strokeWidth="1.8" />
          <path d="M10 29 V46 L15 39 V29 Z" fill="#e5e5e5" stroke={stroke} strokeWidth="1.6" />
          <path d="M26 29 V46 L31 39 V29 Z" fill="#e5e5e5" stroke={stroke} strokeWidth="1.6" />
          <rect x="24" y="16" width="14" height="15" rx="1" fill="none" stroke={stroke} strokeWidth="1.8" />
        </svg>
      );
    case 'screw_gauge':
      return (
        <svg viewBox="0 0 64 56" className="w-14 h-12">
          <path d="M10 22 C10 42, 34 42, 34 22" fill="none" stroke={stroke} strokeWidth="3.2" strokeLinecap="round" />
          <rect x="34" y="17" width="16" height="10" rx="1" fill={fillSoft} stroke={stroke} strokeWidth="1.8" />
          <rect x="50" y="19" width="8" height="6" rx="1" fill="#e5e5e5" stroke={stroke} strokeWidth="1.5" />
          <line x1="16" y1="22" x2="34" y2="22" stroke={muted} strokeWidth="2" />
        </svg>
      );
    case 'inclined_plane':
      return (
        <svg viewBox="0 0 64 56" className="w-14 h-12">
          <polygon points="8,44 56,44 56,16" fill={fillSoft} stroke={stroke} strokeWidth="2" />
          <circle cx="38" cy="21" r="5" fill="#bae6fd" stroke={stroke} strokeWidth="1.8" />
        </svg>
      );
    case 'measuring_cylinder':
      return (
        <svg viewBox="0 0 64 56" className="w-14 h-12">
          <rect x="24" y="8" width="16" height="36" rx="2" fill={fillSoft} stroke={stroke} strokeWidth="1.8" />
          <rect x="25" y="24" width="14" height="19" fill="#bae6fd" opacity="0.7" />
          <line x1="18" y1="46" x2="46" y2="46" stroke={stroke} strokeWidth="2.4" strokeLinecap="round" />
        </svg>
      );
    case 'lens_mirror':
      return (
        <svg viewBox="0 0 64 56" className="w-14 h-12">
          <path d="M24 10 Q38 28 24 46 Q10 28 24 10 Z" fill="#e0f2fe" stroke={stroke} strokeWidth="1.8" />
          <path d="M44 10 Q34 28 44 46" fill="none" stroke={stroke} strokeWidth="2.6" strokeLinecap="round" />
        </svg>
      );
    case 'electroscope':
      return (
        <svg viewBox="0 0 64 56" className="w-14 h-12">
          <circle cx="32" cy="30" r="15" fill={fillSoft} stroke={stroke} strokeWidth="1.8" />
          <line x1="22" y1="10" x2="42" y2="10" stroke="#ca8a04" strokeWidth="3" strokeLinecap="round" />
          <line x1="32" y1="10" x2="32" y2="28" stroke="#ca8a04" strokeWidth="2" />
          <line x1="32" y1="28" x2="26" y2="39" stroke="#eab308" strokeWidth="2" />
          <line x1="32" y1="28" x2="38" y2="39" stroke="#eab308" strokeWidth="2" />
        </svg>
      );
    case 'funnel':
      return (
        <svg viewBox="0 0 64 56" className="w-14 h-12">
          <polygon points="12,12 52,12 36,30 36,48 28,48 28,30" fill={fillSoft} stroke={stroke} strokeWidth="1.8" />
        </svg>
      );
    case 'bulb':
      return (
        <svg viewBox="0 0 64 56" className="w-14 h-12">
          <circle cx="32" cy="24" r="13" fill="#fef08a" stroke={stroke} strokeWidth="1.8" />
          <rect x="26" y="37" width="12" height="9" rx="2" fill="#e5e5e5" stroke={stroke} strokeWidth="1.8" />
        </svg>
      );
    case 'salt_bridge':
      return (
        <svg viewBox="0 0 64 56" className="w-14 h-12">
          <path d="M16 44 V18 A16 12 0 0 1 48 18 V44" fill="none" stroke={stroke} strokeWidth="6" strokeLinecap="round" />
          <path d="M16 44 V18 A16 12 0 0 1 48 18 V44" fill="none" stroke="#dbeafe" strokeWidth="3" strokeLinecap="round" />
        </svg>
      );
    case 'bell_jar':
      return (
        <svg viewBox="0 0 64 56" className="w-14 h-12">
          <path d="M14 44 V28 A18 18 0 0 1 50 28 V44 Z" fill="#f0f9ff" stroke={stroke} strokeWidth="1.8" />
          <circle cx="32" cy="8" r="3" fill={stroke} />
          <line x1="8" y1="44" x2="56" y2="44" stroke={stroke} strokeWidth="2.4" />
        </svg>
      );
    case 'thermos':
      return (
        <svg viewBox="0 0 64 56" className="w-14 h-12">
          <rect x="20" y="14" width="24" height="32" rx="4" fill="#e5e5e5" stroke={stroke} strokeWidth="1.8" />
          <rect x="24" y="8" width="16" height="6" rx="2" fill="#dc2626" stroke={stroke} strokeWidth="1.5" />
          <line x1="32" y1="20" x2="32" y2="38" stroke="#dc2626" strokeWidth="2" />
        </svg>
      );
    case 'flower_sample':
      return (
        <svg viewBox="0 0 64 56" className="w-14 h-12">
          <circle cx="32" cy="24" r="7" fill="#fef08a" stroke={stroke} strokeWidth="1.6" />
          {[0, 72, 144, 216, 288].map((deg) => (
            <ellipse
              key={deg}
              cx={32 + Math.cos((deg * Math.PI) / 180) * 11}
              cy={24 + Math.sin((deg * Math.PI) / 180) * 11}
              rx="6"
              ry="4"
              fill="#fbcfe8"
              stroke="#db2777"
              strokeWidth="1.4"
            />
          ))}
          <line x1="32" y1="36" x2="32" y2="50" stroke="#16a34a" strokeWidth="2.4" />
        </svg>
      );
    case 'bp_cuff':
      return (
        <svg viewBox="0 0 64 56" className="w-14 h-12">
          <rect x="10" y="20" width="28" height="16" rx="4" fill="#404040" stroke={stroke} strokeWidth="1.8" />
          <circle cx="48" cy="28" r="9" fill={fillSoft} stroke={stroke} strokeWidth="1.8" />
          <line x1="48" y1="28" x2="53" y2="23" stroke="#dc2626" strokeWidth="1.8" />
        </svg>
      );
    case 'compass':
      return (
        <svg viewBox="0 0 64 56" className="w-14 h-12">
          <circle cx="32" cy="12" r="4" fill={stroke} />
          <line x1="32" y1="16" x2="18" y2="48" stroke={stroke} strokeWidth="2.2" strokeLinecap="round" />
          <line x1="32" y1="16" x2="46" y2="48" stroke={stroke} strokeWidth="2.2" strokeLinecap="round" />
          <path d="M20 34 A16 10 0 0 0 44 34" fill="none" stroke={muted} strokeWidth="1.5" />
        </svg>
      );
    case 'computer':
      return (
        <svg viewBox="0 0 64 56" className="w-14 h-12">
          <rect x="10" y="10" width="44" height="28" rx="3" fill="#e0f2fe" stroke={stroke} strokeWidth="2" />
          <line x1="22" y1="46" x2="42" y2="46" stroke={stroke} strokeWidth="2.4" strokeLinecap="round" />
          <line x1="32" y1="38" x2="32" y2="46" stroke={stroke} strokeWidth="2.2" />
        </svg>
      );
    case 'graph_sheet':
      return (
        <svg viewBox="0 0 64 56" className="w-14 h-12">
          <rect x="10" y="10" width="44" height="36" rx="2" fill={fillSoft} stroke={stroke} strokeWidth="1.8" />
          <line x1="16" y1="40" x2="48" y2="40" stroke={stroke} strokeWidth="1.4" />
          <line x1="20" y1="14" x2="20" y2="44" stroke={stroke} strokeWidth="1.4" />
          <path d="M20 38 Q32 34 46 16" fill="none" stroke="#2563eb" strokeWidth="2" />
        </svg>
      );
  }
};

export const ApparatusTable: React.FC<ApparatusTableProps> = ({ activeExperimentId }) => {
  const [scope, setScope] = useState<'active' | 'all'>('active');

  const activeMeta = LAB_EXPERIMENTS.find((e) => e.id === activeExperimentId);
  const activeItems = LAB_APPARATUS[activeExperimentId] || [];

  // Deduplicate complete lab apparatus list when viewing "All"
  const allUniqueItems: LabApparatusItem[] = (() => {
    const seen = new Set<string>();
    const out: LabApparatusItem[] = [];
    (Object.values(LAB_APPARATUS) as LabApparatusItem[][]).forEach((list) => {
      list.forEach((item) => {
        if (!seen.has(item.name)) {
          seen.add(item.name);
          out.push(item);
        }
      });
    });
    return out;
  })();

  const rows = scope === 'active' ? activeItems : allUniqueItems;

  return (
    <div className="w-full h-full bg-white overflow-y-auto pt-36 pb-20 px-4 sm:px-8">
      <div className="max-w-5xl mx-auto space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-neutral-200">
          <div>
            <h2 className="text-base font-semibold text-neutral-900">
              {scope === 'active'
                ? `${activeExperimentId === 'reactions' ? 'Chemical Reactions' : activeMeta?.title} — Instruments & Apparatus`
                : 'Complete Lab Instruments & Apparatus Inventory'}
            </h2>
            <p className="text-xs text-neutral-500">
              {rows.length} apparatus item{rows.length === 1 ? '' : 's'} with technical figures and usage
            </p>
          </div>
          <div className="inline-flex bg-neutral-100 border border-neutral-200 p-0.5 rounded-lg">
            <button
              type="button"
              onClick={() => setScope('active')}
              className={`px-3 py-1 text-xs font-medium rounded-md transition cursor-pointer ${
                scope === 'active' ? 'bg-white text-neutral-900 shadow-xs' : 'text-neutral-600 hover:text-neutral-900'
              }`}
            >
              This Practical
            </button>
            <button
              type="button"
              onClick={() => setScope('all')}
              className={`px-3 py-1 text-xs font-medium rounded-md transition cursor-pointer ${
                scope === 'all' ? 'bg-white text-neutral-900 shadow-xs' : 'text-neutral-600 hover:text-neutral-900'
              }`}
            >
              All Lab Items ({allUniqueItems.length})
            </button>
          </div>
        </div>

        <div className="border border-neutral-200 rounded-xl overflow-hidden bg-white">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-neutral-50 border-b border-neutral-200 text-[11px] font-semibold uppercase tracking-wide text-neutral-600">
                  <th className="py-2.5 px-3 w-10 text-center">#</th>
                  <th className="py-2.5 px-3 w-20 text-center">Figure</th>
                  <th className="py-2.5 px-3">Instrument / Item</th>
                  <th className="py-2.5 px-3 w-24">Lab</th>
                  <th className="py-2.5 px-3 w-20 text-center">Qty</th>
                  <th className="py-2.5 px-3">Purpose / Function</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-neutral-100 text-xs">
                {rows.map((item, idx) => (
                  <tr key={`${item.name}-${idx}`} className="hover:bg-neutral-50/80 transition">
                    <td className="py-2.5 px-3 text-center font-mono text-neutral-500 tabular-nums">
                      {idx + 1}
                    </td>
                    <td className="py-2 px-3">
                      <div className="flex items-center justify-center bg-neutral-50 border border-neutral-200 rounded-lg p-1">
                        <ApparatusFigure icon={item.icon} />
                      </div>
                    </td>
                    <td className="py-2.5 px-3">
                      <p className="font-semibold text-neutral-900">{item.name}</p>
                      {item.banglaName && (
                        <p className="text-[11px] text-neutral-500">{item.banglaName}</p>
                      )}
                    </td>
                    <td className="py-2.5 px-3">
                      <span className="inline-block px-2 py-0.5 rounded bg-neutral-100 border border-neutral-200 text-[10px] font-medium capitalize text-neutral-700">
                        {item.category}
                      </span>
                    </td>
                    <td className="py-2.5 px-3 text-center font-mono tabular-nums text-neutral-800">
                      {item.quantity}
                    </td>
                    <td className="py-2.5 px-3 text-neutral-700 leading-relaxed">
                      {item.purpose}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
};
