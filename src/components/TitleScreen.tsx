import React, { useEffect } from 'react';
import { RotateCcw, Volume2, VolumeX } from 'lucide-react';
import { PLAYER_PRESETS } from '../game/boardData';
import { MatchSettings, SeatType } from '../game/types';

interface TitleScreenProps {
  settings: MatchSettings;
  hasSavedMatch: boolean;
  savedMatchTurn: number | null;
  onChangeSettings: (next: MatchSettings) => void;
  onStart: () => void;
  onResumeSaved: () => void;
  muted: boolean;
  onToggleMute: () => void;
}

export const TitleScreen: React.FC<TitleScreenProps> = ({
  settings,
  hasSavedMatch,
  savedMatchTurn,
  onChangeSettings,
  onStart,
  onResumeSaved,
  muted,
  onToggleMute,
}) => {
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        onStart();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onStart]);

  const toggleSeatType = (seatIdx: number) => {
    const nextSeats = [...settings.seatTypes];
    nextSeats[seatIdx] = nextSeats[seatIdx] === 'human' ? 'ai' : 'human';
    // Ensure at least one human seat remains active
    const activeHumans = nextSeats
      .slice(0, settings.playerCount)
      .filter((s) => s === 'human').length;
    if (activeHumans === 0) return;
    onChangeSettings({ ...settings, seatTypes: nextSeats as SeatType[] });
  };

  return (
    <div className="fixed inset-0 z-20 pointer-events-none flex flex-col justify-between p-6 md:p-10">
      {/* Top quiet utility bar */}
      <div className="flex items-center justify-between">
        <div className="text-xs tracking-wide text-[#cfc6b4] pointer-events-auto">
          Architectural Property &amp; Economy Strategy
        </div>
        <button
          type="button"
          onClick={onToggleMute}
          aria-label={muted ? 'Unmute audio' : 'Mute audio'}
          className="pointer-events-auto inline-flex items-center gap-2 px-3 py-2 rounded-lg bg-[#0d1117]/88 border border-[#d4a84f]/25 text-xs font-medium text-[#f3efe6] hover:border-[#d4a84f]/60 transition-colors cursor-pointer"
        >
          {muted ? (
            <VolumeX className="w-4 h-4 text-[#d4a84f]" />
          ) : (
            <Volume2 className="w-4 h-4 text-[#d4a84f]" />
          )}
          <span>{muted ? 'Muted' : 'Sound On'}</span>
        </button>
      </div>

      {/* Left-aligned editorial title lockup leaving center/right 3D board unobstructed */}
      <div className="max-w-md pointer-events-auto bg-[#0d1117]/92 border border-[#d4a84f]/25 rounded-xl p-6 shadow-2xl max-h-[80vh] overflow-y-auto">
        {/* Bespoke inline SVG crest + lockup */}
        <div className="flex items-center gap-4 mb-4">
          <svg
            width="46"
            height="46"
            viewBox="0 0 48 48"
            fill="none"
            xmlns="http://www.w3.org/2000/svg"
            aria-hidden="true"
            className="shrink-0"
          >
            <rect
              x="2"
              y="2"
              width="44"
              height="44"
              rx="8"
              stroke="#D4A84F"
              strokeWidth="1.5"
              fill="#141B24"
            />
            <path d="M12 33H36V36H12V33Z" fill="#D4A84F" />
            <path
              d="M14 30L12 17L19 22L24 12L29 22L36 17L34 30H14Z"
              stroke="#F3EFE6"
              strokeWidth="1.75"
              strokeLinejoin="round"
            />
            <circle cx="24" cy="10" r="2" fill="#D4A84F" />
          </svg>
          <div>
            <h1 className="font-display text-4xl font-bold tracking-tight text-[#f3efe6] leading-none">
              Crownhold
            </h1>
            <p className="text-xs text-[#b8ae9c] mt-1.5">
              Monopolize Districts · Master Market Cycles
            </p>
          </div>
        </div>

        <p className="text-xs text-[#d6cfc2] leading-relaxed mb-4">
          Acquire neighboring districts, build landmark towers, outbid rivals at auction, and negotiate trades across shifting economic cycles.
        </p>

        {/* Table Size */}
        <div className="mb-3.5">
          <div className="text-[11px] font-medium text-[#b8ae9c] mb-1.5">
            Table Size
          </div>
          <div className="grid grid-cols-3 gap-1 p-1 rounded-lg bg-[#161c26] border border-white/10">
            {[2, 3, 4].map((count) => (
              <button
                key={count}
                type="button"
                onClick={() =>
                  onChangeSettings({ ...settings, playerCount: count })
                }
                className={`py-1.5 px-2.5 rounded-md text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                  settings.playerCount === count
                    ? 'bg-[#d4a84f] text-[#0d1117]'
                    : 'text-[#cfc6b4] hover:text-white'
                }`}
              >
                {count} Tycoons
              </button>
            ))}
          </div>
        </div>

        {/* Pass-and-Play / AI Seat Controls */}
        <div className="mb-3.5">
          <div className="text-[11px] font-medium text-[#b8ae9c] mb-1.5">
            Seats (Click to toggle Human / AI)
          </div>
          <div className="grid grid-cols-2 gap-1.5">
            {Array.from({ length: settings.playerCount }).map((_, idx) => {
              const preset = PLAYER_PRESETS[idx];
              const isHuman = settings.seatTypes[idx] === 'human';
              const label =
                idx === 0 && isHuman
                  ? 'You'
                  : isHuman
                  ? `Player ${idx + 1}`
                  : preset.name;
              return (
                <button
                  key={idx}
                  type="button"
                  onClick={() => toggleSeatType(idx)}
                  className="flex items-center justify-between px-2.5 py-1.5 rounded-lg bg-[#141a24] hover:bg-[#1a2230] border border-white/10 text-xs transition-colors cursor-pointer"
                >
                  <span className="flex items-center gap-2 min-w-0">
                    <span
                      className="w-2 h-2 rounded-xs shrink-0"
                      style={{ backgroundColor: preset.color }}
                    />
                    <span className="text-[#f3efe6] font-medium truncate">
                      {label}
                    </span>
                  </span>
                  <span
                    className={`font-mono-tabular text-[11px] ml-2 shrink-0 ${
                      isHuman ? 'text-[#d4a84f]' : 'text-[#8e8575]'
                    }`}
                  >
                    {isHuman ? 'Human' : 'AI'}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Match Rules */}
        <div className="grid grid-cols-2 gap-2.5 mb-5">
          <div>
            <div className="text-[11px] font-medium text-[#b8ae9c] mb-1.5">
              Starting Capital
            </div>
            <div className="grid grid-cols-3 gap-1 p-1 rounded-lg bg-[#161c26] border border-white/10">
              {[1200, 1450, 1800].map((amt) => (
                <button
                  key={amt}
                  type="button"
                  onClick={() =>
                    onChangeSettings({ ...settings, startingCash: amt })
                  }
                  className={`py-1 rounded text-[11px] font-mono-tabular font-semibold transition-colors cursor-pointer ${
                    settings.startingCash === amt
                      ? 'bg-[#d4a84f] text-[#0d1117]'
                      : 'text-[#cfc6b4] hover:text-white'
                  }`}
                >
                  ${amt}
                </button>
              ))}
            </div>
          </div>

          <div>
            <div className="text-[11px] font-medium text-[#b8ae9c] mb-1.5">
              Victory Goal
            </div>
            <div className="grid grid-cols-3 gap-1 p-1 rounded-lg bg-[#161c26] border border-white/10">
              {[
                { label: '2 Mon.', val: 2 },
                { label: '3 Mon.', val: 3 },
                { label: 'Sole', val: null },
              ].map((opt) => (
                <button
                  key={opt.label}
                  type="button"
                  onClick={() =>
                    onChangeSettings({ ...settings, monopoliesToWin: opt.val })
                  }
                  className={`py-1 rounded text-[11px] font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                    settings.monopoliesToWin === opt.val
                      ? 'bg-[#d4a84f] text-[#0d1117]'
                      : 'text-[#cfc6b4] hover:text-white'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="space-y-2">
          <button
            type="button"
            onClick={onStart}
            className="w-full py-2.5 px-6 rounded-lg bg-[#d4a84f] hover:bg-[#e0b865] text-[#0d1117] font-semibold text-sm tracking-wide transition-colors cursor-pointer"
          >
            Start Match
          </button>

          {hasSavedMatch && (
            <button
              type="button"
              onClick={onResumeSaved}
              className="w-full inline-flex items-center justify-center gap-2 py-2 px-4 rounded-lg bg-[#18202c] hover:bg-[#222c3d] border border-[#d4a84f]/35 text-[#f3efe6] font-medium text-xs transition-colors cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5 text-[#d4a84f]" />
              <span>
                Resume Saved Match{savedMatchTurn ? ` (Turn ${savedMatchTurn})` : ''}
              </span>
            </button>
          )}
        </div>
      </div>

      {/* Single flat control-hint line */}
      <div className="flex items-center justify-center">
        <div className="px-4 py-2 rounded-lg bg-[#0d1117]/88 border border-white/10 text-xs text-[#cfc6b4] tracking-wide">
          Drag Orbit · Scroll Zoom · Click Tiles Inspect · Space Roll · Enter Start
        </div>
      </div>
    </div>
  );
};
