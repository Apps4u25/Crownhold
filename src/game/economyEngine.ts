import { BOARD_TILES, DISTRICT_META, MARKET_PHASES } from './boardData';
import {
  DistrictId,
  IncomingTradeProposal,
  MarketPhaseId,
  Player,
  PropertyState,
  TradeOffer,
} from './types';

export function createInitialProperties(): Record<number, PropertyState> {
  const map: Record<number, PropertyState> = {};
  for (const tile of BOARD_TILES) {
    if (tile.kind === 'property' || tile.kind === 'transit') {
      map[tile.index] = {
        tileIndex: tile.index,
        ownerId: null,
        level: 0,
        mortgaged: false,
      };
    }
  }
  return map;
}

export function getDistrictTiles(district: DistrictId): number[] {
  return BOARD_TILES.filter((t) => t.district === district).map((t) => t.index);
}

export function hasDistrictMonopoly(
  playerId: string,
  district: DistrictId,
  properties: Record<number, PropertyState>
): boolean {
  const indices = getDistrictTiles(district);
  return indices.length > 0 && indices.every((idx) => properties[idx]?.ownerId === playerId);
}

export function getOwnedDistricts(
  playerId: string,
  properties: Record<number, PropertyState>
): DistrictId[] {
  const districts = Object.keys(DISTRICT_META) as DistrictId[];
  return districts.filter((d) => hasDistrictMonopoly(playerId, d, properties));
}

export function getEffectiveBuildCost(tileIndex: number, marketPhaseId: MarketPhaseId): number {
  const tile = BOARD_TILES[tileIndex];
  if (!tile || !tile.buildCost) return 0;
  const mult = MARKET_PHASES[marketPhaseId].buildCostMultiplier;
  return Math.round((tile.buildCost * mult) / 5) * 5;
}

export function canBuildOnTile(
  playerId: string,
  tileIndex: number,
  properties: Record<number, PropertyState>,
  playerCash: number,
  marketPhaseId: MarketPhaseId
): { allowed: boolean; reason?: string; cost: number } {
  const tile = BOARD_TILES[tileIndex];
  const prop = properties[tileIndex];
  if (!tile || tile.kind !== 'property' || !tile.district || !prop) {
    return { allowed: false, reason: 'Not a developable property', cost: 0 };
  }
  if (prop.ownerId !== playerId) {
    return { allowed: false, reason: 'You do not own this deed', cost: 0 };
  }
  if (!hasDistrictMonopoly(playerId, tile.district, properties)) {
    return { allowed: false, reason: 'Complete the district monopoly first', cost: 0 };
  }
  const districtIndices = getDistrictTiles(tile.district);
  if (districtIndices.some((idx) => properties[idx]?.mortgaged)) {
    return { allowed: false, reason: 'Unmortgage all deeds in district first', cost: 0 };
  }
  if (prop.level >= 4) {
    return { allowed: false, reason: 'Grand Tower already built', cost: 0 };
  }
  // Even development rule: cannot exceed min level in district by more than 1
  const minLevel = Math.min(...districtIndices.map((idx) => properties[idx]?.level ?? 0));
  if (prop.level > minLevel) {
    return { allowed: false, reason: 'Develop other lots in this district evenly', cost: 0 };
  }
  const cost = getEffectiveBuildCost(tileIndex, marketPhaseId);
  if (playerCash < cost) {
    return { allowed: false, reason: `Requires $${cost}`, cost };
  }
  return { allowed: true, cost };
}

export function calculateRent(
  tileIndex: number,
  properties: Record<number, PropertyState>,
  marketPhaseId: MarketPhaseId
): number {
  const tile = BOARD_TILES[tileIndex];
  const prop = properties[tileIndex];
  if (!tile || !prop || !prop.ownerId || prop.mortgaged) return 0;

  const phase = MARKET_PHASES[marketPhaseId];

  if (tile.kind === 'transit') {
    const ownedTransits = BOARD_TILES.filter(
      (t) =>
        t.kind === 'transit' &&
        properties[t.index]?.ownerId === prop.ownerId &&
        !properties[t.index]?.mortgaged
    ).length;
    const base = tile.baseRent ?? 45;
    const raw = ownedTransits >= 2 ? base * 2.2 : base;
    return Math.round(raw * phase.transitMultiplier);
  }

  if (tile.kind === 'property' && tile.rentTiers && tile.district) {
    const tierRent = tile.rentTiers[Math.min(4, Math.max(0, prop.level))];
    const monopoly = hasDistrictMonopoly(prop.ownerId, tile.district, properties);
    const monopolyBonus = prop.level === 0 && monopoly ? 2 : 1;
    // Essential industrial/harbor districts (Amber & Teal) hold steady 1.0x rent during contractions
    const districtMult =
      marketPhaseId === 'recession' &&
      (tile.district === 'amber' || tile.district === 'teal')
        ? 1.0
        : phase.rentMultiplier;
    return Math.round(tierRent * monopolyBonus * districtMult);
  }

  return 0;
}

