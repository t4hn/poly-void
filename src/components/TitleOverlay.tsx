import React, { useEffect, useState } from 'react';
import {
  DEFAULT_CAPTAIN_NAME,
  DEFAULT_SHIP_CUSTOM_NAME,
  MAX_IDENTITY_NAME_LENGTH,
  formatCommanderCallsign,
  parseSectorSeedInput,
  rollRandomCaptainName,
  rollRandomCareerIdentity,
  rollRandomShipName,
  sanitizeCaptainName,
  sanitizeShipCustomName,
} from '../game/identity';
import { rollRandomSectorSeed } from '../game/galaxy';
import type { StarSystem } from '../game/types';

export interface SavedCareerSummary {
  captainName: string;
  customShipName: string;
  shipClassName: string;
  systemName: string;
  credits: number;
  cargoUsed: number;
}

export interface NewCareerConfig {
  captainName: string;
  customShipName: string;
  sectorSeed: number;
}

interface TitleOverlayProps {
  mode: 'title' | 'create';
  invertPitch: boolean;
  sectorSeed: number;
  starterSystem: StarSystem;
  savedSummary: SavedCareerSummary | null;
  draftSeed: number;
  previewSystem: StarSystem;
  onEnterCreate: () => void;
  onBackToTitle: () => void;
  onChangeDraftSeed: (seed: number) => void;
  onToggleInvertPitch: () => void;
  onContinue: () => void;
  onLaunchNewCareer: (config: NewCareerConfig) => void;
}

