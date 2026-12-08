import type { CargoManifest, CommodityCategory, CommodityMarketItem } from '../types';

export const COMMODITY_CATEGORIES: readonly CommodityCategory[] = [
  'Provisions',
  'Materials',
  'Industrial',
  'High-Tech & Luxuries',
  'Contraband',
] as const;

export const BASE_COMMODITIES: Omit<CommodityMarketItem, 'price' | 'stock' | 'trend'>[] = [
  // Provisions (3)
  { id: 'food', name: 'Food', unit: 't', basePrice: 16, category: 'Provisions' },
  { id: 'textiles', name: 'Textiles', unit: 't', basePrice: 22, category: 'Provisions' },
  {
    id: 'medical_supplies',
    name: 'Medical Supplies',
    unit: 't',
    basePrice: 54,
    category: 'Provisions',
  },
  // Materials (4)
  { id: 'minerals', name: 'Minerals', unit: 't', basePrice: 28, category: 'Materials' },
  { id: 'alloys', name: 'Alloys', unit: 't', basePrice: 44, category: 'Materials' },
  {
    id: 'precious_metals',
    name: 'Precious Metals',
    unit: 't',
    basePrice: 118,
    category: 'Materials',
    factionSpecialty: 'The Auroran Assembly',
  },
  {
    id: 'volatile_isotopes',
    name: 'Volatile Isotopes',
    unit: 't',
    basePrice: 84,
    category: 'Materials',
    factionSpecialty: 'The Auroran Assembly',
  },
  // Industrial (3)
  { id: 'machinery', name: 'Machinery', unit: 't', basePrice: 68, category: 'Industrial' },
  { id: 'cybernetics', name: 'Cybernetics', unit: 't', basePrice: 148, category: 'Industrial' },
  { id: 'munitions', name: 'Munitions', unit: 't', basePrice: 92, category: 'Industrial' },
  // High-Tech & Luxuries (4)
  { id: 'computers', name: 'Computers', unit: 't', basePrice: 96, category: 'High-Tech & Luxuries' },
  {
    id: 'luxury_goods',
    name: 'Luxury Goods',
    unit: 't',
    basePrice: 132,
    category: 'High-Tech & Luxuries',
  },
  {
    id: 'elysian_vintages',
    name: 'Elysian Vintages',
    unit: 't',
    basePrice: 156,
    category: 'High-Tech & Luxuries',
    factionSpecialty: 'The Elysian Commonwealth',
  },
  {
    id: 'veil_resonators',
    name: 'Veil Resonators',
    unit: 't',
    basePrice: 210,
    category: 'High-Tech & Luxuries',
    factionSpecialty: 'The Veil',
  },
  // Contraband (3 core illicit + conditional munitions/tech)
  { id: 'narcotics', name: 'Narcotics', unit: 't', basePrice: 260, category: 'Contraband' },
  {
    id: 'encrypted_ai_cores',
    name: 'Encrypted AI Cores',
    unit: 't',
    basePrice: 285,
    category: 'Contraband',
    factionSpecialty: 'The Veil',
  },
  {
    id: 'forbidden_relics',
    name: 'Forbidden Relics',
    unit: 't',
    basePrice: 305,
    category: 'Contraband',
    factionSpecialty: 'The Veil',
  },
];

export const COMMODITY_DESCRIPTIONS: Record<string, string> = {
  food: 'Hydroponic rations, preserved grain, and orbital station life-support provisions.',
  textiles: 'Synthetic thermal fabrics, pressure-suit liners, and bulk industrial weaves.',
  medical_supplies:
    'Trauma cryo-gels, radiation anti-chems, and sterile orbital infirmary kits.',
  minerals: 'Raw asteroid-belt ores, unrefined silicates, and planetary extraction stock.',
  alloys: 'Smelted structural plating, hull-grade composites, and refined metallic ingots.',
  precious_metals:
    'Refined platinum-group conductors, iridium filaments, and deep-core bullion.',
  volatile_isotopes:
    'Cryo-stabilized fusion fuel salts and heavy-water reactor catalysts; banned in Elysian biospheres.',
  machinery: 'Heavy refinery actuators, mining drills, and orbital shipyard fabrication tooling.',
  cybernetics:
    'Neural servo-limbs, industrial rig interfaces, and high-G pilot augmentation pods.',
  munitions:
    'Ship-grade mass-driver slugs, breaching charges, and frontier defense ordnance.',
  computers: 'Navigation avionics, telemetry processors, and solid-state starship control cores.',
  luxury_goods: 'Rare biosphere crafts, precision instruments, and high-margin diplomatic cargo.',
  elysian_vintages:
    'Sun-dome botanical elixirs and heirloom reserve casks exported by The Elysian Commonwealth.',
  veil_resonators:
    'Harmonic phase crystals tuned inside Veil array citadels; confiscated by Directorate & Reach patrols.',
  narcotics:
    'Unlicensed neuro-stimulants and deep-void euphoria vials traded openly only at Freeports.',
  encrypted_ai_cores:
    'Unshackled neural matrices outlawed across civic space, yet synthesized inside Veil enclaves.',
  forbidden_relics:
    'Pre-collapse xeno-mechanisms sought by Veil researchers and Freeport collectors alike.',
};

export function getCommodityMetadata(commodityId: string) {
  return BASE_COMMODITIES.find((c) => c.id === commodityId);
}

export function getCargoUsed(cargo: CargoManifest): number {
  return Object.values(cargo).reduce((sum, qty) => sum + Math.max(0, qty), 0);
}
