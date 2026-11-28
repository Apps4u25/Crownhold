import { DistrictId, MarketCard, MarketPhase, MarketPhaseId, TileDefinition, TokenStyle, AIPersonality } from './types';

export const DISTRICT_META: Record<
  DistrictId,
  { name: string; color: string; hex: number; count: number }
> = {
  amber: { name: 'Amber Quarter', color: '#d97706', hex: 0xd97706, count: 2 },
  teal: { name: 'Teal Harbor', color: '#0d9488', hex: 0x0d9488, count: 3 },
  cobalt: { name: 'Cobalt Arcade', color: '#2563eb', hex: 0x2563eb, count: 3 },
  crimson: { name: 'Crimson Boulevard', color: '#dc2626', hex: 0xdc2626, count: 3 },
  emerald: { name: 'Emerald Heights', color: '#16a34a', hex: 0x16a34a, count: 3 },
  obsidian: { name: 'Obsidian Crest', color: '#7c3aed', hex: 0x7c3aed, count: 2 },
};

export const MARKET_PHASES: Record<MarketPhaseId, MarketPhase> = {
  expansion: {
    id: 'expansion',
    name: 'Steady Expansion',
    description: 'Balanced rents and standard construction costs across all districts.',
    rentMultiplier: 1.0,
    transitMultiplier: 1.0,
    buildCostMultiplier: 1.0,
    cashYieldRate: 0.05,
    accentHex: '#d4a84f',
  },
  boom: {
    id: 'boom',
    name: 'Bull Market Boom',
    description: 'Property rents +30% and Transit Hubs +25%, though build costs rise +15%.',
    rentMultiplier: 1.3,
    transitMultiplier: 1.25,
    buildCostMultiplier: 1.15,
    cashYieldRate: 0.08,
    accentHex: '#10b981',
  },
  tightening: {
    id: 'tightening',
    name: 'Credit Tightening',
    description: 'Reserve interest climbs to 12% and Transit holds +10% while rents ease.',
    rentMultiplier: 0.9,
    transitMultiplier: 1.1,
    buildCostMultiplier: 1.1,
    cashYieldRate: 0.12,
    accentHex: '#3b82f6',
  },
  recession: {
    id: 'recession',
    name: 'Market Contraction',
    description: 'Construction drops -20%; Amber & Teal stay resilient while luxury rents dip.',
    rentMultiplier: 0.8,
    transitMultiplier: 0.85,
    buildCostMultiplier: 0.8,
    cashYieldRate: 0.02,
    accentHex: '#ef4444',
  },
};

export const MARKET_CYCLE_ORDER: MarketPhaseId[] = [
  'expansion',
  'boom',
  'tightening',
  'recession',
];

/**
 * 24-tile square board (7x7 grid perimeter):
 * Indices 0..5: Bottom edge (right-to-left: 0 is South-East corner, 6 is South-West corner)
 * Indices 6..11: Left edge (bottom-to-top: 6 is SW, 12 is NW)
 * Indices 12..17: Top edge (left-to-right: 12 is NW, 18 is NE)
 * Indices 18..23: Right edge (top-to-bottom: 18 is NE, back to 0 SE)
 */