export function getTileMarketTrend(
  tileIndex: number,
  marketPhaseId: MarketPhaseId
): {
  direction: 'up' | 'down' | 'flat';
  multiplier: number;
  percentDelta: number;
  label: string;
} {
  const tile = BOARD_TILES[tileIndex];
  const phase = MARKET_PHASES[marketPhaseId];
  if (!tile) {
    return { direction: 'flat', multiplier: 1, percentDelta: 0, label: 'Steady' };
  }

  let multiplier = 1;
  let resilient = false;

  if (tile.kind === 'transit') {
    multiplier = phase.transitMultiplier;
  } else if (tile.kind === 'property') {
    if (
      marketPhaseId === 'recession' &&
      (tile.district === 'amber' || tile.district === 'teal')
    ) {
      multiplier = 1.0;
      resilient = true;
    } else {
      multiplier = phase.rentMultiplier;
    }
  }

  const percentDelta = Math.round((multiplier - 1) * 100);
  if (percentDelta > 0) {
    return {
      direction: 'up',
      multiplier,
      percentDelta,
      label: `+${percentDelta}% · ${phase.name}`,
    };
  }
  if (percentDelta < 0) {
    return {
      direction: 'down',
      multiplier,
      percentDelta,
      label: `${percentDelta}% · ${phase.name}`,
    };
  }
  return {
    direction: 'flat',
    multiplier: 1,
    percentDelta: 0,
    label: resilient ? '0% · Resilient' : `0% · ${phase.name}`,
  };
}

export function getMortgageValue(tileIndex: number): number {
  const tile = BOARD_TILES[tileIndex];
  if (!tile?.price) return 0;
  return Math.round(tile.price * 0.5);
}

export function getRedeemCost(tileIndex: number): number {
  return Math.round(getMortgageValue(tileIndex) * 1.1);
}

export function calculateNetWorth(
  player: Player,
  properties: Record<number, PropertyState>,
  marketPhaseId: MarketPhaseId
): number {
  if (player.bankrupt) return 0;
  let total = player.cash;
  for (const prop of Object.values(properties)) {
    if (prop.ownerId === player.id) {
      const tile = BOARD_TILES[prop.tileIndex];
      const basePrice = tile.price ?? 0;
      total += prop.mortgaged ? Math.round(basePrice * 0.5) : basePrice;
      if (prop.level > 0 && tile.buildCost) {
        total += prop.level * getEffectiveBuildCost(prop.tileIndex, marketPhaseId);
      }
    }
  }
  return total;
}

export function getPlayerPropertyIndices(
  playerId: string,
  properties: Record<number, PropertyState>
): number[] {
  return Object.values(properties)
    .filter((p) => p.ownerId === playerId)
    .map((p) => p.tileIndex)
    .sort((a, b) => a - b);
}

/**
 * Evaluates a property's strategic value to a specific player (used by AI buying, bidding, and trading).
 */
