import React, { useMemo, useState } from 'react';
import { X } from 'lucide-react';
import { BOARD_TILES } from '../game/boardData';
import {
  evaluateTradeForAI,
  getPlayerPropertyIndices,
} from '../game/economyEngine';
import { MarketPhaseId, Player, PropertyState, TradeOffer } from '../game/types';

interface TradeModalProps {
  humanPlayer: Player;
  players: Player[];
  properties: Record<number, PropertyState>;
  marketPhaseId: MarketPhaseId;
  initialRivalId?: string;
  onExecuteTrade: (offer: TradeOffer) => void;
  onClose: () => void;
}

export const TradeModal: React.FC<TradeModalProps> = ({
  humanPlayer,
  players,
  properties,
  marketPhaseId,
  initialRivalId,
  onExecuteTrade,
  onClose,
}) => {
  const rivals = useMemo(
    () => players.filter((p) => p.id !== humanPlayer.id && !p.bankrupt),
    [humanPlayer.id, players]
  );

  const [selectedRivalId, setSelectedRivalId] = useState<string>(
    initialRivalId || rivals[0]?.id || ''
  );
  const [offerCash, setOfferCash] = useState(0);
  const [requestCash, setRequestCash] = useState(0);
  const [offerTiles, setOfferTiles] = useState<number[]>([]);
  const [requestTiles, setRequestTiles] = useState<number[]>([]);

  const selectedRival = rivals.find((r) => r.id === selectedRivalId) || rivals[0];

  // Only unimproved deeds (level === 0) can be traded cleanly
  const humanTradeable = useMemo(
    () =>
      getPlayerPropertyIndices(humanPlayer.id, properties).filter(
        (idx) => properties[idx].level === 0
      ),
    [humanPlayer.id, properties]
  );

  const rivalTradeable = useMemo(
    () =>
      selectedRival
        ? getPlayerPropertyIndices(selectedRival.id, properties).filter(
            (idx) => properties[idx].level === 0
          )
        : [],
    [selectedRival, properties]
  );

  const currentOffer: TradeOffer = {
    fromPlayerId: humanPlayer.id,
    toPlayerId: selectedRival?.id ?? '',
    offerCash,
    requestCash,
    offerTileIndices: offerTiles,
    requestTileIndices: requestTiles,
  };

  const appraisal = useMemo(() => {
    if (selectedRival?.isHuman) {
      const hasAssets =
        offerCash > 0 ||
        requestCash > 0 ||
        offerTiles.length > 0 ||
        requestTiles.length > 0;
      return {
        accepted: hasAssets,
        score: 0,
        reason: hasAssets
          ? `Pass-and-Play exchange with ${selectedRival.name} ready to confirm.`
          : 'Select assets or cash to propose a trade.',
      };
    }
    return evaluateTradeForAI(currentOffer, players, properties, marketPhaseId);
  }, [
    currentOffer,
    marketPhaseId,
    offerCash,
    offerTiles.length,
    players,
    properties,
    requestCash,
    requestTiles.length,
    selectedRival,
  ]);

  const toggleTile = (list: number[], setList: (v: number[]) => void, idx: number) => {
    setList(list.includes(idx) ? list.filter((i) => i !== idx) : [...list, idx]);
  };

  if (!selectedRival) {
    return null;
  }

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/75 p-4">
      <div className="w-full max-w-3xl bg-[#0f141d] border border-[#d4a84f]/35 rounded-xl p-6 shadow-2xl max-h-[90vh] flex flex-col">
        <div className="flex items-center justify-between gap-4 pb-4 border-b border-white/10">
          <div>
            <h2 className="font-display text-2xl font-bold text-[#f3efe6]">
              Bilateral Trade Desk
            </h2>
            <p className="text-xs text-[#b8ae9c]">
              Exchange unimproved deeds and liquid capital to complete district monopolies.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close trade desk"
            className="p-2 rounded-lg text-[#b8ae9c] hover:text-white hover:bg-white/8 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Rival Selector */}
        <div className="flex flex-wrap items-center gap-2 py-3 border-b border-white/10">
          <span className="text-xs text-[#b8ae9c] mr-1">Counterparty:</span>
          {rivals.map((rival) => (
            <button
              key={rival.id}
              type="button"
              onClick={() => {
                setSelectedRivalId(rival.id);
                setRequestTiles([]);
                setRequestCash(0);
              }}
              className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                selectedRival.id === rival.id
                  ? 'bg-[#1f2937] border border-[#d4a84f] text-[#f3efe6]'
                  : 'bg-[#141a24] border border-white/10 text-[#b8ae9c] hover:text-white'
              }`}
            >
              <span
                className="w-2.5 h-2.5 rounded-xs"
                style={{ backgroundColor: rival.color }}
              />
              <span>{rival.name}</span>
              <span className="font-mono-tabular text-[11px] opacity-80">
                ${rival.cash}
              </span>
            </button>
          ))}
        </div>

        {/* Two-column Offer Builder */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5 py-4 overflow-y-auto flex-1">
          {/* Your Side */}
          <div className="bg-[#141a24] border border-white/10 rounded-xl p-4 flex flex-col gap-3">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold text-[#f3efe6]">Your Offer</h3>
              <span className="text-xs font-mono-tabular text-[#b8ae9c]">
                Cash: ${humanPlayer.cash}
              </span>
            </div>

            <div>
              <div className="flex justify-between text-xs text-[#cfc6b4] mb-1">
                <span>Add Cash</span>
                <span className="font-mono-tabular font-semibold text-[#d4a84f]">
                  ${offerCash}
                </span>
              </div>
              <input
                type="range"
                min={0}
                max={humanPlayer.cash}
                step={10}
                value={offerCash}
                onChange={(e) => setOfferCash(Number(e.target.value))}
                className="w-full accent-[#d4a84f] cursor-pointer"
              />
            </div>

            <div className="text-xs font-medium text-[#b8ae9c]">Your Deeds</div>
            <div className="space-y-1.5 max-h-48 overflow-y-auto pr-1">
              {humanTradeable.length === 0 ? (
                <p className="text-xs text-[#8e8575]">No unimproved deeds available.</p>
              ) : (
                humanTradeable.map((idx) => {
                  const tile = BOARD_TILES[idx];
                  const prop = properties[idx];
                  const checked = offerTiles.includes(idx);
                  return (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => toggleTile(offerTiles, setOfferTiles, idx)}
                      className={`w-full flex items-center justify-between px-3 py-2 rounded-lg text-xs border transition-colors cursor-pointer ${
                        checked
                          ? 'bg-[#d4a84f]/15 border-[#d4a84f] text-[#f3efe6]'
                          : 'bg-[#0f141d] border-white/8 text-[#cfc6b4] hover:border-white/25'
                      }`}
                    >
                      <span className="flex items-center gap-2 truncate">
                        <span
                          className="w-2.5 h-2.5 rounded-xs shrink-0"
                          style={{ backgroundColor: tile.districtColor || '#475569' }}
                        />
                        <span className="truncate">{tile.name}</span>
                        {prop.mortgaged && (
                          <span className="text-[10px] text-amber-400">Mortgaged</span>
                        )}
                      </span>
                      <span className="font-mono-tabular shrink-0 ml-2">${tile.price}</span>
                    </button>
                  );
                })
              )}
            </div>
          </div>

          {/* Rival Side */}
          <div className="bg-[#141a24] border border-white/10 rounded-xl p-4 flex flex-col gap-3">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold text-[#f3efe6]">
                Request from {selectedRival.name}
              </h3>
              <span className="text-xs font-mono-tabular text-[#b8ae9c]">
                Cash: ${selectedRival.cash}
              </span>
            </div>

            <div>
              <div className="flex justify-between text-xs text-[#cfc6b4] mb-1">
                <span>Request Cash</span>
                <span className="font-mono-tabular font-semibold text-[#10b981]">
                  ${requestCash}
                </span>
              </div>
              <input
                type="range"
                min={0}
                max={selectedRival.cash}
                step={10}
                value={requestCash}
                onChange={(e) => setRequestCash(Number(e.target.value))}
                className="w-full accent-[#10b981] cursor-pointer"
              />
            </div>

            <div className="text-xs font-medium text-[#b8ae9c]">Rival Deeds</div>
            <div className="space-y-1.5 max-h-48 overflow-y-auto pr-1">
              {rivalTradeable.length === 0 ? (
                <p className="text-xs text-[#8e8575]">No unimproved deeds available.</p>
              ) : (
                rivalTradeable.map((idx) => {
                  const tile = BOARD_TILES[idx];
                  const prop = properties[idx];
                  const checked = requestTiles.includes(idx);
                  return (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => toggleTile(requestTiles, setRequestTiles, idx)}
                      className={`w-full flex items-center justify-between px-3 py-2 rounded-lg text-xs border transition-colors cursor-pointer ${
                        checked
                          ? 'bg-[#10b981]/15 border-[#10b981] text-[#f3efe6]'
                          : 'bg-[#0f141d] border-white/8 text-[#cfc6b4] hover:border-white/25'
                      }`}
                    >
                      <span className="flex items-center gap-2 truncate">
                        <span
                          className="w-2.5 h-2.5 rounded-xs shrink-0"
                          style={{ backgroundColor: tile.districtColor || '#475569' }}
                        />
                        <span className="truncate">{tile.name}</span>
                        {prop.mortgaged && (
                          <span className="text-[10px] text-amber-400">Mortgaged</span>
                        )}
                      </span>
                      <span className="font-mono-tabular shrink-0 ml-2">${tile.price}</span>
                    </button>
                  );
                })
              )}
            </div>
          </div>
        </div>

        {/* Appraisal & Submit Footer */}
        <div className="pt-4 border-t border-white/10 flex flex-col sm:flex-row items-center justify-between gap-3">
          <div className="text-xs">
            <span
              className={`font-semibold mr-2 ${
                appraisal.accepted ? 'text-emerald-400' : 'text-amber-400'
              }`}
            >
              {appraisal.accepted ? 'Favorable Terms' : 'Counterparty Hesitant'}
            </span>
            <span className="text-[#cfc6b4]">{appraisal.reason}</span>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-lg bg-[#18202c] hover:bg-[#222c3d] text-xs font-medium text-[#cfc6b4] cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={!appraisal.accepted}
              onClick={() => onExecuteTrade(currentOffer)}
              className="px-5 py-2 rounded-lg bg-[#d4a84f] hover:bg-[#e0b865] disabled:opacity-40 disabled:cursor-not-allowed text-[#0d1117] text-xs font-semibold cursor-pointer"
            >
              Execute Trade
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
