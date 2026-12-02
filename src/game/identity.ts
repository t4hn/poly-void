export const DEFAULT_CAPTAIN_NAME = 'Elena Vance';
export const DEFAULT_SHIP_CUSTOM_NAME = 'Starlight Runner';
export const MAX_IDENTITY_NAME_LENGTH = 26;

const CAPTAIN_FIRST_NAMES = [
  'Elena',
  'Kaelen',
  'Soren',
  'Nadia',
  'Corin',
  'Lyra',
  'Dax',
  'Mira',
  'Tarin',
  'Cassian',
  'Vera',
  'Joren',
  'Orin',
  'Sable',
  'Cyrus',
  'Freya',
] as const;

const CAPTAIN_LAST_NAMES = [
  'Vance',
  'Voss',
  'Mercer',
  'Kestrel',
  'Thorne',
  'Solano',
  'Calder',
  'Halcyon',
  'Dray',
  'Locke',
  'Lindqvist',
  'Sato',
  'Reyes',
  'Brandt',
  'Kade',
  'Rourke',
] as const;

const SHIP_ADJECTIVES = [
  'Aegis',
  'Solaris',
  'Meridian',
  'Halcyon',
  'Crimson',
  'Cobalt',
  'Zenith',
  'Alabaster',
  'Starlight',
  'Hyperion',
  'Eridani',
  'Astral',
  'Obsidian',
  'Silver',
  'Vanguard',
  'Celestial',
] as const;

const SHIP_NOUNS = [
  'Runner',
  'Horizon',
  'Drift',
  'Dawn',
  'Kestrel',
  'Vector',
  'Astrolabe',
  'Sparrow',
  'Nomad',
  'Wing',
  'Sovereign',
  'Corsair',
  'Wanderer',
  'Kite',
  'Lark',
  'Swift',
] as const;

function randomIndex(length: number): number {
  if (length <= 1) return 0;
  if (typeof globalThis !== 'undefined' && globalThis.crypto?.getRandomValues) {
    const buf = new Uint32Array(1);
    globalThis.crypto.getRandomValues(buf);
    return buf[0] % length;
  }
  return Math.floor(Math.random() * length);
}

export function sanitizeIdentityName(
  raw: string | undefined | null,
  fallback: string
): string {
  if (typeof raw !== 'string') return fallback;
  const collapsed = raw.replace(/\s+/g, ' ').trim();
  if (!collapsed) return fallback;
  return collapsed.slice(0, MAX_IDENTITY_NAME_LENGTH).trim() || fallback;
}

export function sanitizeCaptainName(raw: string | undefined | null): string {
  return sanitizeIdentityName(raw, DEFAULT_CAPTAIN_NAME);
}

export function sanitizeShipCustomName(raw: string | undefined | null): string {
  return sanitizeIdentityName(raw, DEFAULT_SHIP_CUSTOM_NAME);
}

export function rollRandomCaptainName(exclude?: string): string {
  const normalizedExclude = exclude?.trim().toLowerCase();
  for (let attempt = 0; attempt < 12; attempt++) {
    const first = CAPTAIN_FIRST_NAMES[randomIndex(CAPTAIN_FIRST_NAMES.length)];
    const last = CAPTAIN_LAST_NAMES[randomIndex(CAPTAIN_LAST_NAMES.length)];
    const candidate = `${first} ${last}`;
    if (candidate.toLowerCase() !== normalizedExclude) {
      return candidate;
    }
  }
  return DEFAULT_CAPTAIN_NAME;
}

export function rollRandomShipName(exclude?: string): string {
  const normalizedExclude = exclude?.trim().toLowerCase();
  for (let attempt = 0; attempt < 12; attempt++) {
    const adj = SHIP_ADJECTIVES[randomIndex(SHIP_ADJECTIVES.length)];
    const noun = SHIP_NOUNS[randomIndex(SHIP_NOUNS.length)];
    const candidate = `${adj} ${noun}`;
    if (candidate.toLowerCase() !== normalizedExclude) {
      return candidate;
    }
  }
  return DEFAULT_SHIP_CUSTOM_NAME;
}

export function rollRandomCareerIdentity(): {
  captainName: string;
  customShipName: string;
} {
  return {
    captainName: rollRandomCaptainName(),
    customShipName: rollRandomShipName(),
  };
}

export function formatCommanderCallsign(captainName: string | undefined | null): string {
  const clean = sanitizeCaptainName(captainName);
  if (/^(cmdr|capt|commander|captain)\b/i.test(clean)) {
    return clean;
  }
  return `CMDR ${clean}`;
}

export function parseSectorSeedInput(raw: string): number | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;

  if (/^\d+$/.test(trimmed)) {
    const parsed = Number.parseInt(trimmed, 10);
    if (Number.isFinite(parsed) && parsed >= 1) {
      return Math.min(999_999_999, parsed);
    }
    return null;
  }

  // Deterministic FNV-1a hash into a clean 6-digit positive seed for alphanumeric phrases
  let hash = 0x811c9dc5;
  for (let i = 0; i < trimmed.length; i++) {
    hash ^= trimmed.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return 100_000 + ((hash >>> 0) % 900_000);
}
