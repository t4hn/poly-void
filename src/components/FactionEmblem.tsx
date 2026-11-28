import React from 'react';
import { getFactionSpec } from '../game/factions';
import type { FactionName } from '../game/types';

interface FactionEmblemProps {
  faction: FactionName;
  size?: number;
  framed?: boolean;
  className?: string;
}

function renderFactionVector(faction: FactionName, color: string) {
  switch (faction) {
    case 'The Terran Directorate':
      // Shielded orbital crown / twin civic pillars & central star
      return (
        <>
          <polygon
            points="12,2.2 20,5.5 19,13.5 12,21.5 5,13.5 4,5.5"
            fill={color}
            fillOpacity="0.14"
            stroke={color}
            strokeWidth="1.5"
            strokeLinejoin="round"
          />
          <circle cx="12" cy="10.2" r="2.2" fill={color} />
          <path
            d="M8 14.2 L12 16.8 L16 14.2"
            fill="none"
            stroke={color}
            strokeWidth="1.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <line x1="12" y1="5.2" x2="12" y2="7.2" stroke={color} strokeWidth="1.4" strokeLinecap="round" />
        </>
      );

    case 'The Auroran Assembly':
      // Industrial hexagon + inner foundry gear diamond
      return (
        <>
          <polygon
            points="12,2 20.5,7 20.5,17 12,22 3.5,17 3.5,7"
            fill={color}
            fillOpacity="0.14"
            stroke={color}
            strokeWidth="1.5"
            strokeLinejoin="round"
          />
          <polygon
            points="12,6.4 16.6,12 12,17.6 7.4,12"
            fill="none"
            stroke={color}
            strokeWidth="1.45"
            strokeLinejoin="round"
          />
          <rect x="10.6" y="10.6" width="2.8" height="2.8" fill={color} />
        </>
      );

    case 'The Veil':
      // Enigmatic eclipsed eye / phase-ring triad
      return (
        <>
          <polygon
            points="12,2.4 21,12 12,21.6 3,12"
            fill={color}
            fillOpacity="0.12"
            stroke={color}
            strokeWidth="1.4"
            strokeLinejoin="round"
          />
          <ellipse
            cx="12"
            cy="12"
            rx="6.6"
            ry="3.4"
            fill="none"
            stroke={color}
            strokeWidth="1.4"
          />
          <circle cx="12" cy="12" r="1.9" fill={color} />
          <line x1="12" y1="4.5" x2="12" y2="7.5" stroke={color} strokeWidth="1.2" />
          <line x1="12" y1="16.5" x2="12" y2="19.5" stroke={color} strokeWidth="1.2" />
        </>
      );

    case 'The Elysian Commonwealth':
      // Three-petal biosphere rosette inside orbital ring
      return (
        <>
          <circle
            cx="12"
            cy="12"
            r="9.2"
            fill={color}
            fillOpacity="0.12"
            stroke={color}
            strokeWidth="1.4"
          />
          <path
            d="M12 5.4 C14.5 8.2 14.5 11.2 12 12.6 C9.5 11.2 9.5 8.2 12 5.4 Z"
            fill={color}
            fillOpacity="0.88"
          />
          <path
            d="M6.4 15.2 C8.5 12.2 11.1 11.5 12 12.8 C10.4 15.4 8.2 16.2 6.4 15.2 Z"
            fill={color}
            fillOpacity="0.72"
          />
          <path
            d="M17.6 15.2 C15.5 12.2 12.9 11.5 12 12.8 C13.6 15.4 15.8 16.2 17.6 15.2 Z"
            fill={color}
            fillOpacity="0.72"
          />
        </>
      );

    case 'The Corellian Bloc':
      // Twin interlocking commercial chevrons & vault diamond
      return (
        <>
          <rect
            x="4"
            y="4"
            width="16"
            height="16"
            rx="2.5"
            fill={color}
            fillOpacity="0.13"
            stroke={color}
            strokeWidth="1.4"
          />
          <polyline
            points="7.2,10 12,6.4 16.8,10"
            fill="none"
            stroke={color}
            strokeWidth="1.6"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <polyline
            points="7.2,14 12,17.6 16.8,14"
            fill="none"
            stroke={color}
            strokeWidth="1.6"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <circle cx="12" cy="12" r="1.6" fill={color} />
        </>
      );

    case 'The Reach Federation':
      // Swept frontier wings framing central 4-point marshal star
      return (
        <>
          <path
            d="M3.2 7.5 L9 10.5 L12 3.2 L15 10.5 L20.8 7.5 L16.8 15.5 L12 20.8 L7.2 15.5 Z"
            fill={color}
            fillOpacity="0.14"
            stroke={color}
            strokeWidth="1.45"
            strokeLinejoin="round"
          />
          <polygon
            points="12,8.4 13.4,11.6 16.6,13 13.4,14.4 12,17.6 10.6,14.4 7.4,13 10.6,11.6"
            fill={color}
          />
        </>
      );

    case 'The Unaligned':
    default:
      // Fractured independent ring with staggered frontier slash
      return (
        <>
          <path
            d="M17.8 6.4 A8.4 8.4 0 1 0 19.6 15.6"
            fill="none"
            stroke={color}
            strokeWidth="1.6"
            strokeLinecap="round"
          />
          <path
            d="M7.2 16.8 L16.8 7.2"
            stroke={color}
            strokeWidth="1.6"
            strokeLinecap="round"
          />
          <circle cx="17.8" cy="12" r="1.5" fill={color} />
          <circle cx="12" cy="12" r="2.2" fill="none" stroke={color} strokeWidth="1.35" />
        </>
      );
  }
}

export const FactionEmblem: React.FC<FactionEmblemProps> = ({
  faction,
  size = 18,
  framed = false,
  className = '',
}) => {
  const spec = getFactionSpec(faction);
  const svg = (
    <svg
      viewBox="0 0 24 24"
      width={size}
      height={size}
      aria-hidden="true"
      className="shrink-0 block"
    >
      {renderFactionVector(faction, spec.badgeColorCss)}
    </svg>
  );

  if (!framed) {
    return (
      <span
        data-faction-emblem={faction}
        title={spec.name}
        className={`inline-flex items-center justify-center shrink-0 ${className}`}
      >
        {svg}
      </span>
    );
  }

  return (
    <span
      data-faction-emblem={faction}
      title={spec.name}
      className={`inline-flex items-center justify-center rounded-md border shrink-0 ${className}`}
      style={{
        width: `${size + 10}px`,
        height: `${size + 10}px`,
        borderColor: spec.badgeBorderCss,
        backgroundColor: spec.badgeBgCss,
        boxShadow: `inset 0 0 10px ${spec.badgeBgCss}`,
      }}
    >
      {svg}
    </span>
  );
};
