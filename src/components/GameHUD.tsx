import React from 'react';
import {
  ArrowDown,
  ArrowUp,
  BarChart3,
  Building2,
  ChevronDown,
  ChevronUp,
  Coins,
  Crown,
  Eye,
  Handshake,
  Landmark,
  Minus,
  Pause,
  Ship,
  TrainFront,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { motion } from 'motion/react';
import { BOARD_TILES, MARKET_PHASES } from '../game/boardData';
import {
  calculateNetWorth,
  calculateRent,
  canBuildOnTile,
  getTileMarketTrend,
  hasDistrictMonopoly,
} from '../game/economyEngine';
import {
  CameraPreset,
  GameLogEntry,
  MarketCard,
  MarketPhaseId,
  Player,
  PropertyState,
  TokenStyle,
  TurnPhase,
} from '../game/types';
import { MarketNewsTicker } from './MarketNewsTicker';

function TokenGlyph({ style, className = 'w-4 h-4' }: { style: TokenStyle; className?: string }) {
  switch (style) {
    case 'crown':
      return <Crown className={className} />;
    case 'locomotive':
      return <TrainFront className={className} />;
    case 'galleon':
      return <Ship className={className} />;
    case 'obelisk':
    default:
      return <Landmark className={className} />;
  }
}

interface GameHUDProps {
  players: Player[];
  currentPlayerIndex: number;
  properties: Record<number, PropertyState>;
  marketPhaseId: MarketPhaseId;
  clearingPool: number;
  turnNumber: number;
  turnPhase: TurnPhase;
  lastDice: [number, number] | null;
  selectedTileIndex: number | null;
  activeMarketCard: MarketCard | null;
  cameraPreset: CameraPreset;
  dockCollapsed: boolean;
  muted: boolean;
  recentLogs: GameLogEntry[];
  onToggleDock: () => void;
  onChangeCamera: (preset: CameraPreset) => void;
  onRollDice: () => void;
  onEndTurn: () => void;
  onBuyProperty: (tileIndex: number) => void;
  onDeclineToAuction: (tileIndex: number) => void;
  onAcknowledgeCard: () => void;
  onBuildOnTile: (tileIndex: number) => void;
  onOpenPortfolio: () => void;
  onOpenTrade: () => void;
  onOpenSummary: () => void;
  onSelectTile: (tileIndex: number | null) => void;
  onToggleMute: () => void;
  onPause: () => void;
}

export const GameHUD: React.FC<GameHUDProps> = ({
  players,
  currentPlayerIndex,
  properties,
  marketPhaseId,
  clearingPool,
  turnNumber,
  turnPhase,
  lastDice,
  selectedTileIndex,
  activeMarketCard,
  cameraPreset,
  dockCollapsed,
  muted,
  recentLogs,
  onToggleDock,
  onChangeCamera,
  onRollDice,
  onEndTurn,
  onBuyProperty,
  onDeclineToAuction,
  onAcknowledgeCard,
  onBuildOnTile,
  onOpenPortfolio,
  onOpenTrade,
  onOpenSummary,
  onSelectTile,
  onToggleMute,
  onPause,
}) => {
  const currentPlayer = players[currentPlayerIndex];
  const humanPlayer =
    currentPlayer?.isHuman && !currentPlayer.bankrupt
      ? currentPlayer
      : players.find((p) => p.isHuman && !p.bankrupt);
  const marketPhase = MARKET_PHASES[marketPhaseId];

  const isHumanTurn = currentPlayer?.isHuman && !currentPlayer.bankrupt;
  const landedTile = currentPlayer ? BOARD_TILES[currentPlayer.position] : null;
  const landedProp = landedTile ? properties[landedTile.index] : undefined;
  const showBuyPrompt =
    isHumanTurn &&
    turnPhase === 'landed_action' &&
    !activeMarketCard &&
    landedTile &&
    (landedTile.kind === 'property' || landedTile.kind === 'transit') &&
    landedProp &&
    landedProp.ownerId === null;

  const inspectedTile =
    selectedTileIndex !== null ? BOARD_TILES[selectedTileIndex] : null;
  const inspectedProp =
    selectedTileIndex !== null ? properties[selectedTileIndex] : undefined;
  const inspectedOwner = inspectedProp?.ownerId
    ? players.find((p) => p.id === inspectedProp.ownerId)
    : null;
  const inspectedTrend =
    inspectedTile && (inspectedTile.kind === 'property' || inspectedTile.kind === 'transit')
      ? getTileMarketTrend(inspectedTile.index, marketPhaseId)
      : null;
  const inspectedBuildCheck =
    humanPlayer && inspectedTile
      ? canBuildOnTile(
          humanPlayer.id,
          inspectedTile.index,
          properties,
          humanPlayer.cash,
          marketPhaseId
        )
      : { allowed: false, cost: 0 };

  return (
    <div className="fixed inset-0 z-10 pointer-events-none flex flex-col justify-between p-4">
      {/* TOP PERIMETER BAR */}
      <div className="flex items-start justify-between gap-4">
        {/* Player Ledger Strip */}
        <div className="pointer-events-auto flex flex-wrap items-center gap-2 bg-[#0d1117]/92 border border-white/12 rounded-xl px-3 py-2">
          {players.map((p, idx) => {
            const isActive = idx === currentPlayerIndex && !p.bankrupt;
            const deedCount = Object.values(properties).filter(
              (pr) => pr.ownerId === p.id
            ).length;
            const netWorth = calculateNetWorth(p, properties, marketPhaseId);

            return (
              <motion.div
                key={p.id}
                animate={
                  isActive
                    ? {
                        borderColor: [
                          'rgba(212, 168, 79, 0.4)',
                          'rgba(212, 168, 79, 0.85)',
                          'rgba(212, 168, 79, 0.4)',
                        ],
                        boxShadow: [
                          `0 0 6px ${p.color}26`,
                          `0 0 16px ${p.color}55`,
                          `0 0 6px ${p.color}26`,
                        ],
                      }
                    : {
                        borderColor: 'rgba(255, 255, 255, 0.05)',
                        boxShadow: '0 0 0px rgba(0, 0, 0, 0)',
                      }
                }
                transition={
                  isActive
                    ? { duration: 2.6, repeat: Infinity, ease: 'easeInOut' }
                    : { duration: 0.35, ease: 'easeOut' }
                }
                className={`flex items-center gap-2.5 px-3 py-1.5 rounded-lg border transition-colors ${
                  p.bankrupt
                    ? 'opacity-40 bg-transparent'
                    : isActive
                    ? 'bg-[#1a2230]'
                    : 'bg-[#121720]/70'
                }`}
              >
                <motion.div
                  animate={
                    isActive
                      ? {
                          scale: [1, 1.07, 1],
                          opacity: 1,
                          boxShadow: [
                            `0 0 0px ${p.color}00`,
                            `0 0 12px ${p.color}66`,
                            `0 0 0px ${p.color}00`,
                          ],
                        }
                      : p.bankrupt
                      ? { scale: 0.92, opacity: 0.5, boxShadow: '0 0 0px rgba(0,0,0,0)' }
                      : { scale: 0.96, opacity: 0.82, boxShadow: '0 0 0px rgba(0,0,0,0)' }
                  }
                  transition={
                    isActive
                      ? { duration: 2.6, repeat: Infinity, ease: 'easeInOut' }
                      : { duration: 0.35, ease: 'easeOut' }
                  }
                  className="w-8 h-8 rounded-lg flex items-center justify-center shrink-0 border"
                  style={{
                    backgroundColor: `${p.color}20`,
                    borderColor: isActive ? p.color : `${p.color}4d`,
                    color: p.color,
                  }}
                >
                  <TokenGlyph style={p.tokenStyle} className="w-4 h-4" />
                </motion.div>

                <div className="min-w-0">
                  <div className="flex items-center gap-1.5 text-xs font-semibold text-[#f3efe6] whitespace-nowrap">
                    <span>{p.name}</span>
                    {p.detainedTurns > 0 && !p.bankrupt && (
                      <span className="text-[11px] font-normal text-amber-400">
                        · Hold
                      </span>
                    )}
                    {p.bankrupt && (
                      <span className="text-[11px] font-normal text-rose-400">
                        · Bankrupt
                      </span>
                    )}
                  </div>
                  <div className="flex items-center gap-1.5 text-[11px] text-[#b8ae9c] font-mono-tabular whitespace-nowrap">
                    <span className="text-[#f3efe6]">${p.cash.toLocaleString()}</span>
                    <span aria-hidden="true">·</span>
                    <span>{deedCount} deeds</span>
                    <span aria-hidden="true">·</span>
                    <span>NW ${netWorth.toLocaleString()}</span>
                  </div>
                </div>
              </motion.div>
            );
          })}
        </div>

        {/* Market Phase & Utility Controls */}
        <div className="pointer-events-auto flex items-center gap-2 bg-[#0d1117]/92 border border-white/12 rounded-xl px-3.5 py-2 shrink-0">
          <div className="pr-3 border-r border-white/10">
            <div className="flex items-center gap-2 text-xs font-semibold text-[#f3efe6] whitespace-nowrap">
              <span
                className="w-2 h-2 rounded-xs shrink-0"
                style={{ backgroundColor: marketPhase.accentHex }}
              />
              <span>{marketPhase.name}</span>
              <span className="text-[#b8ae9c] font-normal">· Turn {turnNumber}</span>
            </div>
            <div className="text-[11px] text-[#b8ae9c] font-mono-tabular whitespace-nowrap mt-0.5">
              Rent ×{marketPhase.rentMultiplier.toFixed(2)} · Transit ×{marketPhase.transitMultiplier.toFixed(2)} · Build ×{marketPhase.buildCostMultiplier.toFixed(2)} · Pool ${clearingPool}
            </div>
          </div>

          <button
            type="button"
            onClick={onOpenSummary}
            aria-label="Match summary"
            title="Match Summary"
            className="p-2 rounded-lg text-[#cfc6b4] hover:text-white hover:bg-white/8 transition-colors cursor-pointer"
          >
            <BarChart3 className="w-4 h-4 text-[#d4a84f]" />
          </button>

          <button
            type="button"
            onClick={onToggleMute}
            aria-label={muted ? 'Unmute audio' : 'Mute audio'}
            className="p-2 rounded-lg text-[#cfc6b4] hover:text-white hover:bg-white/8 transition-colors cursor-pointer"
          >
            {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
          </button>

          <button
            type="button"
            onClick={onPause}
            aria-label="Pause game"
            className="p-2 rounded-lg text-[#cfc6b4] hover:text-white hover:bg-white/8 transition-colors cursor-pointer"
          >
            <Pause className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* CONTEXTUAL OVERLAYS (kept compact at bottom corners/above dock so center 3D board stays clear) */}
      <div className="flex items-end justify-between gap-4 my-auto pointer-events-none">
        {/* Quiet 3-line ledger feed bottom-left */}
        <div className="hidden lg:flex flex-col gap-1 max-w-xs bg-[#0d1117]/82 border border-white/10 rounded-lg px-3 py-2 text-[11px] text-[#cfc6b4]">
          {recentLogs.slice(0, 3).map((entry) => (
            <div key={entry.id} className="truncate">
              <span className="text-[#8e8575] font-mono-tabular mr-1.5">T{entry.turn}</span>
              <span style={{ color: entry.playerColor || '#e5dfd3' }}>{entry.text}</span>
            </div>
          ))}
        </div>

        {/* Right contextual card: Property Purchase / Market Dispatch / Tile Inspector */}
        <div className="ml-auto flex flex-col gap-3 items-end">
          {activeMarketCard && (
            <div className="pointer-events-auto w-80 bg-[#0d1117]/95 border border-[#d4a84f]/50 rounded-xl p-4 shadow-2xl">
              <div className="text-[11px] font-medium text-[#d4a84f] mb-1">
                Market Dispatch
              </div>
              <h3 className="font-display text-lg font-bold text-[#f3efe6] mb-1.5">
                {activeMarketCard.title}
              </h3>
              <p className="text-xs text-[#cfc6b4] leading-relaxed mb-4">
                {activeMarketCard.body}
              </p>
              <button
                type="button"
                onClick={onAcknowledgeCard}
                className="w-full py-2 px-4 rounded-lg bg-[#d4a84f] hover:bg-[#e0b865] text-[#0d1117] font-semibold text-xs transition-colors cursor-pointer"
              >
                Continue
              </button>
            </div>
          )}

          {showBuyPrompt && landedTile && (
            <div className="pointer-events-auto w-80 bg-[#0d1117]/95 border border-[#d4a84f]/55 rounded-xl p-4 shadow-2xl">
              <div className="flex items-center justify-between mb-1">
                <span className="text-[11px] font-medium text-[#d4a84f]">
                  {landedTile.districtName || 'Transit Hub'}
                </span>
                <span className="text-xs font-mono-tabular font-semibold text-[#f3efe6]">
                  ${landedTile.price}
                </span>
              </div>
              <h3 className="font-display text-xl font-bold text-[#f3efe6] mb-1">
                {landedTile.name}
              </h3>
              <p className="text-xs text-[#b8ae9c] mb-4">
                Base Rent ${calculateRent(landedTile.index, {
                  ...properties,
                  [landedTile.index]: { ...landedProp, ownerId: currentPlayer.id },
                }, marketPhaseId)} · Unowned Deed
              </p>

              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  disabled={currentPlayer.cash < (landedTile.price ?? 0)}
                  onClick={() => onBuyProperty(landedTile.index)}
                  className="py-2.5 px-3 rounded-lg bg-[#d4a84f] hover:bg-[#e0b865] disabled:opacity-40 disabled:cursor-not-allowed text-[#0d1117] font-semibold text-xs transition-colors cursor-pointer"
                >
                  Buy (${landedTile.price})
                </button>
                <button
                  type="button"
                  onClick={() => onDeclineToAuction(landedTile.index)}
                  className="py-2.5 px-3 rounded-lg bg-[#18202c] hover:bg-[#222c3d] border border-white/15 text-[#f3efe6] font-semibold text-xs transition-colors cursor-pointer"
                >
                  Auction
                </button>
              </div>
            </div>
          )}

          {!showBuyPrompt && !activeMarketCard && inspectedTile && (
            <div className="pointer-events-auto w-76 bg-[#0d1117]/95 border border-white/15 rounded-xl p-4 shadow-2xl">
              <div className="flex items-start justify-between gap-2 mb-2">
                <div>
                  <div className="flex items-center gap-2 text-[11px] text-[#b8ae9c]">
                    {inspectedTile.districtColor && (
                      <span
                        className="w-2.5 h-2.5 rounded-xs inline-block"
                        style={{ backgroundColor: inspectedTile.districtColor }}
                      />
                    )}
                    <span>{inspectedTile.districtName || inspectedTile.subtitle}</span>
                  </div>
                  <h3 className="font-display text-lg font-bold text-[#f3efe6]">
                    {inspectedTile.name}
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => onSelectTile(null)}
                  aria-label="Close inspector"
                  className="p-1 rounded-md text-[#b8ae9c] hover:text-white cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {(inspectedTile.kind === 'property' || inspectedTile.kind === 'transit') &&
              inspectedProp ? (
                <div className="space-y-2 text-xs">
                  <div className="flex justify-between text-[#cfc6b4] font-mono-tabular">
                    <span>List Price</span>
                    <span className="text-[#f3efe6]">${inspectedTile.price}</span>
                  </div>
                  <div className="flex justify-between text-[#cfc6b4] font-mono-tabular">
                    <span>Owner</span>
                    <span
                      className="font-sans font-medium"
                      style={{ color: inspectedOwner?.color || '#b8ae9c' }}
                    >
                      {inspectedOwner ? inspectedOwner.name : 'Unowned'}
                    </span>
                  </div>
                  <div className="flex justify-between items-center text-[#cfc6b4] font-mono-tabular">
                    <span>Current Rent</span>
                    <span className="inline-flex items-center gap-1.5 text-[#f3efe6]">
                      {inspectedProp.mortgaged
                        ? 'Mortgaged ($0)'
                        : inspectedOwner
                        ? `$${calculateRent(inspectedTile.index, properties, marketPhaseId)}`
                        : `$${Math.round(
                            (inspectedTile.baseRent ?? 0) * (inspectedTrend?.multiplier ?? 1)
                          )}`}
                      {!inspectedProp.mortgaged && inspectedTrend && inspectedTrend.direction === 'up' && (
                        <ArrowUp
                          className="w-3.5 h-3.5 text-emerald-400"
                          aria-label={`Trending up ${inspectedTrend.percentDelta}%`}
                        />
                      )}
                      {!inspectedProp.mortgaged && inspectedTrend && inspectedTrend.direction === 'down' && (
                        <ArrowDown
                          className="w-3.5 h-3.5 text-rose-400"
                          aria-label={`Trending down ${inspectedTrend.percentDelta}%`}
                        />
                      )}
                    </span>
                  </div>
                  {inspectedTrend && (
                    <div className="flex justify-between items-center text-[#cfc6b4]">
                      <span>Market Cycle</span>
                      <span
                        className={`inline-flex items-center gap-1 font-mono-tabular text-[11px] font-semibold ${
                          inspectedTrend.direction === 'up'
                            ? 'text-emerald-400'
                            : inspectedTrend.direction === 'down'
                            ? 'text-rose-400'
                            : 'text-[#b8ae9c]'
                        }`}
                      >
                        {inspectedTrend.direction === 'up' ? (
                          <ArrowUp className="w-3 h-3 shrink-0" />
                        ) : inspectedTrend.direction === 'down' ? (
                          <ArrowDown className="w-3 h-3 shrink-0" />
                        ) : (
                          <Minus className="w-3 h-3 shrink-0" />
                        )}
                        <span>{inspectedTrend.label}</span>
                      </span>
                    </div>
                  )}
                  {inspectedTile.kind === 'property' && inspectedTile.district && (
                    <div className="flex justify-between text-[#cfc6b4] font-mono-tabular">
                      <span>Development</span>
                      <span className="text-[#f3efe6]">
                        {inspectedProp.level === 4
                          ? 'Grand Tower'
                          : `${inspectedProp.level} / 3 Estates`}
                      </span>
                    </div>
                  )}

                  {inspectedOwner &&
                    humanPlayer &&
                    inspectedOwner.id === humanPlayer.id &&
                    inspectedTile.district &&
                    hasDistrictMonopoly(inspectedOwner.id, inspectedTile.district, properties) && (
                      <button
                        type="button"
                        disabled={!inspectedBuildCheck.allowed}
                        onClick={() => onBuildOnTile(inspectedTile.index)}
                        className="w-full mt-2 py-2 px-3 rounded-lg bg-[#d4a84f] hover:bg-[#e0b865] disabled:opacity-40 text-[#0d1117] font-semibold text-xs transition-colors cursor-pointer"
                      >
                        {inspectedProp.level >= 4
                          ? 'Max Development'
                          : inspectedBuildCheck.allowed
                          ? `Build (+$${inspectedBuildCheck.cost})`
                          : inspectedBuildCheck.reason}
                      </button>
                    )}
                </div>
              ) : (
                <p className="text-xs text-[#cfc6b4]">{inspectedTile.subtitle}</p>
              )}
            </div>
          )}
        </div>
      </div>

      {/* COLLAPSIBLE BOTTOM CONTROL DOCK */}
      <div className="flex flex-col items-center">
        <button
          type="button"
          onClick={onToggleDock}
          className="pointer-events-auto inline-flex items-center gap-1.5 px-3 py-1 rounded-t-lg bg-[#0d1117]/92 border border-b-0 border-white/12 text-[11px] font-medium text-[#cfc6b4] hover:text-white transition-colors cursor-pointer"
        >
          {dockCollapsed ? (
            <>
              <ChevronUp className="w-3.5 h-3.5" />
              <span>Show Controls</span>
            </>
          ) : (
            <>
              <ChevronDown className="w-3.5 h-3.5" />
              <span>Hide Controls</span>
            </>
          )}
        </button>

        {!dockCollapsed && (
          <div className="pointer-events-auto flex flex-wrap items-center justify-center gap-2.5 bg-[#0d1117]/94 border border-[#d4a84f]/25 rounded-xl px-4 py-2.5 shadow-2xl max-w-[94vw]">
            {/* Active Turn Seat Indicator */}
            {currentPlayer && isHumanTurn && (
              <div className="flex items-center gap-2 px-3 py-2 rounded-lg bg-[#151a23] border border-white/10 text-xs font-semibold text-[#f3efe6] whitespace-nowrap">
                <span style={{ color: currentPlayer.color }}>
                  <TokenGlyph style={currentPlayer.tokenStyle} className="w-3.5 h-3.5" />
                </span>
                <span>{currentPlayer.name}</span>
              </div>
            )}

            {/* Primary Turn Action */}
            {isHumanTurn && turnPhase === 'awaiting_roll' && (
              <button
                type="button"
                onClick={onRollDice}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#d4a84f] hover:bg-[#e0b865] text-[#0d1117] font-semibold text-xs tracking-wide transition-colors cursor-pointer whitespace-nowrap"
              >
                <Coins className="w-4 h-4" />
                <span>Roll Dice</span>
              </button>
            )}

            {isHumanTurn && turnPhase === 'turn_end' && (
              <button
                type="button"
                onClick={onEndTurn}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#10b981] hover:bg-[#34d399] text-[#08120e] font-semibold text-xs tracking-wide transition-colors cursor-pointer whitespace-nowrap"
              >
                <span>End Turn</span>
              </button>
            )}

            {(!isHumanTurn || (turnPhase !== 'awaiting_roll' && turnPhase !== 'turn_end')) && (
              <div className="px-4 py-2 rounded-lg bg-[#161c26] border border-white/10 text-xs font-medium text-[#cfc6b4] whitespace-nowrap">
                {turnPhase === 'rolling'
                  ? 'Rolling Dice...'
                  : turnPhase === 'moving'
                  ? `${currentPlayer?.name} Moving...`
                  : turnPhase === 'landed_action'
                  ? 'Resolve Tile Action'
                  : turnPhase === 'auction'
                  ? 'Live Auction'
                  : `${currentPlayer?.name}'s Turn`}
              </div>
            )}

            {lastDice && (
              <div className="px-3 py-2 rounded-lg bg-[#151a23] border border-white/10 text-xs font-mono-tabular text-[#f3efe6] whitespace-nowrap">
                {lastDice[0]} + {lastDice[1]} = {lastDice[0] + lastDice[1]}
              </div>
            )}

            <div className="h-6 w-px bg-white/12 hidden sm:block" />

            {/* Portfolio, Trade Desk & Match Summary */}
            <button
              type="button"
              onClick={onOpenPortfolio}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#18202c] hover:bg-[#222c3d] border border-white/12 text-xs font-medium text-[#f3efe6] transition-colors cursor-pointer whitespace-nowrap"
            >
              <Building2 className="w-3.5 h-3.5 text-[#d4a84f]" />
              <span>Portfolio</span>
            </button>

            <button
              type="button"
              onClick={onOpenTrade}
              disabled={!humanPlayer || humanPlayer.bankrupt}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#18202c] hover:bg-[#222c3d] disabled:opacity-40 border border-white/12 text-xs font-medium text-[#f3efe6] transition-colors cursor-pointer whitespace-nowrap"
            >
              <Handshake className="w-3.5 h-3.5 text-[#d4a84f]" />
              <span>Trade Desk</span>
            </button>

            <button
              type="button"
              onClick={onOpenSummary}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#18202c] hover:bg-[#222c3d] border border-white/12 text-xs font-medium text-[#f3efe6] transition-colors cursor-pointer whitespace-nowrap"
            >
              <BarChart3 className="w-3.5 h-3.5 text-[#d4a84f]" />
              <span>Summary</span>
            </button>

            <div className="h-6 w-px bg-white/12 hidden sm:block" />

            {/* Camera Presets */}
            <div className="flex items-center gap-1 p-1 rounded-lg bg-[#151a23] border border-white/10">
              <Eye className="w-3.5 h-3.5 text-[#b8ae9c] ml-1.5 mr-1" />
              {(
                [
                  { id: 'overview', label: 'Overview' },
                  { id: 'follow', label: 'Follow' },
                  { id: 'board_low', label: 'Angle' },
                ] as const
              ).map((preset) => (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => onChangeCamera(preset.id)}
                  className={`px-2.5 py-1 rounded-md text-[11px] font-medium transition-colors cursor-pointer whitespace-nowrap ${
                    cameraPreset === preset.id
                      ? 'bg-[#d4a84f] text-[#0d1117]'
                      : 'text-[#cfc6b4] hover:text-white'
                  }`}
                >
                  {preset.label}
                </button>
              ))}
            </div>
          </div>
        )}

        <MarketNewsTicker
          players={players}
          properties={properties}
          marketPhaseId={marketPhaseId}
          clearingPool={clearingPool}
          recentLogs={recentLogs}
        />
      </div>
    </div>
  );
};
