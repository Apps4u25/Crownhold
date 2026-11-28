import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, ChevronUp, X } from 'lucide-react';
import { motion } from 'motion/react';
import { BOARD_TILES, DISTRICT_META, MARKET_PHASES } from '../game/boardData';
import {
  calculateNetWorth,
  calculateRent,
  hasDistrictMonopoly,
} from '../game/economyEngine';
import {
  DistrictId,
  GameLogEntry,
  MarketPhaseId,
  Player,
  PropertyState,
} from '../game/types';

interface NewsItem {
  id: string;
  category: 'Economy' | 'Building' | 'Ledger';
  text: string;
  accentColor?: string;
}

interface MarketNewsTickerProps {
  players: Player[];
  properties: Record<number, PropertyState>;
  marketPhaseId: MarketPhaseId;
  clearingPool: number;
  recentLogs: GameLogEntry[];
}

export const MarketNewsTicker: React.FC<MarketNewsTickerProps> = ({
  players,
  properties,
  marketPhaseId,
  clearingPool,
  recentLogs,
}) => {
  const [activeIndex, setActiveIndex] = useState(0);
  const [pausedHover, setPausedHover] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const containerRef = useRef<HTMLDivElement | null>(null);

  const newsItems = useMemo<NewsItem[]>(() => {
    const items: NewsItem[] = [];
    const phase = MARKET_PHASES[marketPhaseId];

    // 1. Economic State
    items.push({
      id: `econ-phase-${marketPhaseId}`,
      category: 'Economy',
      text: `${phase.name}: ${phase.description} (Rent ×${phase.rentMultiplier.toFixed(
        2
      )} · Build ×${phase.buildCostMultiplier.toFixed(2)} · Cash Yield ${Math.round(
        phase.cashYieldRate * 100
      )}%)`,
      accentColor: phase.accentHex,
    });

    const allProps = Object.values(properties);
    const unownedCount = allProps.filter((p) => p.ownerId === null).length;
    items.push({
      id: 'econ-pool',
      category: 'Economy',
      text: `Grand Exchange Clearing Pool holds $${clearingPool.toLocaleString()} · ${unownedCount} of ${
        allProps.length
      } deeds remain open for acquisition.`,
      accentColor: '#d4a84f',
    });

    // Leader bulletin
    const solvent = players.filter((p) => !p.bankrupt);
    if (solvent.length > 0) {
      const sorted = [...solvent].sort(
        (a, b) =>
          calculateNetWorth(b, properties, marketPhaseId) -
          calculateNetWorth(a, properties, marketPhaseId)
      );
      const leader = sorted[0];
      const nw = calculateNetWorth(leader, properties, marketPhaseId);
      const deeds = allProps.filter((p) => p.ownerId === leader.id).length;
      items.push({
        id: `econ-leader-${leader.id}`,
        category: 'Economy',
        text: `${leader.name} leads the exchange with $${nw.toLocaleString()} net worth across ${deeds} deed${
          deeds === 1 ? '' : 's'
        }.`,
        accentColor: leader.color,
      });
    }

    // 2. Building Trends
    let estatesCount = 0;
    let towersCount = 0;
    let mortgagedCount = 0;
    let topTileIndex: number | null = null;
    let topRent = 0;

    for (const prop of allProps) {
      if (prop.mortgaged) mortgagedCount++;
      if (prop.level === 4) towersCount++;
      else if (prop.level > 0) estatesCount += prop.level;

      if (prop.ownerId && !prop.mortgaged) {
        const rent = calculateRent(prop.tileIndex, properties, marketPhaseId);
        if (rent > topRent) {
          topRent = rent;
          topTileIndex = prop.tileIndex;
        }
      }
    }

    const districtKeys = Object.keys(DISTRICT_META) as DistrictId[];
    let monopolyCount = 0;
    for (const d of districtKeys) {
      if (solvent.some((p) => hasDistrictMonopoly(p.id, d, properties))) {
        monopolyCount++;
      }
    }

    if (estatesCount > 0 || towersCount > 0) {
      items.push({
        id: 'build-skyline',
        category: 'Building',
        text: `Skyline Index: ${estatesCount} Estate${
          estatesCount === 1 ? '' : 's'
        } and ${towersCount} Grand Tower${
          towersCount === 1 ? '' : 's'
        } active across ${monopolyCount} monopolized district${
          monopolyCount === 1 ? '' : 's'
        }.`,
        accentColor: '#10b981',
      });
    } else if (monopolyCount > 0) {
      items.push({
        id: 'build-monopoly-ready',
        category: 'Building',
        text: `${monopolyCount} district monopoly established — construction permits are open for Estate development.`,
        accentColor: '#10b981',
      });
    } else {
      items.push({
        id: 'build-watch',
        category: 'Building',
        text: `Development Watch: No district monopolies formed yet. Trade or acquire matching deeds to unlock construction.`,
        accentColor: '#94a3b8',
      });
    }

    if (topTileIndex !== null) {
      const topTile = BOARD_TILES[topTileIndex];
      const owner = players.find((p) => p.id === properties[topTileIndex].ownerId);
      if (topTile && owner) {
        items.push({
          id: `build-top-rent-${topTileIndex}`,
          category: 'Building',
          text: `Prime Yield: ${topTile.name} (${owner.name}) commands the board's highest rent at $${topRent}.`,
          accentColor: owner.color,
        });
      }
    }

    if (mortgagedCount > 0) {
      items.push({
        id: 'build-mortgaged',
        category: 'Building',
        text: `Credit Desk: ${mortgagedCount} property deed${
          mortgagedCount === 1 ? ' is' : 's are'
        } currently mortgaged and yielding $0 rent.`,
        accentColor: '#f59e0b',
      });
    }

    // 3. Historical Transaction Highlights
    const historicalLogs = recentLogs.slice(0, 6);
    for (const entry of historicalLogs) {
      items.push({
        id: `log-${entry.id}`,
        category: 'Ledger',
        text: `Turn ${entry.turn} · ${entry.text}`,
        accentColor: entry.playerColor || '#e5dfd3',
      });
    }

    return items;
  }, [clearingPool, marketPhaseId, players, properties, recentLogs]);

  const safeIndex = newsItems.length > 0 ? activeIndex % newsItems.length : 0;
  const current = newsItems[safeIndex];

  useEffect(() => {
    if (pausedHover || expanded || newsItems.length <= 1) return;
    const id = window.setInterval(() => {
      setActiveIndex((prev) => (prev + 1) % newsItems.length);
    }, 4800);
    return () => window.clearInterval(id);
  }, [expanded, newsItems.length, pausedHover]);

  // Close expanded feed when clicking outside
  useEffect(() => {
    if (!expanded) return;
    const handlePointerDown = (e: PointerEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setExpanded(false);
      }
    };
    window.addEventListener('pointerdown', handlePointerDown);
    return () => window.removeEventListener('pointerdown', handlePointerDown);
  }, [expanded]);

  if (!current) return null;

  const stepPrev = (e: React.MouseEvent) => {
    e.stopPropagation();
    setActiveIndex((prev) => (prev - 1 + newsItems.length) % newsItems.length);
  };

  const stepNext = (e: React.MouseEvent) => {
    e.stopPropagation();
    setActiveIndex((prev) => (prev + 1) % newsItems.length);
  };

  return (
    <div
      ref={containerRef}
      onMouseEnter={() => setPausedHover(true)}
      onMouseLeave={() => setPausedHover(false)}
      className="relative pointer-events-auto mt-2 w-full max-w-3xl"
    >
      {/* Expanded Full-Text Market News Drawer */}
      {expanded && (
        <div className="mb-2 bg-[#0f141d]/96 border border-[#d4a84f]/40 rounded-xl p-4 shadow-2xl">
          <div className="flex items-center justify-between gap-3 pb-2.5 mb-2.5 border-b border-white/10">
            <div className="text-xs font-semibold text-[#d4a84f]">
              Market News &amp; Exchange Wire
            </div>
            <button
              type="button"
              onClick={() => setExpanded(false)}
              aria-label="Close market news drawer"
              className="p-1 rounded-md text-[#b8ae9c] hover:text-white hover:bg-white/8 transition-colors cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="space-y-1.5 max-h-56 overflow-y-auto pr-1">
            {newsItems.map((item, idx) => {
              const isSelected = idx === safeIndex;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveIndex(idx)}
                  className={`w-full text-left px-3 py-2 rounded-lg border text-xs transition-colors cursor-pointer flex items-start gap-2.5 ${
                    isSelected
                      ? 'bg-[#1a2230] border-[#d4a84f]/55 text-[#f3efe6]'
                      : 'bg-[#131922] border-white/8 text-[#cfc6b4] hover:border-white/20'
                  }`}
                >
                  <span
                    className="w-2 h-2 rounded-xs mt-1.5 shrink-0"
                    style={{ backgroundColor: item.accentColor || '#d4a84f' }}
                  />
                  <div className="min-w-0 flex-1">
                    <span className="text-[11px] font-semibold text-[#b8ae9c] mr-2">
                      {item.category}
                    </span>
                    <span className="leading-relaxed text-[#f3efe6]">
                      {item.text}
                    </span>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Compact Bottom Ticker Bar */}
      <div className="w-full bg-[#0d1117]/95 border border-white/12 hover:border-[#d4a84f]/45 rounded-lg px-3 py-1.5 flex items-center gap-2.5 shadow-xl transition-colors">
        <button
          type="button"
          onClick={() => setExpanded((v) => !v)}
          aria-expanded={expanded}
          className="flex-1 min-w-0 flex items-center gap-2.5 text-left cursor-pointer"
        >
          <div className="flex items-center gap-1.5 shrink-0 pr-2.5 border-r border-white/10">
            <span className="text-[11px] font-semibold tracking-wide text-[#d4a84f] whitespace-nowrap">
              Market News
            </span>
            <span className="text-[11px] text-[#8e8575] whitespace-nowrap hidden sm:inline">
              · {current.category}
            </span>
          </div>

          <div className="flex-1 min-w-0 overflow-hidden">
            <motion.div
              key={current.id}
              initial={{ opacity: 0.35, y: 4 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
              className="w-full truncate text-xs text-[#f3efe6]"
              style={{
                color: current.category === 'Ledger' ? current.accentColor : '#f3efe6',
              }}
            >
              {current.text}
            </motion.div>
          </div>

          <ChevronUp
            className={`w-3.5 h-3.5 text-[#8e8575] shrink-0 transition-transform ${
              expanded ? 'rotate-180 text-[#d4a84f]' : ''
            }`}
          />
        </button>

        <div className="flex items-center gap-1 shrink-0 pl-2 border-l border-white/10">
          <span className="text-[11px] font-mono-tabular text-[#8e8575] mr-1 whitespace-nowrap">
            {String(safeIndex + 1).padStart(2, '0')}/{String(newsItems.length).padStart(2, '0')}
          </span>
          <button
            type="button"
            onClick={stepPrev}
            aria-label="Previous market news item"
            className="p-1 rounded text-[#b8ae9c] hover:text-white hover:bg-white/8 transition-colors cursor-pointer"
          >
            <ChevronLeft className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={stepNext}
            aria-label="Next market news item"
            className="p-1 rounded text-[#b8ae9c] hover:text-white hover:bg-white/8 transition-colors cursor-pointer"
          >
            <ChevronRight className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
    </div>
  );
};