export function evaluateStrategicTileValue(
  tileIndex: number,
  forPlayerId: string,
  properties: Record<number, PropertyState>,
  marketPhaseId: MarketPhaseId
): number {
  const tile = BOARD_TILES[tileIndex];
  const prop = properties[tileIndex];
  if (!tile?.price || !prop) return 0;

  let value = tile.price;
  if (prop.mortgaged) {
    value *= 0.55;
  } else {
    value += prop.level * (tile.buildCost ?? 0) * 0.85;
  }

  if (tile.kind === 'property' && tile.district) {
    const districtTiles = getDistrictTiles(tile.district);
    const ownedInDistrict = districtTiles.filter(
      (idx) => properties[idx]?.ownerId === forPlayerId
    ).length;
    const missingForMonopoly = districtTiles.length - ownedInDistrict;

    // Completing or progressing a monopoly is massively valuable
    if (prop.ownerId !== forPlayerId) {
      if (missingForMonopoly === 1) value *= 1.85;
      else if (ownedInDistrict >= 1) value *= 1.3;
    } else {
      if (hasDistrictMonopoly(forPlayerId, tile.district, properties)) {
        value *= 1.75;
      } else if (ownedInDistrict >= 2) {
        value *= 1.25;
      }
    }
  } else if (tile.kind === 'transit') {
    const ownedTransits = BOARD_TILES.filter(
      (t) => t.kind === 'transit' && properties[t.index]?.ownerId === forPlayerId
    ).length;
    if (ownedTransits >= 1 && prop.ownerId !== forPlayerId) {
      value *= 1.45;
    }
  }

  if (marketPhaseId === 'boom') value *= 1.12;
  if (marketPhaseId === 'recession') value *= 0.92;

  return Math.round(value);
}

export function evaluateTradeForAI(
  offer: TradeOffer,
  players: Player[],
  properties: Record<number, PropertyState>,
  marketPhaseId: MarketPhaseId
): { accepted: boolean; score: number; reason: string } {
  const ai = players.find((p) => p.id === offer.toPlayerId);
  if (!ai || ai.bankrupt) {
    return { accepted: false, score: -999, reason: 'Recipient is no longer active.' };
  }

  if (offer.requestCash > ai.cash) {
    return { accepted: false, score: -500, reason: `${ai.name} does not have $${offer.requestCash} in liquid cash.` };
  }

  // Value gained by AI
  let incomingValue = offer.offerCash;
  for (const idx of offer.offerTileIndices) {
    incomingValue += evaluateStrategicTileValue(idx, ai.id, properties, marketPhaseId);
  }

  // Value given up by AI
  let outgoingValue = offer.requestCash;
  for (const idx of offer.requestTileIndices) {
    outgoingValue += evaluateStrategicTileValue(idx, ai.id, properties, marketPhaseId);
  }

  // Personality adjustments
  let thresholdRatio = 1.05;
  if (ai.personality === 'shark') thresholdRatio = 1.16;
  if (ai.personality === 'trader') thresholdRatio = 0.98;
  if (ai.personality === 'developer') {
    // Developer cares extra if receiving tiles completes a monopoly
    thresholdRatio = 1.04;
  }

  // Check if AI loses a monopoly without getting huge compensation
  const losesMonopoly = offer.requestTileIndices.some((idx) => {
    const d = BOARD_TILES[idx]?.district;
    return d ? hasDistrictMonopoly(ai.id, d, properties) : false;
  });
  if (losesMonopoly) {
    thresholdRatio += 0.25;
  }

  // Check if human would complete a monopoly from this trade — AI charges a premium
  const humanGetsMonopoly = offer.requestTileIndices.some((idx) => {
    const d = BOARD_TILES[idx]?.district;
    if (!d) return false;
    const dTiles = getDistrictTiles(d);
    return dTiles.every(
      (tIdx) =>
        properties[tIdx]?.ownerId === offer.fromPlayerId ||
        offer.requestTileIndices.includes(tIdx)
    );
  });
  if (humanGetsMonopoly) {
    thresholdRatio += 0.14;
  }

  const netScore = Math.round(incomingValue - outgoingValue * thresholdRatio);
  if (incomingValue === 0 && outgoingValue === 0) {
    return { accepted: false, score: 0, reason: 'Select assets or cash to propose a trade.' };
  }

  if (netScore >= 0) {
    return {
      accepted: true,
      score: netScore,
      reason: `${ai.name} sees strong strategic upside in this exchange.`,
    };
  }

  const deficit = Math.abs(netScore);
  return {
    accepted: false,
    score: netScore,
    reason: `${ai.name} values their side ~$${deficit} higher given district control.`,
  };
}

