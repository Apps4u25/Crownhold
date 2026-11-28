import React from 'react';
import { Trophy } from 'lucide-react';
import { calculateNetWorth } from '../game/economyEngine';
import { MarketPhaseId, NetWorthSnapshot, Player, PropertyState } from '../game/types';

interface GameOverModalProps {
  winner: Player;
  players: Player[];
  properties: Record<number, PropertyState>;
  marketPhaseId: MarketPhaseId;
  netWorthHistory: NetWorthSnapshot[];
  reason: string;
  onPlayAgain: () => void;
  onExitToTitle: () => void;
}

export const GameOverModal: React.FC<GameOverModalProps> = ({
  winner,
  players,
  properties,
  marketPhaseId,
  netWorthHistory,
  reason,
  onPlayAgain,
  onExitToTitle,
}) => {
  const ranked = [...players].sort(
    (a, b) =>
      calculateNetWorth(b, properties, marketPhaseId) -
      calculateNetWorth(a, properties, marketPhaseId)
  );

  // Build SVG Net Worth Trajectory chart points
  const chartW = 420;
  const chartH = 110;
  const padX = 8;
  const padY = 10;
  const allValues = netWorthHistory.flatMap((snap) => Object.values(snap.values));
  const maxVal = Math.max(2000, ...allValues);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4">
      <div className="w-full max-w-lg bg-[#0f141d] border border-[#d4a84f]/50 rounded-xl p-6 shadow-2xl">
        <div className="flex items-center gap-2.5 text-xs font-semibold text-[#d4a84f] mb-2">
          <Trophy className="w-4 h-4" />
          <span>Board Monopolized</span>
        </div>

        <h2 className="font-display text-3xl font-bold text-[#f3efe6] mb-1">
          {winner.name} Wins
        </h2>
        <p className="text-xs text-[#cfc6b4] mb-5">{reason}</p>

        {/* Net Worth History Chart */}
        {netWorthHistory.length >= 2 && (
          <div className="bg-[#141a24] border border-white/10 rounded-xl p-3.5 mb-4">
            <div className="flex items-center justify-between text-[11px] text-[#b8ae9c] mb-2">
              <span className="font-semibold text-[#f3efe6]">Net Worth Trajectory</span>
              <span className="font-mono-tabular">Peak ${maxVal.toLocaleString()}</span>
            </div>
            <svg
              viewBox={`0 0 ${chartW} ${chartH}`}
              className="w-full h-24 overflow-visible"
              role="img"
              aria-label="Net worth trajectory across turns"
            >
              <line
                x1={padX}
                y1={chartH - padY}
                x2={chartW - padX}
                y2={chartH - padY}
                stroke="rgba(255,255,255,0.08)"
                strokeWidth="1"
              />
              <line
                x1={padX}
                y1={padY}
                x2={chartW - padX}
                y2={padY}
                stroke="rgba(255,255,255,0.06)"
                strokeDasharray="3 3"
                strokeWidth="1"
              />
              {players.map((p) => {
                const pts = netWorthHistory
                  .map((snap, idx) => {
                    const x =
                      padX +
                      (idx / Math.max(1, netWorthHistory.length - 1)) *
                        (chartW - padX * 2);
                    const val = snap.values[p.id] ?? 0;
                    const y =
                      chartH -
                      padY -
                      (Math.max(0, val) / maxVal) * (chartH - padY * 2);
                    return `${x.toFixed(1)},${y.toFixed(1)}`;
                  })
                  .join(' ');
                return (
                  <polyline
                    key={p.id}
                    fill="none"
                    stroke={p.color}
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    points={pts}
                  />
                );
              })}
            </svg>
          </div>
        )}

        <div className="space-y-2 mb-6">
          {ranked.map((p, idx) => {
            const nw = calculateNetWorth(p, properties, marketPhaseId);
            const deeds = Object.values(properties).filter(
              (pr) => pr.ownerId === p.id
            ).length;
            return (
              <div
                key={p.id}
                className="flex items-center justify-between px-3.5 py-2.5 rounded-lg bg-[#141a24] border border-white/10 text-xs"
              >
                <div className="flex items-center gap-2.5">
                  <span className="font-mono-tabular text-[#8e8575]">
                    0{idx + 1}
                  </span>
                  <span
                    className="w-2.5 h-2.5 rounded-xs"
                    style={{ backgroundColor: p.color }}
                  />
                  <span className="font-semibold text-[#f3efe6]">{p.name}</span>
                </div>
                <div className="font-mono-tabular text-[#cfc6b4]">
                  {p.bankrupt ? 'Bankrupt' : `$${nw.toLocaleString()} · ${deeds} deeds`}
                </div>
              </div>
            );
          })}
        </div>

        <div className="grid grid-cols-2 gap-2.5">
          <button
            type="button"
            onClick={onPlayAgain}
            className="py-2.5 px-4 rounded-lg bg-[#d4a84f] hover:bg-[#e0b865] text-[#0d1117] font-semibold text-sm cursor-pointer"
          >
            Play Again
          </button>
          <button
            type="button"
            onClick={onExitToTitle}
            className="py-2.5 px-4 rounded-lg bg-[#18202c] hover:bg-[#222c3d] border border-white/12 text-[#f3efe6] font-medium text-sm cursor-pointer"
          >
            Title Screen
          </button>
        </div>
      </div>
    </div>
  );
};
