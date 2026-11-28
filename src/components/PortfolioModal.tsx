import React from 'react';
import { X } from 'lucide-react';
import { BOARD_TILES } from '../game/boardData';
import {
  calculateRent,
  canBuildOnTile,
  getEffectiveBuildCost,
  getMortgageValue,
  getPlayerPropertyIndices,
  getRedeemCost,
  hasDistrictMonopoly,
} from '../game/economyEngine';
import { MarketPhaseId, Player, PropertyState } from '../game/types';

interface PortfolioModalProps {
  humanPlayer: Player;
  properties: Record<number, PropertyState>;
  marketPhaseId: MarketPhaseId;
  canAct: boolean;
  onBuild: (tileIndex: number) => void;
  onSellBuilding: (tileIndex: number) => void;
  onToggleMortgage: (tileIndex: number) => void;
  onClose: () => void;
}

export const PortfolioModal: React.FC<PortfolioModalProps> = ({
  humanPlayer,
  properties,
  marketPhaseId,
  canAct,
  onBuild,
  onSellBuilding,
  onToggleMortgage,
  onClose,
}) => {
  const ownedIndices = getPlayerPropertyIndices(humanPlayer.id, properties);

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/75 p-4">
      <div className="w-full max-w-3xl bg-[#0f141d] border border-[#d4a84f]/35 rounded-xl p-6 shadow-2xl max-h-[88vh] flex flex-col">
        <div className="flex items-center justify-between gap-4 pb-4 border-b border-white/10">
          <div>
            <h2 className="font-display text-2xl font-bold text-[#f3efe6]">
              Asset &amp; District Portfolio
            </h2>
            <p className="text-xs text-[#b8ae9c]">
              Liquid Cash: <span className="font-mono-tabular text-[#f3efe6]">${humanPlayer.cash.toLocaleString()}</span> · Complete a district monopoly to construct estates and grand towers.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close portfolio"
            className="p-2 rounded-lg text-[#b8ae9c] hover:text-white hover:bg-white/8 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="py-4 overflow-y-auto flex-1 space-y-2.5">
          {ownedIndices.length === 0 ? (
            <div className="py-12 text-center text-sm text-[#8e8575]">
              You do not hold any property deeds yet. Land on unowned tiles or win auctions to expand your portfolio.
            </div>
          ) : (
            ownedIndices.map((idx) => {
              const tile = BOARD_TILES[idx];
              const prop = properties[idx];
              const monopoly =
                tile.district &&
                hasDistrictMonopoly(humanPlayer.id, tile.district, properties);
              const buildCheck = canBuildOnTile(
                humanPlayer.id,
                idx,
                properties,
                humanPlayer.cash,
                marketPhaseId
              );
              const rent = calculateRent(idx, properties, marketPhaseId);
              const mortgageGain = getMortgageValue(idx);
              const redeemCost = getRedeemCost(idx);
              const sellRefund = Math.round(
                getEffectiveBuildCost(idx, marketPhaseId) * 0.5
              );

              return (
                <div
                  key={idx}
                  className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-[#141a24] border border-white/10 rounded-xl px-4 py-3"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 text-xs text-[#b8ae9c]">
                      <span
                        className="w-2.5 h-2.5 rounded-xs shrink-0"
                        style={{ backgroundColor: tile.districtColor || '#475569' }}
                      />
                      <span>{tile.districtName || 'Transit Hub'}</span>
                      {monopoly && (
                        <span className="text-[#d4a84f] font-medium">
                          · Monopoly
                        </span>
                      )}
                      {prop.mortgaged && (
                        <span className="text-amber-400 font-medium">
                          · Mortgaged
                        </span>
                      )}
                    </div>
                    <div className="font-display text-base font-bold text-[#f3efe6]">
                      {tile.name}
                    </div>
                    <div className="text-xs font-mono-tabular text-[#cfc6b4]">
                      Rent ${rent} ·{' '}
                      {tile.kind === 'property'
                        ? prop.level === 4
                          ? 'Grand Tower'
                          : `${prop.level} / 3 Estates`
                        : 'Transit Yield'}
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    {tile.kind === 'property' && monopoly && (
                      <>
                        <button
                          type="button"
                          disabled={!canAct || !buildCheck.allowed}
                          onClick={() => onBuild(idx)}
                          className="px-3 py-1.5 rounded-lg bg-[#d4a84f] hover:bg-[#e0b865] disabled:opacity-35 disabled:cursor-not-allowed text-[#0d1117] text-xs font-semibold cursor-pointer"
                          title={buildCheck.reason}
                        >
                          {prop.level >= 4
                            ? 'Maxed'
                            : prop.level === 3
                            ? `Build Tower ($${buildCheck.cost})`
                            : `Build Estate ($${buildCheck.cost})`}
                        </button>

                        {prop.level > 0 && (
                          <button
                            type="button"
                            disabled={!canAct}
                            onClick={() => onSellBuilding(idx)}
                            className="px-3 py-1.5 rounded-lg bg-[#1d2534] hover:bg-[#283247] disabled:opacity-35 text-xs font-medium text-[#cfc6b4] cursor-pointer"
                          >
                            Sell (+${sellRefund})
                          </button>
                        )}
                      </>
                    )}

                    {prop.level === 0 && (
                      <button
                        type="button"
                        disabled={
                          !canAct || (prop.mortgaged && humanPlayer.cash < redeemCost)
                        }
                        onClick={() => onToggleMortgage(idx)}
                        className="px-3 py-1.5 rounded-lg bg-[#18202c] hover:bg-[#222c3d] disabled:opacity-35 border border-white/12 text-xs font-medium text-[#f3efe6] cursor-pointer"
                      >
                        {prop.mortgaged
                          ? `Redeem (-$${redeemCost})`
                          : `Mortgage (+$${mortgageGain})`}
                      </button>
                    )}
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
};
