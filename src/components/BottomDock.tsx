import { memo } from 'react';
import type { ToolMode } from '../game/puzzle';
import { useLanguage } from '../game/LanguageContext';

interface BottomDockProps {
  toolMode: ToolMode;
  hintsLeft: number;
  disabled: boolean;
  onSelectToolMode: (mode: ToolMode) => void;
  onHint: () => void;
  onReset: () => void;
}

export const BottomDock = memo(function BottomDock({
  toolMode,
  hintsLeft,
  disabled,
  onSelectToolMode,
  onHint,
  onReset,
}: BottomDockProps) {
  const { t } = useLanguage();
  const hintDisabled = disabled || hintsLeft <= 0;
  const isFill = toolMode === 'fill';
  const isFlag = toolMode === 'flag';

  return (
    <div
      className="flex items-start justify-center gap-4 sm:gap-6 pt-1.5 pb-0.5"
      role="toolbar"
      aria-label={t.toolbarAria}
    >
      {/* Break (Dark Chocolate Mode) */}
      <div className="flex flex-col items-center gap-1">
        <button
          type="button"
          disabled={disabled}
          aria-pressed={isFill}
          data-testid="tool-fill"
          onClick={(e) => {
            e.currentTarget.blur();
            onSelectToolMode('fill');
          }}
          aria-label={t.toolBreakAria}
          title={t.toolBreakTitle}
          className={`relative h-[46px] w-[46px] sm:h-[52px] sm:w-[52px] rounded-full flex items-center justify-center transition-all focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#583B2E] ${
            isFill
              ? 'bg-[#FFFDF9] ring-[2.5px] ring-[#583B2E] shadow-[0_6px_16px_rgba(88,59,46,0.2)] scale-[1.03]'
              : 'bg-white/90 border border-[#F2E8DD] shadow-[0_5px_12px_rgba(122,85,66,0.1)] hover:bg-[#FFFBF7]'
          } ${disabled ? 'opacity-50 cursor-not-allowed' : 'cursor-pointer active:scale-95'}`}
        >
          <img
            src="/assets/blocks/black.png"
            alt={t.toolBreak}
            decoding="sync"
            className="h-[26px] w-[26px] sm:h-7 sm:w-7 object-contain select-none pointer-events-none drop-shadow-[0_2px_4px_rgba(0,0,0,0.15)]"
          />
        </button>
        <span
          className={`text-[10.5px] sm:text-[11px] font-semibold leading-none whitespace-nowrap ${
            isFill ? 'text-[#583B2E]' : 'text-[#9A7866]'
          }`}
        >
          {t.toolBreak}
        </span>
      </div>

      {/* Mark (Safe / White Chocolate Mode) */}
      <div className="flex flex-col items-center gap-1">
        <button
          type="button"
          disabled={disabled}
          aria-pressed={isFlag}
          data-testid="tool-flag"
          onClick={(e) => {
            e.currentTarget.blur();
            onSelectToolMode('flag');
          }}
          aria-label={t.toolFlagAria}
          title={t.toolFlagTitle}
          className={`relative h-[46px] w-[46px] sm:h-[52px] sm:w-[52px] rounded-full flex items-center justify-center transition-all focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#C5965F] ${
            isFlag
              ? 'bg-[#FFFDF7] ring-[2.5px] ring-[#B8844C] shadow-[0_6px_16px_rgba(184,132,76,0.24)] scale-[1.03]'
              : 'bg-white/90 border border-[#F2E8DD] shadow-[0_5px_12px_rgba(122,85,66,0.1)] hover:bg-[#FFFBF7]'
          } ${disabled ? 'opacity-50 cursor-not-allowed' : 'cursor-pointer active:scale-95'}`}
        >
          <img
            src="/assets/blocks/white.png"
            alt={t.toolFlag}
            decoding="sync"
            className="h-[26px] w-[26px] sm:h-7 sm:w-7 object-contain select-none pointer-events-none drop-shadow-[0_2px_4px_rgba(0,0,0,0.12)]"
          />
        </button>
        <span
          className={`text-[10.5px] sm:text-[11px] font-semibold leading-none whitespace-nowrap ${
            isFlag ? 'text-[#583B2E]' : 'text-[#9A7866]'
          }`}
        >
          {t.toolFlag}
        </span>
      </div>

      {/* Hint */}
      <div className="flex flex-col items-center gap-1">
        <button
          type="button"
          disabled={hintDisabled}
          data-testid="hint-button"
          onClick={(e) => {
            e.currentTarget.blur();
            onHint();
          }}
          aria-label={t.toolHintAria(hintsLeft)}
          title={t.toolHintTitle(hintsLeft)}
          className={`relative h-[46px] w-[46px] sm:h-[52px] sm:w-[52px] rounded-[13px] bg-[#583B2E] ring-[2.5px] ring-[#583B2E] shadow-[0_6px_16px_rgba(88,59,46,0.26)] p-0 flex items-center justify-center transition-all focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#583B2E] ${
            hintDisabled
              ? 'opacity-55 grayscale-[0.45] cursor-not-allowed'
              : 'hover:scale-[1.05] hover:brightness-[1.04] active:scale-95 cursor-pointer'
          }`}
        >
          <span className="h-full w-full overflow-hidden rounded-[11px] flex items-center justify-center bg-[#583B2E]">
            <img
              src="/assets/btn-hint.png"
              alt={t.toolHint}
              decoding="sync"
              draggable={false}
              className="h-full w-full object-cover scale-[1.04] select-none pointer-events-none"
            />
          </span>
          <span
            className={`absolute -top-1.5 -right-1.5 min-w-[19px] h-[19px] px-1 rounded-full flex items-center justify-center text-[10px] font-extrabold tabular-nums text-white ring-2 ring-[#583B2E] shadow-[0_2px_6px_rgba(88,59,46,0.45)] ${
              hintsLeft > 0 ? 'bg-[#E53935]' : 'bg-[#8F7464]'
            }`}
            aria-hidden="true"
          >
            {hintsLeft}
          </span>
        </button>
        <span className="text-[10.5px] sm:text-[11px] font-semibold leading-none text-[#9A7866] whitespace-nowrap">
          {t.toolHint}
        </span>
      </div>

      {/* Reset */}
      <div className="flex flex-col items-center gap-1">
        <button
          type="button"
          onClick={(e) => {
            e.currentTarget.blur();
            onReset();
          }}
          aria-label={t.toolResetAria}
          title={t.toolResetTitle}
          data-testid="reset-button"
          className="relative h-[46px] w-[46px] sm:h-[52px] sm:w-[52px] rounded-[13px] bg-[#583B2E] ring-[2.5px] ring-[#583B2E] shadow-[0_6px_16px_rgba(88,59,46,0.26)] p-0 flex items-center justify-center transition-all hover:scale-[1.05] hover:brightness-[1.04] active:scale-95 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#583B2E]"
        >
          <span className="h-full w-full overflow-hidden rounded-[11px] flex items-center justify-center bg-[#583B2E]">
            <img
              src="/assets/btn-reset.png"
              alt={t.toolReset}
              decoding="sync"
              draggable={false}
              className="h-full w-full object-cover scale-[1.04] select-none pointer-events-none"
            />
          </span>
        </button>
        <span className="text-[10.5px] sm:text-[11px] font-semibold leading-none text-[#9A7866] whitespace-nowrap">
          {t.toolReset}
        </span>
      </div>
    </div>
  );
});