export const TitleOverlay: React.FC<TitleOverlayProps> = ({
  mode,
  invertPitch,
  sectorSeed,
  starterSystem,
  savedSummary,
  draftSeed,
  previewSystem,
  onEnterCreate,
  onBackToTitle,
  onChangeDraftSeed,
  onToggleInvertPitch,
  onContinue,
  onLaunchNewCareer,
}) => {
  const [captainInput, setCaptainInput] = useState<string>(() => rollRandomCaptainName());
  const [shipInput, setShipInput] = useState<string>(() => rollRandomShipName());
  const [seedInput, setSeedInput] = useState<string>(() => String(draftSeed));
  const [seedNote, setSeedNote] = useState<string | null>(null);

  useEffect(() => {
    setSeedInput(String(draftSeed));
  }, [draftSeed]);

  useEffect(() => {
    if (mode === 'create') {
      const fresh = rollRandomCareerIdentity();
      setCaptainInput(fresh.captainName);
      setShipInput(fresh.customShipName);
      setSeedNote(null);
    }
  }, [mode]);

  const activeSystemName = savedSummary ? savedSummary.systemName : starterSystem.name;
  const parsedTypedSeed = parseSectorSeedInput(seedInput);
  const seedInputDirty = parsedTypedSeed !== null && parsedTypedSeed !== draftSeed;

  const commitSeedInput = (): number => {
    const parsed = parseSectorSeedInput(seedInput);
    if (parsed === null) {
      setSeedInput(String(draftSeed));
      setSeedNote('Enter a numeric seed or phrase to generate a sector.');
      return draftSeed;
    }
    setSeedNote(null);
    setSeedInput(String(parsed));
    if (parsed !== draftSeed) {
      onChangeDraftSeed(parsed);
    }
    return parsed;
  };

  const handleRollSeed = () => {
    const nextSeed = rollRandomSectorSeed(draftSeed);
    setSeedNote(null);
    setSeedInput(String(nextSeed));
    onChangeDraftSeed(nextSeed);
  };

  const handleSubmitCareer = (e: React.FormEvent) => {
    e.preventDefault();
    const resolvedSeed = commitSeedInput();
    onLaunchNewCareer({
      captainName: sanitizeCaptainName(captainInput || DEFAULT_CAPTAIN_NAME),
      customShipName: sanitizeShipCustomName(shipInput || DEFAULT_SHIP_CUSTOM_NAME),
      sectorSeed: resolvedSeed,
    });
  };

  return (
    <div className="fixed inset-0 z-20 pointer-events-none flex flex-col justify-between p-6 md:p-10">
      {/* Top-left sector telemetry indicator */}
      <div
        data-testid="title-sector-seed"
        className="font-mono-tech text-[11px] tracking-[0.22em] uppercase text-[var(--hud-accent-soft)]/85 [text-shadow:0_2px_10px_rgba(6,10,20,0.95)]"
      >
        {mode === 'create'
          ? `CAREER INITIALIZATION · SEED #${draftSeed}`
          : `SECTOR SEED #${sectorSeed} · ${activeSystemName.toUpperCase()} CORRIDOR`}
      </div>

      {/* Left-Rail Dossier / Character Creation Container (keeps center & right 3D backdrop unobstructed) */}
      <div className="my-auto w-full">
        {mode === 'title' ? (
          <section
            aria-label="Poly Void Title Dossier"
            data-testid="title-dossier-panel"
            className="w-full max-w-[420px] rounded-xl bg-[#060a14]/76 backdrop-blur-md border border-slate-700/65 p-5 md:p-6 pointer-events-auto shadow-2xl"
          >
            {/* Geometric Emblem & Wordmark */}
            <div className="pb-4 mb-4 border-b border-slate-700/60">
              <svg
                viewBox="0 0 360 92"
                className="w-full max-w-[330px] h-auto"
                aria-label="Poly Void"
              >
                <g transform="translate(42, 46)">
                  <polygon
                    points="0,-32 28,-16 28,16 0,32 -28,16 -28,-16"
                    fill="var(--hud-surface)"
                    stroke="var(--hud-accent)"
                    strokeWidth="2"
                  />
                  <polygon
                    points="0,-21 18,-10.5 18,10.5 0,21 -18,10.5 -18,-10.5"
                    fill="none"
                    stroke="#94a3b8"
                    strokeWidth="1.2"
                    strokeOpacity="0.6"
                  />
                  <rect
                    x="-10"
                    y="-4.5"
                    width="20"
                    height="9"
                    fill="#090d16"
                    stroke="#f59e0b"
                    strokeWidth="1.5"
                  />
                  <line x1="-10" y1="0" x2="-3.5" y2="0" stroke="var(--hud-accent)" strokeWidth="1.5" />
                  <line x1="3.5" y1="0" x2="10" y2="0" stroke="var(--hud-accent)" strokeWidth="1.5" />
                  <line x1="-28" y1="0" x2="-40" y2="0" stroke="#64748b" strokeWidth="2" />
                  <line x1="28" y1="0" x2="40" y2="0" stroke="#64748b" strokeWidth="2" />
                </g>

                <text
                  x="96"
                  y="42"
                  fill="#f8fafc"
                  fontSize="28"
                  fontWeight="700"
                  letterSpacing="4"
                  fontFamily="Space Grotesk, sans-serif"
                >
                  POLY
                </text>
                <text
                  x="98"
                  y="66"
                  fill="var(--hud-accent)"
                  fontSize="15"
                  fontWeight="600"
                  letterSpacing="7"
                  fontFamily="JetBrains Mono, monospace"
                >
                  VOID
                </text>
              </svg>
            </div>

            {savedSummary ? (
              <div
                data-testid="saved-log-banner"
                className="mb-4 rounded-lg bg-[#090e1a]/90 border border-emerald-400/40 p-3.5 font-mono-tech text-xs space-y-1.5"
              >
                <div className="flex items-center justify-between gap-2 text-[10px] uppercase tracking-[0.18em] text-emerald-300 pb-1.5 border-b border-slate-800">
                  <span>Commander Log Restored</span>
                  <span className="text-slate-400">Seed #{sectorSeed}</span>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-slate-400 uppercase text-[10px]">Captain</span>
                  <span className="text-slate-100 font-semibold truncate">
                    {formatCommanderCallsign(savedSummary.captainName)}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-slate-400 uppercase text-[10px]">Vessel</span>
                  <span className="text-[var(--hud-accent-soft)] font-semibold truncate">
                    {savedSummary.customShipName} · {savedSummary.shipClassName}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-2 tabular-nums">
                  <span className="text-slate-400 uppercase text-[10px]">Status</span>
                  <span className="text-emerald-200 truncate">
                    {savedSummary.systemName} · {savedSummary.credits.toFixed(1)} Cr ·{' '}
                    {savedSummary.cargoUsed}t
                  </span>
                </div>
              </div>
            ) : (
              <div
                data-testid="fresh-sector-dossier"
                className="mb-4 rounded-lg bg-[#090e1a]/88 border border-slate-700/65 p-3.5 font-mono-tech text-xs space-y-1.5"
              >
                <div className="flex items-center justify-between gap-2 text-[10px] uppercase tracking-[0.18em] text-[var(--hud-accent-soft)] pb-1.5 border-b border-slate-800">
                  <span>Uncharted Career Slot</span>
                  <span className="text-slate-400">Seed #{sectorSeed}</span>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-slate-400 uppercase text-[10px]">Starting Sector</span>
                  <span className="text-slate-100 font-semibold">{starterSystem.name}</span>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-slate-400 uppercase text-[10px]">Starter Hull</span>
                  <span className="text-slate-300">Kestrel Courier</span>
                </div>
              </div>
            )}

            {/* Primary & Secondary Actions */}
            <div className="space-y-2.5">
              {savedSummary ? (
                <button
                  type="button"
                  data-start="true"
                  data-testid="title-continue-btn"
                  onClick={(e) => {
                    e.currentTarget.blur();
                    onContinue();
                  }}
                  className="w-full min-h-[44px] rounded-md px-5 py-2.5 hud-btn-primary border font-bold tracking-[0.18em] text-sm uppercase transition-colors cursor-pointer whitespace-nowrap"
                >
                  Continue Flight
                </button>
              ) : (
                <button
                  type="button"
                  data-start="true"
                  data-testid="title-new-game-btn"
                  onClick={(e) => {
                    e.currentTarget.blur();
                    onEnterCreate();
                  }}
                  className="w-full min-h-[44px] rounded-md px-5 py-2.5 hud-btn-primary border font-bold tracking-[0.18em] text-sm uppercase transition-colors cursor-pointer whitespace-nowrap"
                >
                  New Game
                </button>
              )}

              <div className="flex items-center gap-2.5">
                {savedSummary && (
                  <button
                    type="button"
                    data-testid="title-new-game-btn"
                    onClick={(e) => {
                      e.currentTarget.blur();
                      onEnterCreate();
                    }}
                    className="flex-1 min-h-[40px] rounded-md px-3.5 py-2 font-mono-tech text-xs tracking-[0.14em] uppercase border bg-[#090d16]/85 border-slate-600/60 text-slate-200 hud-btn-ghost transition-colors cursor-pointer whitespace-nowrap"
                  >
                    New Game
                  </button>
                )}

                <button
                  type="button"
                  data-testid="title-pitch-btn"
                  onClick={(e) => {
                    e.currentTarget.blur();
                    onToggleInvertPitch();
                  }}
                  aria-pressed={invertPitch}
                  className={`flex-1 min-h-[40px] rounded-md px-3.5 py-2 font-mono-tech text-xs tracking-[0.12em] uppercase border transition-colors cursor-pointer whitespace-nowrap ${
                    invertPitch
                      ? 'bg-amber-500/20 border-amber-400/70 text-amber-200'
                      : 'bg-[#090d16]/85 border-slate-600/60 text-slate-300 hud-btn-ghost'
                  }`}
                >
                  Pitch: {invertPitch ? 'Inverted' : 'Standard'}
                </button>
              </div>
            </div>
          </section>
        ) : (
          <form
            onSubmit={handleSubmitCareer}
            aria-label="Character Creation and Sector Setup"
            data-testid="character-creation-panel"
            className="w-full max-w-[468px] max-h-[calc(100vh-7.5rem)] overflow-y-auto rounded-xl bg-[#060a14]/84 backdrop-blur-md border border-slate-700/70 p-5 md:p-6 pointer-events-auto shadow-2xl space-y-4"
          >
            {/* Creation Header */}
            <div className="flex items-start justify-between gap-3 pb-3 border-b border-slate-700/65">
              <div>
                <div className="font-mono-tech text-[10px] tracking-[0.2em] uppercase text-[var(--hud-accent-soft)]">
                  New Career Registry
                </div>
                <h2 className="text-xl font-bold tracking-wide text-slate-50 mt-0.5">
                  Commander &amp; Vessel Setup
                </h2>
              </div>
              <button
                type="button"
                data-testid="create-back-btn"
                onClick={onBackToTitle}
                className="min-h-[40px] rounded-md px-3 py-1.5 bg-[#090d16] border border-slate-600/70 hud-btn-ghost font-mono-tech text-xs uppercase tracking-wider text-slate-300 transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                ← Back
              </button>
            </div>

            {savedSummary && (
              <div className="rounded-md px-3 py-2 bg-amber-500/12 border border-amber-400/45 font-mono-tech text-[11px] text-amber-200 leading-snug">
                Launching a new career will replace your saved log at{' '}
                <span className="font-semibold text-amber-100">{savedSummary.systemName}</span>.
              </div>
            )}

            {/* Captain & Ship Name Inputs */}
            <div className="space-y-3">
              <div>
                <label
                  htmlFor="create-captain-name"
                  className="block font-mono-tech text-[10px] uppercase tracking-[0.18em] text-slate-400 mb-1.5"
                >
                  Captain Name
                </label>
                <div className="flex items-center gap-2">
                  <input
                    id="create-captain-name"
                    type="text"
                    data-testid="create-captain-input"
                    value={captainInput}
                    maxLength={MAX_IDENTITY_NAME_LENGTH}
                    placeholder={DEFAULT_CAPTAIN_NAME}
                    onChange={(e) => setCaptainInput(e.currentTarget.value)}
                    className="flex-1 min-h-[40px] rounded-md px-3 py-2 bg-[#090e1a] border border-slate-600/70 focus:border-[var(--hud-accent)] focus:outline-none text-sm font-medium text-slate-100 placeholder:text-slate-500"
                  />
                  <button
                    type="button"
                    data-testid="randomize-captain-btn"
                    onClick={() => setCaptainInput((prev) => rollRandomCaptainName(prev))}
                    className="min-h-[40px] rounded-md px-3 py-2 bg-[#090d16] border border-slate-600/70 hud-btn-ghost font-mono-tech text-[11px] uppercase tracking-wider text-[var(--hud-accent-soft)] transition-colors cursor-pointer whitespace-nowrap shrink-0"
                  >
                    Random
                  </button>
                </div>
              </div>

              <div>
                <label
                  htmlFor="create-ship-name"
                  className="block font-mono-tech text-[10px] uppercase tracking-[0.18em] text-slate-400 mb-1.5"
                >
                  Ship Name <span className="text-slate-500">· Kestrel Courier</span>
                </label>
                <div className="flex items-center gap-2">
                  <input
                    id="create-ship-name"
                    type="text"
                    data-testid="create-ship-input"
                    value={shipInput}
                    maxLength={MAX_IDENTITY_NAME_LENGTH}
                    placeholder={DEFAULT_SHIP_CUSTOM_NAME}
                    onChange={(e) => setShipInput(e.currentTarget.value)}
                    className="flex-1 min-h-[40px] rounded-md px-3 py-2 bg-[#090e1a] border border-slate-600/70 focus:border-[var(--hud-accent)] focus:outline-none text-sm font-medium text-slate-100 placeholder:text-slate-500"
                  />
                  <button
                    type="button"
                    data-testid="randomize-ship-btn"
                    onClick={() => setShipInput((prev) => rollRandomShipName(prev))}
                    className="min-h-[40px] rounded-md px-3 py-2 bg-[#090d16] border border-slate-600/70 hud-btn-ghost font-mono-tech text-[11px] uppercase tracking-wider text-[var(--hud-accent-soft)] transition-colors cursor-pointer whitespace-nowrap shrink-0"
                  >
                    Random
                  </button>
                </div>
              </div>

              <button
                type="button"
                data-testid="randomize-both-btn"
                onClick={() => {
                  setCaptainInput((prev) => rollRandomCaptainName(prev));
                  setShipInput((prev) => rollRandomShipName(prev));
                }}
                className="w-full min-h-[40px] rounded-md px-3 py-2 bg-[#090e1a]/90 border border-slate-700/80 hover:border-[var(--hud-border-strong)] font-mono-tech text-[11px] uppercase tracking-[0.16em] text-slate-200 transition-colors cursor-pointer whitespace-nowrap"
              >
                Randomize Captain &amp; Ship Names
              </button>
            </div>

            {/* Sector Seed & Starter System Preview */}
            <div className="rounded-lg bg-[#090e1a]/88 border border-slate-700/70 p-3.5 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <label
                  htmlFor="create-sector-seed"
                  className="font-mono-tech text-[10px] uppercase tracking-[0.18em] text-[var(--hud-accent-soft)]"
                >
                  Sector Seed
                </label>
                <span className="font-mono-tech text-[10px] text-slate-400">
                  64 Procedural Systems
                </span>
              </div>

              <div className="flex items-center gap-2">
                <input
                  id="create-sector-seed"
                  type="text"
                  data-testid="create-seed-input"
                  value={seedInput}
                  onChange={(e) => {
                    setSeedNote(null);
                    setSeedInput(e.currentTarget.value);
                  }}
                  onBlur={() => {
                    if (seedInputDirty) commitSeedInput();
                  }}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      commitSeedInput();
                    }
                  }}
                  className="flex-1 min-h-[40px] rounded-md px-3 py-2 bg-[#060a14] border border-slate-600/70 focus:border-[var(--hud-accent)] focus:outline-none font-mono-tech text-xs text-slate-100 tabular-nums"
                />
                {seedInputDirty && (
                  <button
                    type="button"
                    data-testid="apply-seed-btn"
                    onClick={commitSeedInput}
                    className="min-h-[40px] rounded-md px-3 py-2 hud-btn-active border font-mono-tech text-[11px] uppercase tracking-wider font-semibold cursor-pointer whitespace-nowrap shrink-0"
                  >
                    Apply
                  </button>
                )}
                <button
                  type="button"
                  data-testid="randomize-seed-btn"
                  onClick={handleRollSeed}
                  className="min-h-[40px] rounded-md px-3 py-2 bg-[#060a14] border border-slate-600/70 hud-btn-ghost font-mono-tech text-[11px] uppercase tracking-wider text-slate-200 transition-colors cursor-pointer whitespace-nowrap shrink-0"
                >
                  Roll Seed
                </button>
              </div>

              {seedNote && (
                <div className="font-mono-tech text-[10px] text-amber-300">{seedNote}</div>
              )}

              <div
                data-testid="create-sector-preview"
                className="pt-2 border-t border-slate-800 grid grid-cols-2 gap-x-3 gap-y-1 font-mono-tech text-[11px]"
              >
                <div>
                  <span className="text-slate-400">Origin: </span>
                  <span className="text-slate-100 font-semibold">{previewSystem.name}</span>
                </div>
                <div className="text-right">
                  <span className="text-slate-400">Star: </span>
                  <span className="text-amber-200">{previewSystem.stellarClass}-Class</span>
                </div>
                <div>
                  <span className="text-slate-400">Econ: </span>
                  <span className="text-slate-200">{previewSystem.economy}</span>
                </div>
                <div className="text-right">
                  <span className="text-slate-400">Sec: </span>
                  <span className="text-emerald-300">{previewSystem.securityLevel}</span>
                </div>
              </div>
            </div>

            {/* Extensible Playthrough Directives Section */}
            <div className="rounded-lg bg-[#090e1a]/70 border border-slate-700/60 p-3.5 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <span className="font-mono-tech text-[10px] uppercase tracking-[0.18em] text-slate-300">
                  Playthrough Directives
                </span>
                <span className="font-mono-tech text-[10px] text-slate-500">
                  Career Options
                </span>
              </div>
              <div className="flex items-center justify-between gap-3">
                <span className="font-mono-tech text-xs text-slate-300">Flight Pitch Control</span>
                <button
                  type="button"
                  data-testid="create-pitch-toggle"
                  onClick={onToggleInvertPitch}
                  aria-pressed={invertPitch}
                  className={`min-h-[40px] rounded-md px-3 py-1.5 font-mono-tech text-[11px] uppercase tracking-wider border transition-colors cursor-pointer whitespace-nowrap ${
                    invertPitch
                      ? 'bg-amber-500/20 border-amber-400/70 text-amber-200'
                      : 'bg-[#060a14] border-slate-600/70 text-slate-200 hud-btn-ghost'
                  }`}
                >
                  {invertPitch ? 'Inverted' : 'Standard'}
                </button>
              </div>
            </div>

            {/* Launch Career Footer */}
            <div className="flex items-center gap-2.5 pt-1">
              <button
                type="submit"
                data-start="true"
                data-testid="create-launch-btn"
                className="flex-1 min-h-[44px] rounded-md px-5 py-2.5 hud-btn-primary border font-bold tracking-[0.18em] text-sm uppercase transition-colors cursor-pointer whitespace-nowrap"
              >
                Launch Career
              </button>
              <button
                type="button"
                onClick={onBackToTitle}
                className="min-h-[44px] rounded-md px-4 py-2.5 bg-[#090d16] border border-slate-600/65 hud-btn-ghost font-mono-tech text-xs uppercase tracking-wider text-slate-300 transition-colors cursor-pointer whitespace-nowrap"
              >
                Cancel
              </button>
            </div>
          </form>
        )}
      </div>

      {/* Compact Left-Aligned Bottom Control Hints */}
      <div className="max-w-[460px] font-mono-tech text-[11px] leading-relaxed tracking-[0.1em] text-slate-300/90 [text-shadow:0_2px_10px_rgba(6,10,20,0.98)]">
        Mouse Steer · LMB/Space Lasers · W/S/A/D/Q/E Flight · J Cruise · C Auto-Dock · M Map · Tab NEXUS · Esc Pause
      </div>
    </div>
  );
};
