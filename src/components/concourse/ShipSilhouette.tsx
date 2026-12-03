import React from 'react';
import type { ShipClassId } from '../../game/types';

export interface ShipSilhouetteProps {
  shipId: ShipClassId;
  active: boolean;
}

export const ShipSilhouette: React.FC<ShipSilhouetteProps> = ({ shipId, active }) => {
  const stroke = active ? '#34d399' : 'var(--hud-accent-soft)';
  const fill = active ? 'rgba(52, 211, 153, 0.14)' : 'rgba(56, 189, 248, 0.10)';
  const accent = active ? '#6ee7b7' : '#fbbf24';

  if (shipId === 'cobra_mk3') {
    return (
      <svg viewBox="0 0 88 52" className="w-20 h-12 shrink-0" aria-hidden="true">
        <polygon points="44,5 82,36 70,45 44,40 18,45 6,36" fill={fill} stroke={stroke} strokeWidth="1.6" />
        <polygon points="44,12 53,26 44,30 35,26" fill="none" stroke={accent} strokeWidth="1.2" />
        <line x1="20" y1="26" x2="20" y2="18" stroke={accent} strokeWidth="1.8" />
        <line x1="68" y1="26" x2="68" y2="18" stroke={accent} strokeWidth="1.8" />
        <rect x="31" y="42" width="8" height="4" fill={accent} opacity="0.85" />
        <rect x="49" y="42" width="8" height="4" fill={accent} opacity="0.85" />
      </svg>
    );
  }
  if (shipId === 'asp_explorer') {
    return (
      <svg viewBox="0 0 88 52" className="w-20 h-12 shrink-0" aria-hidden="true">
        <polygon points="44,6 64,20 79,34 62,44 26,44 9,34 24,20" fill={fill} stroke={stroke} strokeWidth="1.6" />
        <polygon points="15,24 23,19 23,39 15,35" fill={fill} stroke={stroke} strokeWidth="1.2" />
        <polygon points="73,24 65,19 65,39 73,35" fill={fill} stroke={stroke} strokeWidth="1.2" />
        <ellipse cx="44" cy="19" rx="7" ry="6" fill="none" stroke={accent} strokeWidth="1.2" />
        <rect x="33" y="44" width="6" height="4" fill={accent} opacity="0.85" />
        <rect x="49" y="44" width="6" height="4" fill={accent} opacity="0.85" />
      </svg>
    );
  }
  if (shipId === 'python_corvette') {
    return (
      <svg viewBox="0 0 88 52" className="w-20 h-12 shrink-0" aria-hidden="true">
        <polygon points="44,3 59,17 77,32 72,46 16,46 11,32 29,17" fill={fill} stroke={stroke} strokeWidth="1.7" />
        <polygon points="44,12 52,29 44,35 36,29" fill="none" stroke={accent} strokeWidth="1.3" />
        <line x1="20" y1="26" x2="20" y2="16" stroke={accent} strokeWidth="1.7" />
        <line x1="31" y1="19" x2="31" y2="10" stroke={accent} strokeWidth="1.7" />
        <line x1="57" y1="19" x2="57" y2="10" stroke={accent} strokeWidth="1.7" />
        <line x1="68" y1="26" x2="68" y2="16" stroke={accent} strokeWidth="1.7" />
        <rect x="27" y="46" width="5" height="3.5" fill={accent} opacity="0.9" />
        <rect x="37" y="46" width="5" height="3.5" fill={accent} opacity="0.9" />
        <rect x="46" y="46" width="5" height="3.5" fill={accent} opacity="0.9" />
        <rect x="56" y="46" width="5" height="3.5" fill={accent} opacity="0.9" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 88 52" className="w-20 h-12 shrink-0" aria-hidden="true">
      <polygon points="44,6 70,38 56,43 44,37 32,43 18,38" fill={fill} stroke={stroke} strokeWidth="1.6" />
      <polygon points="44,13 49,27 44,30 39,27" fill="none" stroke={accent} strokeWidth="1.2" />
      <line x1="33" y1="25" x2="33" y2="17" stroke={accent} strokeWidth="1.7" />
      <line x1="55" y1="25" x2="55" y2="17" stroke={accent} strokeWidth="1.7" />
      <rect x="39" y="40" width="10" height="4" fill={accent} opacity="0.85" />
    </svg>
  );
};