export function shouldAIBuyProperty(
  ai: Player,
  tileIndex: number,
  properties: Record<number, PropertyState>,
  marketPhaseId: MarketPhaseId
): boolean {
  const tile = BOARD_TILES[tileIndex];
  if (!tile?.price) return false;
  const reserveFloor = ai.personality === 'shark' ? 140 : 90;
  if (ai.cash - tile.price < reserveFloor) {
    // Still buy if it completes a monopoly and leaves > $20
    if (tile.district) {
      const dTiles = getDistrictTiles(tile.district);
      const owned = dTiles.filter((idx) => properties[idx]?.ownerId === ai.id).length;
      if (owned === dTiles.length - 1 && ai.cash - tile.price >= 20) return true;
    }
    return false;
  }
  if (marketPhaseId === 'recession' && ai.personality === 'shark' && ai.cash < tile.price * 2) {
    return Math.random() > 0.25;
  }
  return true;
}

export function getAIMaxAuctionBid(
  ai: Player,
  tileIndex: number,
  properties: Record<number, PropertyState>,
  marketPhaseId: MarketPhaseId
): number {
  const strategic = evaluateStrategicTileValue(tileIndex, ai.id, properties, marketPhaseId);
  const personalityMult =
    ai.personality === 'developer' ? 1.15 : ai.personality === 'shark' ? 0.92 : 1.05;
  const maxSafeSpend = Math.max(0, ai.cash - 70);
  return Math.min(maxSafeSpend, Math.round(strategic * personalityMult));
}

export function runAIDevelopmentStep(
  ai: Player,
  properties: Record<number, PropertyState>,
  marketPhaseId: MarketPhaseId
): { updatedProps: Record<number, PropertyState>; cashSpent: number; builtNames: string[] } {
  const updatedProps = { ...properties };
  let cash = ai.cash;
  let cashSpent = 0;
  const builtNames: string[] = [];

  // First unmortgage any mortgaged properties if cash reserve is healthy
  const reserve = ai.personality === 'shark' ? 260 : 180;
  for (const prop of Object.values(updatedProps)) {
    if (prop.ownerId === ai.id && prop.mortgaged) {
      const redeem = getRedeemCost(prop.tileIndex);
      if (cash - redeem >= reserve) {
        updatedProps[prop.tileIndex] = { ...prop, mortgaged: false };
        cash -= redeem;
        cashSpent += redeem;
      }
    }
  }

  // Then develop monopolies evenly
  let progress = true;
  let guard = 0;
  while (progress && guard < 6) {
    progress = false;
    guard++;
    const ownedTiles = getPlayerPropertyIndices(ai.id, updatedProps);
    for (const idx of ownedTiles) {
      const check = canBuildOnTile(ai.id, idx, updatedProps, cash - reserve, marketPhaseId);
      if (check.allowed) {
        updatedProps[idx] = { ...updatedProps[idx], level: updatedProps[idx].level + 1 };
        cash -= check.cost;
        cashSpent += check.cost;
        builtNames.push(BOARD_TILES[idx].name);
        progress = true;
        break;
      }
    }
  }

  return { updatedProps, cashSpent, builtNames };
}

export function liquidateForDebt(
  player: Player,
  amountOwed: number,
  properties: Record<number, PropertyState>,
  marketPhaseId: MarketPhaseId
): {
  survived: boolean;
  newCash: number;
  updatedProps: Record<number, PropertyState>;
  actionsTaken: string[];
} {
  let cash = player.cash;
  const updatedProps: Record<number, PropertyState> = { ...properties };
  const actionsTaken: string[] = [];

  // Sell buildings down first (highest level first)
  while (cash < amountOwed) {
    const developed = Object.values(updatedProps)
      .filter((p) => p.ownerId === player.id && p.level > 0)
      .sort((a, b) => b.level - a.level);
    if (developed.length === 0) break;
    const target = developed[0];
    const refund = Math.round(getEffectiveBuildCost(target.tileIndex, marketPhaseId) * 0.5);
    updatedProps[target.tileIndex] = { ...target, level: target.level - 1 };
    cash += refund;
    actionsTaken.push(`Sold building on ${BOARD_TILES[target.tileIndex].name} (+$${refund})`);
  }

  // Mortgage unmortgaged deeds
  while (cash < amountOwed) {
    const unmortgaged = Object.values(updatedProps).filter(
      (p) => p.ownerId === player.id && !p.mortgaged && p.level === 0
    );
    if (unmortgaged.length === 0) break;
    const target = unmortgaged[0];
    const mortgageGain = getMortgageValue(target.tileIndex);
    updatedProps[target.tileIndex] = { ...target, mortgaged: true };
    cash += mortgageGain;
    actionsTaken.push(`Mortgaged ${BOARD_TILES[target.tileIndex].name} (+$${mortgageGain})`);
  }

  return {
    survived: cash >= amountOwed,
    newCash: cash,
    updatedProps,
    actionsTaken,
  };
}