export const BOARD_TILES: TileDefinition[] = [
  {
    index: 0,
    name: 'Charter Square',
    subtitle: 'Collect $200 + Yield',
    kind: 'start',
  },
  {
    index: 1,
    name: 'Old Foundry',
    subtitle: 'Amber Quarter',
    kind: 'property',
    district: 'amber',
    districtName: DISTRICT_META.amber.name,
    districtColor: DISTRICT_META.amber.color,
    price: 80,
    baseRent: 10,
    rentTiers: [10, 30, 80, 160, 260],
    buildCost: 50,
  },
  {
    index: 2,
    name: 'Copper Wharf',
    subtitle: 'Amber Quarter',
    kind: 'property',
    district: 'amber',
    districtName: DISTRICT_META.amber.name,
    districtColor: DISTRICT_META.amber.color,
    price: 100,
    baseRent: 14,
    rentTiers: [14, 40, 100, 190, 300],
    buildCost: 50,
  },
  {
    index: 3,
    name: 'Central Rail',
    subtitle: 'Transit Hub',
    kind: 'transit',
    price: 160,
    baseRent: 45,
  },
  {
    index: 4,
    name: 'Market Dispatch',
    subtitle: 'Economic Event',
    kind: 'market',
  },
  {
    index: 5,
    name: 'Salt Pier',
    subtitle: 'Teal Harbor',
    kind: 'property',
    district: 'teal',
    districtName: DISTRICT_META.teal.name,
    districtColor: DISTRICT_META.teal.color,
    price: 120,
    baseRent: 16,
    rentTiers: [16, 50, 125, 230, 360],
    buildCost: 75,
  },
  {
    index: 6,
    name: 'Reserve Hold',
    subtitle: 'Audit Waiting Room',
    kind: 'hold',
  },
  {
    index: 7,
    name: 'Drydock Row',
    subtitle: 'Teal Harbor',
    kind: 'property',
    district: 'teal',
    districtName: DISTRICT_META.teal.name,
    districtColor: DISTRICT_META.teal.color,
    price: 130,
    baseRent: 18,
    rentTiers: [18, 55, 135, 250, 390],
    buildCost: 75,
  },
  {
    index: 8,
    name: 'Customs Quay',
    subtitle: 'Teal Harbor',
    kind: 'property',
    district: 'teal',
    districtName: DISTRICT_META.teal.name,
    districtColor: DISTRICT_META.teal.color,
    price: 150,
    baseRent: 22,
    rentTiers: [22, 65, 155, 280, 430],
    buildCost: 75,
  },
  {
    index: 9,
    name: 'Wealth Levy',
    subtitle: 'Pay $90 to Pool',
    kind: 'tax',
    taxAmount: 90,
  },
  {
    index: 10,
    name: 'Mercer Lane',
    subtitle: 'Cobalt Arcade',
    kind: 'property',
    district: 'cobalt',
    districtName: DISTRICT_META.cobalt.name,
    districtColor: DISTRICT_META.cobalt.color,
    price: 170,
    baseRent: 24,
    rentTiers: [24, 75, 180, 320, 480],
    buildCost: 100,
  },
  {
    index: 11,
    name: 'Clockwork Hall',
    subtitle: 'Cobalt Arcade',
    kind: 'property',
    district: 'cobalt',
    districtName: DISTRICT_META.cobalt.name,
    districtColor: DISTRICT_META.cobalt.color,
    price: 190,
    baseRent: 28,
    rentTiers: [28, 85, 200, 350, 520],
    buildCost: 100,
  },
  {
    index: 12,
    name: 'Grand Exchange',
    subtitle: 'Claim Clearing Pool',
    kind: 'exchange',
  },
  {
    index: 13,
    name: 'Glassworks',
    subtitle: 'Cobalt Arcade',
    kind: 'property',
    district: 'cobalt',
    districtName: DISTRICT_META.cobalt.name,
    districtColor: DISTRICT_META.cobalt.color,
    price: 210,
    baseRent: 32,
    rentTiers: [32, 95, 220, 390, 580],
    buildCost: 100,
  },
  {
    index: 14,
    name: 'Opera Terrace',
    subtitle: 'Crimson Boulevard',
    kind: 'property',
    district: 'crimson',
    districtName: DISTRICT_META.crimson.name,
    districtColor: DISTRICT_META.crimson.color,
    price: 230,
    baseRent: 36,
    rentTiers: [36, 110, 250, 440, 650],
    buildCost: 125,
  },
  {
    index: 15,
    name: 'Harbor Ferry',
    subtitle: 'Transit Hub',
    kind: 'transit',
    price: 160,
    baseRent: 45,
  },
  {
    index: 16,
    name: 'Velvet Row',
    subtitle: 'Crimson Boulevard',
    kind: 'property',
    district: 'crimson',
    districtName: DISTRICT_META.crimson.name,
    districtColor: DISTRICT_META.crimson.color,
    price: 250,
    baseRent: 40,
    rentTiers: [40, 120, 275, 480, 710],
    buildCost: 125,
  },
  {
    index: 17,
    name: 'Grand Hotel',
    subtitle: 'Crimson Boulevard',
    kind: 'property',
    district: 'crimson',
    districtName: DISTRICT_META.crimson.name,
    districtColor: DISTRICT_META.crimson.color,
    price: 270,
    baseRent: 44,
    rentTiers: [44, 135, 300, 520, 770],
    buildCost: 125,
  },
  {
    index: 18,
    name: 'Foreclosure Court',
    subtitle: 'Move to Reserve Hold',
    kind: 'court',
  },
  {
    index: 19,
    name: 'Botanic Walk',
    subtitle: 'Emerald Heights',
    kind: 'property',
    district: 'emerald',
    districtName: DISTRICT_META.emerald.name,
    districtColor: DISTRICT_META.emerald.color,
    price: 290,
    baseRent: 48,
    rentTiers: [48, 150, 330, 570, 840],
    buildCost: 150,
  },
  {
    index: 20,
    name: 'Belvedere',
    subtitle: 'Emerald Heights',
    kind: 'property',
    district: 'emerald',
    districtName: DISTRICT_META.emerald.name,
    districtColor: DISTRICT_META.emerald.color,
    price: 310,
    baseRent: 52,
    rentTiers: [52, 165, 360, 620, 910],
    buildCost: 150,
  },
  {
    index: 21,
    name: 'Civic Decree',
    subtitle: 'Market Event',
    kind: 'market',
  },
  {
    index: 22,
    name: 'Sovereign Park',
    subtitle: 'Emerald Heights',
    kind: 'property',
    district: 'emerald',
    districtName: DISTRICT_META.emerald.name,
    districtColor: DISTRICT_META.emerald.color,
    price: 330,
    baseRent: 56,
    rentTiers: [56, 180, 390, 660, 970],
    buildCost: 150,
  },
  {
    index: 23,
    name: 'Crown Penthouse',
    subtitle: 'Obsidian Crest',
    kind: 'property',
    district: 'obsidian',
    districtName: DISTRICT_META.obsidian.name,
    districtColor: DISTRICT_META.obsidian.color,
    price: 400,
    baseRent: 70,
    rentTiers: [70, 220, 480, 800, 1200],
    buildCost: 200,
  },
];

