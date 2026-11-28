import React from 'react';
import { BarChart3, Landmark, Trophy, X } from 'lucide-react';
import { MARKET_PHASES } from '../game/boardData';
import { calculateNetWorth, getOwnedDistricts } from '../game/economyEngine';
import { MarketPhaseId, Player, PropertyState } from '../game/types';

interface MatchSummaryModalProps {
  players: Player[];
  currentPlayerIndex: number;
  properties: Record<number, PropertyState>;
  marketPhaseId: MarketPhaseId;
  clearingPool: number;
  turnNumber: number;
  onClose: () => void;
}

export const MatchSummaryModal: React.FC<MatchSummaryModalProps> = ({
  players,
  currentPlayerIndex,
  properties,
  marketPhaseId,
  clearingPool,
  turnNumber,
  onClose,
}) => {
  const allProps = Object.values(properties);
  const totalDeeds = allProps.length;
  const claimedDeeds = allProps.filter((pr) => pr.ownerId !== null).length;
  const unclaimedDeeds = Math.max(0, totalDeeds - claimedDeeds);
  const unclaimedPct =
    totalDeeds > 0 ? Math.round((unclaimedDeeds / totalDeeds) * 100) : 0;

  const marketPhase = MARKET_PHASES[marketPhaseId];
  const activePlayerId = players[currentPlayerIndex]?.id;

  const ranked = [...players]
    .map((p) => {
      const owned = allProps.filter((pr) => pr.ownerId === p.id);
      const deedCount = owned.length;
      const ownershipPct =
        totalDeeds > 0 ? Math.round((deedCount / totalDeeds) * 100) : 0;
      const netWorth = calculateNetWorth(p, properties, marketPhaseId);
      const monopolies = getOwnedDistricts(p.id, properties).length;
      const estates = owned.reduce(
        (sum, pr) => sum + (pr.level > 0 && pr.level < 4 ? pr.level : 0),
        0
      );
      const towers = owned.filter((pr) => pr.level === 4).length;

      return {
        player: p,
        deedCount,
        ownershipPct,
        netWorth,
        monopolies,
        estates,
        towers,
      };
    })
    .sort((a, b) => {
      if (a.player.bankrupt !== b.player.bankrupt) {
        return a.player.bankrupt ? 1 : -1;
      }
      return b.netWorth - a.netWorth;
    });

  const maxNetWorth = Math.max(1, ...ranked.map((r) => r.netWorth));

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/75 p-4">
      <div className="w-full max-w-2xl bg-[#0f141d] border border-[#d4a84f]/35 rounded-xl p-6 shadow-2xl max-h-[88vh] flex flex-col">
        {/* Header */}
        <div className="flex items-center justify-between gap-4 pb-4 border-b border-white/10">
          <div>
            <div className="flex items-center gap-2 text-xs font-semibold text-[#d4a84f] mb-1">
              <BarChart3 className="w-4 h-4" />
              <span>Turn {turnNumber} Standings</span>
            </div>
            <h2 className="font-display text-2xl font-bold text-[#f3efe6]">
              Match Summary
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close match summary"
            className="p-2 rounded-lg text-[#b8ae9c] hover:text-white hover:bg-white/8 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="py-4 overflow-y-auto flex-1 space-y-4">
          {/* Clearing Pool & Board Control Overview */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="bg-[#141a24] border border-[#d4a84f]/30 rounded-xl p-4 flex items-center justify-between gap-3">
              <div>
                <div className="flex items-center gap-1.5 text-[11px] font-medium text-[#d4a84f] mb-1">
                  <Landmark className="w-3.5 h-3.5" />
                  <span>Grand Clearing Pool</span>
                </div>
                <div className="font-display text-2xl font-bold font-mono-tabular text-[#f3efe6]">
                  ${clearingPool.toLocaleString()}
                </div>
                <div className="text-[11px] text-[#8e8575] mt-0.5">
                  Claimable at Grand Exchange tile
                </div>
              </div>
              <div className="text-right text-[11px] text-[#b8ae9c] font-mono-tabular">
                <div className="font-sans font-semibold text-[#f3efe6] flex items-center justify-end gap-1.5">
                  <span
                    className="w-2 h-2 rounded-xs shrink-0"
                    style={{ backgroundColor: marketPhase.accentHex }}
                  />
                  <span>{marketPhase.name}</span>
                </div>
                <div className="mt-1">Rent ×{marketPhase.rentMultiplier.toFixed(2)}</div>
                <div>Transit ×{marketPhase.transitMultiplier.toFixed(2)}</div>
              </div>
            </div>

            <div className="bg-[#141a24] border border-white/10 rounded-xl p-4 flex flex-col justify-between">
              <div className="flex items-center justify-between text-xs mb-2">
                <span className="font-semibold text-[#f3efe6]">Board Ownership Split</span>
                <span className="font-mono-tabular text-[#b8ae9c]">
                  {claimedDeeds}/{totalDeeds} deeds claimed
                </span>
              </div>

              {/* Multi-segment stacked bar */}
              <div className="w-full h-3 rounded-md overflow-hidden bg-[#0b0f16] border border-white/8 flex">
                {ranked.map(({ player, deedCount }) => {
                  const pct = totalDeeds > 0 ? (deedCount / totalDeeds) * 100 : 0;
                  if (pct <= 0) return null;
                  return (
                    <div
                      key={player.id}
                      style={{ width: `${pct}%`, backgroundColor: player.color }}
                      title={`${player.name}: ${deedCount} deeds (${Math.round(pct)}%)`}
                    />
                  );
                })}
              </div>

              <div className="flex items-center justify-between text-[11px] text-[#8e8575] font-mono-tabular mt-2">
                <span>
                  Claimed {totalDeeds > 0 ? Math.round((claimedDeeds / totalDeeds) * 100) : 0}%
                </span>
                <span>
                  Unclaimed {unclaimedDeeds} ({unclaimedPct}%)
                </span>
              </div>
            </div>
          </div>

          {/* Net Worth Rankings & Ownership Table */}
          <div className="space-y-2.5">
            <div className="flex items-center justify-between text-xs text-[#b8ae9c] px-1">
              <span className="font-semibold text-[#f3efe6] flex items-center gap-1.5">
                <Trophy className="w-3.5 h-3.5 text-[#d4a84f]" />
                <span>Net Worth Rankings</span>
              </span>
              <span className="font-mono-tabular text-[11px]">
                Sorted by Total Valuation
              </span>
            </div>

            {ranked.map((row, idx) => {
              const { player, deedCount, ownershipPct, netWorth, monopolies, estates, towers } =
                row;
              const isLeader = idx === 0 && !player.bankrupt;
              const isTurn = player.id === activePlayerId && !player.bankrupt;
              const nwRatio = Math.max(4, Math.round((netWorth / maxNetWorth) * 100));

              return (
                <div
                  key={player.id}
                  className={`bg-[#141a24] border rounded-xl p-3.5 ${
                    player.bankrupt
                      ? 'opacity-45 border-white/8'
                      : isTurn
                      ? 'border-[#d4a84f]/50'
                      : 'border-white/10'
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-3 mb-2">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span className="font-mono-tabular text-xs font-semibold text-[#8e8575] w-5">
                        0{idx + 1}
                      </span>
                      <span
                        className="w-2.5 h-6 rounded-xs shrink-0"
                        style={{ backgroundColor: player.color }}
                      />
                      <div className="min-w-0">
                        <div className="flex items-center gap-2 text-sm font-semibold text-[#f3efe6]">
                          <span className="truncate">{player.name}</span>
                          {isLeader && (
                            <span className="text-[11px] font-medium text-[#d4a84f]">
                              · Leader
                            </span>
                          )}
                          {isTurn && (
                            <span className="text-[11px] font-medium text-emerald-400">
                              · Active Turn
                            </span>
                          )}
                          {player.bankrupt && (
                            <span className="text-[11px] font-medium text-rose-400">
                              · Bankrupt
                            </span>
                          )}
                        </div>
                        <div className="text-[11px] text-[#b8ae9c] font-mono-tabular">
                          Cash ${player.cash.toLocaleString()} · {monopolies} Monopolies ·{' '}
                          {estates} Estates · {towers} Towers
                        </div>
                      </div>
                    </div>

                    <div className="text-right shrink-0">
                      <div className="font-display text-lg font-bold font-mono-tabular text-[#f3efe6]">
                        {player.bankrupt ? '$0' : `$${netWorth.toLocaleString()}`}
                      </div>
                      <div className="text-[11px] font-mono-tabular text-[#d4a84f]">
                        {ownershipPct}% Board ({deedCount}/{totalDeeds} deeds)
                      </div>
                    </div>
                  </div>

                  {/* Net worth & ownership comparison bars */}
                  {!player.bankrupt && (
                    <div className="grid grid-cols-2 gap-3 pt-1">
                      <div>
                        <div className="flex justify-between text-[10px] text-[#8e8575] mb-1">
                          <span>Net Worth Share</span>
                          <span className="font-mono-tabular">
                            ${netWorth.toLocaleString()}
                          </span>
                        </div>
                        <div className="w-full h-1.5 rounded bg-[#0b0f16] overflow-hidden">
                          <div
                            className="h-full rounded"
                            style={{
                              width: `${nwRatio}%`,
                              backgroundColor: '#d4a84f',
                            }}
                          />
                        </div>
                      </div>
                      <div>
                        <div className="flex justify-between text-[10px] text-[#8e8575] mb-1">
                          <span>Property Ownership</span>
                          <span className="font-mono-tabular">{ownershipPct}%</span>
                        </div>
                        <div className="w-full h-1.5 rounded bg-[#0b0f16] overflow-hidden">
                          <div
                            className="h-full rounded"
                            style={{
                              width: `${Math.max(deedCount > 0 ? 4 : 0, ownershipPct)}%`,
                              backgroundColor: player.color,
                            }}
                          />
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
};