/**
 * Generates a proactive bilateral trade proposal from an AI tycoon to complete a district monopoly.
 */
export function generateAITradeOffer(
  ai: Player,
  players: Player[],
  properties: Record<number, PropertyState>,
  marketPhaseId: MarketPhaseId
): IncomingTradeProposal | null {
  if (ai.bankrupt || ai.cash < 180) return null;

  const districts = Object.keys(DISTRICT_META) as DistrictId[];
  const aiSpareDeeds = getPlayerPropertyIndices(ai.id, properties).filter((idx) => {
    const prop = properties[idx];
    const tile = BOARD_TILES[idx];
    if (!prop || prop.level > 0) return false;
    if (tile.district && hasDistrictMonopoly(ai.id, tile.district, properties)) {
      return false;
    }
    return true;
  });

  // Look for a district where AI owns >= 1 deed and is missing 1 deed held by another active player
  for (const district of districts) {
    if (hasDistrictMonopoly(ai.id, district, properties)) continue;
    const dTiles = getDistrictTiles(district);
    const missing = dTiles.filter((idx) => properties[idx]?.ownerId !== ai.id);
    if (missing.length !== 1) continue;

    const targetIdx = missing[0];
    const targetProp = properties[targetIdx];
    const targetOwnerId = targetProp?.ownerId;
    if (!targetOwnerId || targetProp.level > 0) continue;

    const counterparty = players.find((p) => p.id === targetOwnerId && !p.bankrupt);
    if (!counterparty) continue;

    const targetTile = BOARD_TILES[targetIdx];
    const targetStrategic = evaluateStrategicTileValue(
      targetIdx,
      counterparty.id,
      properties,
      marketPhaseId
    );
    const desiredPremium = Math.round((targetTile.price ?? 150) * 1.35);
    const minFairCash = Math.max(desiredPremium, Math.round(targetStrategic * 1.15));

    // Case A: Swap a deed that helps counterparty + cash delta
    const usefulSpare = aiSpareDeeds.find((spareIdx) => {
      const spareTile = BOARD_TILES[spareIdx];
      if (spareTile.district === district) return false;
      if (!spareTile.district) return false;
      const counterOwned = getDistrictTiles(spareTile.district).filter(
        (i) => properties[i]?.ownerId === counterparty.id
      ).length;
      return counterOwned >= 1;
    });

    if (usefulSpare !== undefined) {
      const sparePrice = BOARD_TILES[usefulSpare].price ?? 120;
      const cashDiff = minFairCash - sparePrice;
      const offerCash = cashDiff > 0 ? Math.min(ai.cash - 120, Math.round(cashDiff / 10) * 10) : 0;
      const requestCash =
        cashDiff < -40 && counterparty.cash > 200
          ? Math.min(counterparty.cash - 120, Math.round(Math.abs(cashDiff) / 10) * 10)
          : 0;

      if (offerCash >= 0 && ai.cash - offerCash >= 120) {
        return {
          offer: {
            fromPlayerId: ai.id,
            toPlayerId: counterparty.id,
            offerCash,
            requestCash,
            offerTileIndices: [usefulSpare],
            requestTileIndices: [targetIdx],
          },
          rationale: `${ai.name} proposes swapping ${BOARD_TILES[usefulSpare].name}${
            offerCash > 0 ? ` + $${offerCash}` : ''
          } for ${targetTile.name} to unify ${DISTRICT_META[district].name}.`,
        };
      }
    }

    // Case B: All-cash buyout offer if AI has strong liquidity
    const cashOffer = Math.round(minFairCash / 10) * 10;
    if (ai.cash - cashOffer >= 150) {
      return {
        offer: {
          fromPlayerId: ai.id,
          toPlayerId: counterparty.id,
          offerCash: cashOffer,
          requestCash: 0,
          offerTileIndices: [],
          requestTileIndices: [targetIdx],
        },
        rationale: `${ai.name} offers $${cashOffer.toLocaleString()} cash to acquire ${targetTile.name} and complete ${DISTRICT_META[district].name}.`,
      };
    }
  }

  return null;
}