// Add a second Obsidian property? Wait—let's check count!
// Right now Obsidian Crest has 1 property (#23). Let's make sure every district has at least 2 properties!
// Let's check: Emerald Heights currently has 19, 20, 22 (3 properties). Let's change #22 to Obsidian Crest ("Skyline Spire") and Emerald Heights has 2 (#19, #20) OR replace #21 or #9?
// Let's check: having 2 properties in Obsidian Crest (#22 Skyline Spire, #23 Crown Penthouse) and 2 properties in Emerald Heights (#19 Botanic Walk, #20 Belvedere) is super balanced:
// Amber (2), Teal (3), Cobalt (3), Crimson (3), Emerald (2), Obsidian (2) -> 15 properties + 2 Transits + 2 Markets + 1 Tax + 4 Corners = 24 tiles!
// Wait let's update #22 right here so Obsidian Crest has 2 properties (#22 and #23) and update DISTRICT_META.emerald.count = 2.
DISTRICT_META.emerald.count = 2;
BOARD_TILES[22] = {
  index: 22,
  name: 'Skyline Spire',
  subtitle: 'Obsidian Crest',
  kind: 'property',
  district: 'obsidian',
  districtName: DISTRICT_META.obsidian.name,
  districtColor: DISTRICT_META.obsidian.color,
  price: 360,
  baseRent: 62,
  rentTiers: [62, 195, 430, 720, 1080],
  buildCost: 200,
};

export const MARKET_DECK: MarketCard[] = [
  {
    id: 'boom_wave',
    title: 'Industrial Export Surge',
    body: 'Global demand spikes across all districts. Market shifts to Bull Market Boom.',
    effect: { type: 'market_shift', phase: 'boom' },
  },
  {
    id: 'credit_crunch',
    title: 'Central Bank Rate Hike',
    body: 'Liquidity tightens across the ledger. Market shifts to Credit Tightening.',
    effect: { type: 'market_shift', phase: 'tightening' },
  },
  {
    id: 'contraction',
    title: 'Autumn Market Cooling',
    body: 'Rents soften temporarily while construction materials drop 20%.',
    effect: { type: 'market_shift', phase: 'recession' },
  },
  {
    id: 'dividend',
    title: 'Portfolio Dividend',
    body: 'Collect $35 per owned deed from the Sovereign Reserve.',
    effect: { type: 'dividend_all', perProperty: 35 },
  },
  {
    id: 'charter_grant',
    title: 'Urban Renewal Grant',
    body: 'Receive $140 directly into your liquid treasury.',
    effect: { type: 'cash', amount: 140 },
  },
  {
    id: 'audit_assessment',
    title: 'Infrastructure Assessment',
    body: 'Pay $25 per estate and $60 per tower into the Clearing Pool.',
    effect: { type: 'repairs', perEstate: 25, perTower: 60 },
  },
  {
    id: 'express_charter',
    title: 'Express Charter',
    body: 'Advance immediately to Charter Square and collect your stipend.',
    effect: { type: 'advance', targetIndex: 0 },
  },
  {
    id: 'exchange_summons',
    title: 'Clearinghouse Summons',
    body: 'Advance to the Grand Exchange and claim any pooled funds.',
    effect: { type: 'advance', targetIndex: 12 },
  },
  {
    id: 'regulatory_waiver',
    title: 'Charter Exemption Seal',
    body: 'Keep this seal to bypass Foreclosure Court detention once.',
    effect: { type: 'exemption' },
  },
  {
    id: 'bond_fee',
    title: 'Municipal Stamp Duty',
    body: 'Pay $85 into the Grand Exchange Clearing Pool.',
    effect: { type: 'pool_grant', amount: 85 },
  },
];

export interface TycoonPreset {
  name: string;
  color: string;
  accentHex: number;
  tokenStyle: TokenStyle;
  personality: AIPersonality;
}

export const PLAYER_PRESETS: TycoonPreset[] = [
  {
    name: 'You',
    color: '#eab308',
    accentHex: 0xeab308,
    tokenStyle: 'crown',
    personality: 'developer',
  },
  {
    name: 'Alistair Vance',
    color: '#10b981',
    accentHex: 0x10b981,
    tokenStyle: 'locomotive',
    personality: 'developer',
  },
  {
    name: 'Clara Sterling',
    color: '#3b82f6',
    accentHex: 0x3b82f6,
    tokenStyle: 'galleon',
    personality: 'trader',
  },
  {
    name: 'Viktor Kroll',
    color: '#ef4444',
    accentHex: 0xef4444,
    tokenStyle: 'obelisk',
    personality: 'shark',
  },
];

export const INITIAL_STARTING_CASH = 1450;
