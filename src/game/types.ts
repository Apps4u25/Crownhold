export type DistrictId =
  | 'amber'
  | 'teal'
  | 'cobalt'
  | 'crimson'
  | 'emerald'
  | 'obsidian';

export type TileKind =
  | 'start'
  | 'property'
  | 'transit'
  | 'market'
  | 'tax'
  | 'hold'
  | 'exchange'
  | 'court';

export type MarketPhaseId = 'expansion' | 'boom' | 'tightening' | 'recession';

export interface MarketPhase {
  id: MarketPhaseId;
  name: string;
  description: string;
  rentMultiplier: number;
  transitMultiplier: number;
  buildCostMultiplier: number;
  cashYieldRate: number; // % interest earned by each player on start pass or round
  accentHex: string;
}

export interface TileDefinition {
  index: number;
  name: string;
  subtitle: string;
  kind: TileKind;
  district?: DistrictId;
  districtName?: string;
  districtColor?: string;
  price?: number;
  baseRent?: number;
  rentTiers?: [number, number, number, number, number]; // 0, 1, 2, 3, 4(tower)
  buildCost?: number;
  taxAmount?: number;
}

export interface PropertyState {
  tileIndex: number;
  ownerId: string | null;
  level: number; // 0 = unimproved, 1-3 = estates, 4 = grand tower
  mortgaged: boolean;
}

export type TokenStyle = 'crown' | 'locomotive' | 'galleon' | 'obelisk';

export type AIPersonality = 'developer' | 'trader' | 'shark';

export type SeatType = 'human' | 'ai';

export interface MatchSettings {
  playerCount: number;
  seatTypes: SeatType[];
  startingCash: number;
  monopoliesToWin: number | null; // null = Last Solvent Tycoon
}

export interface Player {
  id: string;
  name: string;
  isHuman: boolean;
  personality?: AIPersonality;
  color: string;
  accentHex: number;
  tokenStyle: TokenStyle;
  cash: number;
  position: number;
  detainedTurns: number;
  exemptionCards: number;
  bankrupt: boolean;
}

export interface MarketCard {
  id: string;
  title: string;
  body: string;
  effect:
    | { type: 'cash'; amount: number }
    | { type: 'pool_grant'; amount: number }
    | { type: 'market_shift'; phase: MarketPhaseId }
    | { type: 'dividend_all'; perProperty: number }
    | { type: 'repairs'; perEstate: number; perTower: number }
    | { type: 'advance'; targetIndex: number }
    | { type: 'exemption' };
}

export interface TradeOffer {
  fromPlayerId: string;
  toPlayerId: string;
  offerCash: number;
  requestCash: number;
  offerTileIndices: number[];
  requestTileIndices: number[];
}

export interface IncomingTradeProposal {
  offer: TradeOffer;
  rationale: string;
}

export interface AuctionState {
  tileIndex: number;
  currentBid: number;
  highestBidderId: string | null;
  passedPlayerIds: string[];
  activeBidderId: string;
  minIncrement: number;
}

export type TurnPhase =
  | 'awaiting_roll'
  | 'rolling'
  | 'moving'
  | 'landed_action' // human deciding buy/auction or acknowledging event
  | 'auction'
  | 'ai_thinking'
  | 'turn_end'
  | 'game_over';

export type CameraPreset = 'overview' | 'follow' | 'board_low';

export interface GameLogEntry {
  id: number;
  turn: number;
  text: string;
  playerColor?: string;
}

export interface NetWorthSnapshot {
  turn: number;
  values: Record<string, number>;
}
