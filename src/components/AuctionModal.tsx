import React from 'react';
import { Gavel } from 'lucide-react';
import { BOARD_TILES } from '../game/boardData';
import { AuctionState, Player } from '../game/types';

interface AuctionModalProps {
  auction: AuctionState;
  players: Player[];
  onBid: (playerId: string, amount: number) => void;
  onPass: (playerId: string) => void;
}

export const AuctionModal: React.FC<AuctionModalProps> = ({
  auction,
  players,
  onBid,
  onPass,
}) => {
  const tile = BOARD_TILES[auction.tileIndex];
  const highestBidder = auction.highestBidderId
    ? players.find((p) => p.id === auction.highestBidderId)
    : null;
  const activeBidder = players.find((p) => p.id === auction.activeBidderId);
  const isHumanTurn = activeBidder?.isHuman;

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/75 p-4">
      <div className="w-full max-w-md bg-[#0f141d] border border-[#d4a84f]/45 rounded-xl p-6 shadow-2xl">
        <div className="flex items-center gap-2.5 text-xs font-medium text-[#d4a84f] mb-1">
          <Gavel className="w-4 h-4" />
          <span>Public Property Auction</span>
        </div>

        <h2 className="font-display text-2xl font-bold text-[#f3efe6]">
          {tile.name}
        </h2>
        <p className="text-xs text-[#b8ae9c] mb-5">
          {tile.districtName || 'Transit Hub'} · List Value ${tile.price}
        </p>

        <div className="bg-[#141a24] border border-white/10 rounded-xl p-4 mb-5">
          <div className="flex items-baseline justify-between mb-2">
            <span className="text-xs text-[#b8ae9c]">Current Highest Bid</span>
            <span className="font-mono-tabular text-2xl font-bold text-[#f3efe6]">
              ${auction.currentBid}
            </span>
          </div>
          <div className="flex items-center justify-between text-xs">
            <span className="text-[#b8ae9c]">Leading Bidder</span>
            <span
              className="font-semibold"
              style={{ color: highestBidder?.color || '#8e8575' }}
            >
              {highestBidder ? highestBidder.name : 'Opening Floor'}
            </span>
          </div>
        </div>

        {/* Participant status list */}
        <div className="space-y-1.5 mb-5">
          {players
            .filter((p) => !p.bankrupt)
            .map((p) => {
              const passed = auction.passedPlayerIds.includes(p.id);
              const isTurn = p.id === auction.activeBidderId;
              return (
                <div
                  key={p.id}
                  className={`flex items-center justify-between px-3 py-1.5 rounded-lg text-xs ${
                    isTurn
                      ? 'bg-[#1d2534] border border-[#d4a84f]/60'
                      : 'bg-[#121720] border border-white/5'
                  } ${passed ? 'opacity-45' : ''}`}
                >
                  <span className="flex items-center gap-2">
                    <span
                      className="w-2 h-2 rounded-xs"
                      style={{ backgroundColor: p.color }}
                    />
                    <span className="font-medium text-[#f3efe6]">{p.name}</span>
                  </span>
                  <span className="font-mono-tabular text-[#b8ae9c]">
                    {passed ? 'Passed' : isTurn ? 'Bidding...' : `$${p.cash}`}
                  </span>
                </div>
              );
            })}
        </div>

        {isHumanTurn && activeBidder ? (
          <div className="space-y-2">
            <div className="grid grid-cols-3 gap-2">
              {[10, 25, 50].map((inc) => {
                const nextBid = auction.currentBid + inc;
                const canAfford = activeBidder.cash >= nextBid;
                return (
                  <button
                    key={inc}
                    type="button"
                    disabled={!canAfford}
                    onClick={() => onBid(activeBidder.id, nextBid)}
                    className="py-2.5 px-2 rounded-lg bg-[#d4a84f] hover:bg-[#e0b865] disabled:opacity-40 text-[#0d1117] font-mono-tabular font-semibold text-xs cursor-pointer"
                  >
                    +${inc} (${nextBid})
                  </button>
                );
              })}
            </div>
            <button
              type="button"
              onClick={() => onPass(activeBidder.id)}
              className="w-full py-2.5 px-4 rounded-lg bg-[#18202c] hover:bg-[#222c3d] border border-white/12 text-xs font-medium text-[#cfc6b4] cursor-pointer"
            >
              Pass &amp; Withdraw
            </button>
          </div>
        ) : (
          <div className="text-center py-2 text-xs text-[#b8ae9c]">
            Awaiting {activeBidder?.name}'s bid...
          </div>
        )}
      </div>
    </div>
  );
};
