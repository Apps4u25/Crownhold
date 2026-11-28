import React, { useEffect } from 'react';
import { ArrowLeftRight, Handshake, X } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { BOARD_TILES } from '../game/boardData';

export interface ExecutedTradeSummary {
  id: number;
  fromPlayerName: string;
  fromPlayerColor: string;
  toPlayerName: string;
  toPlayerColor: string;
  offerCash: number;
  requestCash: number;
  offerTileIndices: number[];
  requestTileIndices: number[];
}

interface TradeToastProps {
  trade: ExecutedTradeSummary | null;
  onDismiss: () => void;
}

export const TradeToast: React.FC<TradeToastProps> = ({ trade, onDismiss }) => {
  useEffect(() => {
    if (!trade) return;
    const timer = window.setTimeout(() => {
      onDismiss();
    }, 7000);
    return () => window.clearTimeout(timer);
  }, [trade, onDismiss]);

  return (
    <div className="fixed top-20 left-1/2 -translate-x-1/2 z-30 pointer-events-none w-full max-w-xl px-4">
      <AnimatePresence>
        {trade && (
          <motion.div
            key={trade.id}
            initial={{ opacity: 0, y: -14 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
            role="status"
            aria-live="polite"
            className="pointer-events-auto bg-[#0f141d]/96 border border-[#d4a84f]/55 rounded-xl p-4 shadow-2xl"
          >
            <div className="flex items-center justify-between gap-3 mb-3">
              <div className="flex items-center gap-2 text-xs font-semibold text-[#d4a84f]">
                <Handshake className="w-4 h-4 shrink-0" />
                <span>Trade Executed</span>
              </div>
              <button
                type="button"
                onClick={onDismiss}
                aria-label="Dismiss trade notification"
                className="p-1 rounded-md text-[#b8ae9c] hover:text-white hover:bg-white/8 transition-colors cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-[1fr_auto_1fr] items-stretch gap-3">
              {/* From Player Gave */}
              <div className="bg-[#141a24] border border-white/10 rounded-lg px-3 py-2.5">
                <div className="flex items-center gap-2 text-xs font-semibold text-[#f3efe6] mb-1.5">
                  <span
                    className="w-2 h-2 rounded-xs shrink-0"
                    style={{ backgroundColor: trade.fromPlayerColor }}
                  />
                  <span className="truncate">{trade.fromPlayerName} gave</span>
                </div>

                <div className="space-y-1 text-xs">
                  {trade.offerCash > 0 && (
                    <div className="font-mono-tabular font-semibold text-[#d4a84f]">
                      ${trade.offerCash.toLocaleString()} Cash
                    </div>
                  )}
                  {trade.offerTileIndices.map((idx) => {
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
                  {trade.offerCash === 0 && trade.offerTileIndices.length === 0 && (
                    <div className="text-[#8e8575]">No assets</div>
                  )}
                </div>
              </div>

              <div className="hidden sm:flex items-center justify-center text-[#d4a84f]">
                <ArrowLeftRight className="w-4 h-4" />
              </div>

              {/* To Player Gave */}
              <div className="bg-[#141a24] border border-white/10 rounded-lg px-3 py-2.5">
                <div className="flex items-center gap-2 text-xs font-semibold text-[#f3efe6] mb-1.5">
                  <span
                    className="w-2 h-2 rounded-xs shrink-0"
                    style={{ backgroundColor: trade.toPlayerColor }}
                  />
                  <span className="truncate">{trade.toPlayerName} gave</span>
                </div>

                <div className="space-y-1 text-xs">
                  {trade.requestCash > 0 && (
                    <div className="font-mono-tabular font-semibold text-[#10b981]">
                      ${trade.requestCash.toLocaleString()} Cash
                    </div>
                  )}
                  {trade.requestTileIndices.map((idx) => {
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
                  {trade.requestCash === 0 && trade.requestTileIndices.length === 0 && (
                    <div className="text-[#8e8575]">No assets</div>
                  )}
                </div>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};
