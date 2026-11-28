import React from 'react';
import { Mic, Music2, Sliders, Volume2, VolumeX } from 'lucide-react';
import { AudioCategory, AudioVolumes } from '../audio/soundEngine';

interface PauseModalProps {
  volumes: AudioVolumes;
  muted: boolean;
  onChangeVolume: (category: AudioCategory, value: number) => void;
  onTestCategory: (category: AudioCategory) => void;
  onToggleMute: () => void;
  onResume: () => void;
  onRestart: () => void;
  onExitToTitle: () => void;
}

const CHANNEL_ROWS: Array<{
  id: AudioCategory;
  label: string;
  hint: string;
  Icon: React.FC<{ className?: string }>;
}> = [
  {
    id: 'ambient',
    label: 'Ambient',
    hint: 'Salon room tone',
    Icon: Music2,
  },
  {
    id: 'ui',
    label: 'UI',
    hint: 'Dice, hops, & ledger cues',
    Icon: Sliders,
  },
  {
    id: 'voice',
    label: 'Voice',
    hint: 'Exchange announcer',
    Icon: Mic,
  },
];

export const PauseModal: React.FC<PauseModalProps> = ({
  volumes,
  muted,
  onChangeVolume,
  onTestCategory,
  onToggleMute,
  onResume,
  onRestart,
  onExitToTitle,
}) => {
  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/75 p-4">
      <div className="w-full max-w-md bg-[#0f141d] border border-[#d4a84f]/35 rounded-xl p-6 shadow-2xl">
        <div className="flex items-start justify-between gap-3 mb-5">
          <div>
            <h2 className="font-display text-2xl font-bold text-[#f3efe6] mb-1">
              Match Paused
            </h2>
            <p className="text-xs text-[#b8ae9c]">
              Press Esc or Resume to return to the board.
            </p>
          </div>
          <button
            type="button"
            onClick={onToggleMute}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-medium transition-colors cursor-pointer ${
              muted
                ? 'bg-rose-950/50 border-rose-500/40 text-rose-200'
                : 'bg-[#18202c] border-white/12 text-[#f3efe6] hover:border-[#d4a84f]/50'
            }`}
          >
            {muted ? (
              <>
                <VolumeX className="w-3.5 h-3.5" />
                <span>Muted</span>
              </>
            ) : (
              <>
                <Volume2 className="w-3.5 h-3.5 text-[#d4a84f]" />
                <span>Audio On</span>
              </>
            )}
          </button>
        </div>

        {/* Audio Volume Sliders */}
        <div className="bg-[#141a24] border border-white/10 rounded-xl p-4 mb-6 space-y-3.5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-[#d4a84f]">
              Audio Channels
            </span>
            {muted && (
              <span className="text-[11px] text-[#8e8575]">
                Unmute to hear changes
              </span>
            )}
          </div>

          {CHANNEL_ROWS.map(({ id, label, hint, Icon }) => {
            const pct = Math.round(volumes[id] * 100);
            return (
              <div key={id} className="space-y-1.5">
                <div className="flex items-center justify-between text-xs">
                  <div className="flex items-center gap-2 min-w-0">
                    <Icon className="w-3.5 h-3.5 text-[#d4a84f] shrink-0" />
                    <span className="font-semibold text-[#f3efe6]">{label}</span>
                    <span className="text-[11px] text-[#8e8575] truncate">
                      · {hint}
                    </span>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <span className="font-mono-tabular text-[#cfc6b4] w-9 text-right">
                      {pct}%
                    </span>
                    <button
                      type="button"
                      disabled={muted || pct === 0}
                      onClick={() => onTestCategory(id)}
                      className="px-2 py-0.5 rounded bg-[#1d2534] hover:bg-[#283347] disabled:opacity-35 text-[11px] text-[#cfc6b4] transition-colors cursor-pointer"
                    >
                      Test
                    </button>
                  </div>
                </div>
                <input
                  type="range"
                  min={0}
                  max={100}
                  step={1}
                  aria-label={`${label} volume`}
                  value={pct}
                  onChange={(e) => onChangeVolume(id, Number(e.target.value) / 100)}
                  className="w-full accent-[#d4a84f] cursor-pointer"
                />
              </div>
            );
          })}
        </div>

        <div className="space-y-2.5">
          <button
            type="button"
            onClick={onResume}
            className="w-full py-2.5 px-4 rounded-lg bg-[#d4a84f] hover:bg-[#e0b865] text-[#0d1117] font-semibold text-sm transition-colors cursor-pointer"
          >
            Resume Match
          </button>
          <button
            type="button"
            onClick={onRestart}
            className="w-full py-2.5 px-4 rounded-lg bg-[#18202c] hover:bg-[#222c3d] border border-white/12 text-[#f3efe6] font-medium text-sm transition-colors cursor-pointer"
          >
            Restart Table
          </button>
          <button
            type="button"
            onClick={onExitToTitle}
            className="w-full py-2.5 px-4 rounded-lg bg-transparent hover:bg-white/5 border border-white/10 text-[#cfc6b4] font-medium text-sm transition-colors cursor-pointer"
          >
            Return to Title
          </button>
        </div>
      </div>
    </div>
  );
};
