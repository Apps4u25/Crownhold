import React from 'react';
import { ArrowLeftRight, Handshake, X } from 'lucide-react';
import { BOARD_TILES } from '../game/boardData';
import { IncomingTradeProposal, Player } from '../game/types';

interface IncomingTradeModalProps {
  proposal: IncomingTradeProposal;
  players: Player[];
  onAccept: () => void;
  onCounter: () => void;
  onDecline: () => void;
}

export const IncomingTradeModal: React.FC<IncomingTradeModalProps> = ({
  proposal,
  players,
  onAccept,
  onCounter,
  onDecline,
}) => {
  const { offer, rationale } = proposal;
  const fromPlayer = players.find((p) => p.id === offer.fromPlayerId);
  const toPlayer = players.find((p) => p.id === offer.toPlayerId);
  if (!fromPlayer || !toPlayer) return null;

  const canAffordRequest = toPlayer.cash >= offer.requestCash;

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/75 p-4">
      <div className="w-full max-w-lg bg-[#0f141d] border border-[#d4a84f]/50 rounded-xl p-6 shadow-2xl">
        <div className="flex items-start justify-between gap-3 mb-2">
          <div className="flex items-center gap-2 text-xs font-semibold text-[#d4a84f]">
            <Handshake className="w-4 h-4" />
            <span>Incoming Trade Proposal</span>
          </div>
          <button
            type="button"
            onClick={onDecline}
            aria-label="Decline trade proposal"
            className="p-1 rounded-md text-[#b8ae9c] hover:text-white cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <h2 className="font-display text-2xl font-bold text-[#f3efe6] mb-1">
          {fromPlayer.name} Proposes a Deal
        </h2>
        <p className="text-xs text-[#cfc6b4] leading-relaxed mb-5">
          {rationale}
        </p>

        <div className="grid grid-cols-1 sm:grid-cols-[1fr_auto_1fr] items-stretch gap-3 mb-6">
          {/* AI Gives */}
          <div className="bg-[#141a24] border border-white/10 rounded-lg p-3">
            <div className="flex items-center gap-2 text-xs font-semibold text-[#f3efe6] mb-2">
              <span
                className="w-2 h-2 rounded-xs shrink-0"
                style={{ backgroundColor: fromPlayer.color }}
              />
              <span className="truncate">{fromPlayer.name} Offers</span>
            </div>
            <div className="space-y-1.5 text-xs">
              {offer.offerCash > 0 && (
                <div className="font-mono-tabular font-semibold text-[#d4a84f]">
                  +${offer.offerCash.toLocaleString()} Cash
                </div>
              )}
              {offer.offerTileIndices.map((idx) => {
                const tile = BOARD_TILES[idx];
                return (
                  <div key={idx} className="flex items-center gap-1.5 text-[#e5dfd3]">
                    <span
                      className="w-2 h-2 rounded-xs shrink-0"
                      style={{ backgroundColor: tile.districtColor || '#64748b' }}
                    />
                    <span className="truncate">{tile.name}</span>
                  </div>
                );
              })}
              {offer.offerCash === 0 && offer.offerTileIndices.length === 0 && (
                <div className="text-[#8e8575]">No assets</div>
              )}
            </div>
          </div>

          <div className="hidden sm:flex items-center justify-center text-[#d4a84f]">
            <ArrowLeftRight className="w-4 h-4" />
          </div>

          {/* Human Gives */}
          <div className="bg-[#141a24] border border-white/10 rounded-lg p-3">
            <div className="flex items-center gap-2 text-xs font-semibold text-[#f3efe6] mb-2">
              <span
                className="w-2 h-2 rounded-xs shrink-0"
                style={{ backgroundColor: toPlayer.color }}
              />
              <span className="truncate">{toPlayer.name} Gives</span>
            </div>
            <div className="space-y-1.5 text-xs">
              {offer.requestCash > 0 && (
                <div className="font-mono-tabular font-semibold text-rose-400">
                  -${offer.requestCash.toLocaleString()} Cash
                </div>
              )}
              {offer.requestTileIndices.map((idx) => {
                const tile = BOARD_TILES[idx];
                return (
                  <div key={idx} className="flex items-center gap-1.5 text-[#e5dfd3]">
                    <span
                      className="w-2 h-2 rounded-xs shrink-0"
                      style={{ backgroundColor: tile.districtColor || '#64748b' }}
                    />
                    <span className="truncate">{tile.name}</span>
                  </div>
                );
              })}
              {offer.requestCash === 0 && offer.requestTileIndices.length === 0 && (
                <div className="text-[#8e8575]">No assets</div>
              )}
            </div>
          </div>
        </div>

        <div className="grid grid-cols-3 gap-2">
          <button
            type="button"
            onClick={onDecline}
            className="py-2.5 px-3 rounded-lg bg-[#18202c] hover:bg-[#222c3d] border border-white/12 text-xs font-medium text-[#cfc6b4] cursor-pointer"
          >
            Decline
          </button>
          <button
            type="button"
            onClick={onCounter}
            className="py-2.5 px-3 rounded-lg bg-[#18202c] hover:bg-[#222c3d] border border-[#d4a84f]/35 text-xs font-semibold text-[#f3efe6] cursor-pointer"
          >
            Counter
          </button>
          <button
            type="button"
            disabled={!canAffordRequest}
            onClick={onAccept}
            className="py-2.5 px-3 rounded-lg bg-[#d4a84f] hover:bg-[#e0b865] disabled:opacity-40 text-[#0d1117] text-xs font-semibold cursor-pointer"
          >
            Accept Deal
          </button>
        </div>
      </div>
    </div>
  );
};
