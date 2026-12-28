import { memo } from 'react';
import { Layers, Settings, Volume2, VolumeX, Home, HelpCircle } from 'lucide-react';
import { formatTime, type Difficulty } from '../game/puzzle';
import { useLanguage } from '../game/LanguageContext';
import { HeartIcons } from './HeartIcons';

interface TopHudProps {
  currentLevel: number;
  hearts: number;
  maxHearts: number;
  layerIndex: number;
  totalLayers: number;
  breakNonce: number;
  remainingSeconds: number;
  isTimed: boolean;
  difficulty: Difficulty;
  muted: boolean;
  guideOpen: boolean;
  onToggleGuide: () => void;
  onToggleMute: () => void;
  onOpenSettings: () => void;
  onOpenMenu: () => void;
}

const DIFFICULTY_TEXT_CLASS: Record<Difficulty, string> = {
  easy: 'text-[#4D9A3D]',
  medium: 'text-[#C47B2B]',
  hard: 'text-[#D6455D]',
};

export const TopHud = memo(function TopHud({
  currentLevel,
  hearts,
  maxHearts,
  layerIndex,
  totalLayers,
  breakNonce,
  remainingSeconds,
  isTimed,
  difficulty,
  muted,
  guideOpen,
  onToggleGuide,
  onToggleMute,
  onOpenSettings,
  onOpenMenu,
}: TopHudProps) {
  const { t, fmtNum } = useLanguage();
  const shortLabel = difficulty === 'easy' ? t.easy : difficulty === 'medium' ? t.medium : t.hard;
  const fullLabel = difficulty === 'easy' ? t.easyFull : difficulty === 'medium' ? t.medium : t.hardFull;
  const textClass = DIFFICULTY_TEXT_CLASS[difficulty];
  const isLowTime = isTimed && remainingSeconds <= 30;
  const levelText = t.levelLabel(fmtNum(currentLevel));

  return (
    <div className="w-full flex items-center justify-between gap-1 sm:gap-2 px-0.5">
      <div className="flex items-center min-w-0 shrink">
        <HeartIcons hearts={hearts} maxHearts={maxHearts} breakNonce={breakNonce} />
      </div>

      <div className="flex items-center gap-1 sm:gap-1.5 shrink-0">
        <span
          className="inline-flex items-center gap-1 font-display text-[11px] sm:text-xs font-extrabold text-[#583B2E] bg-[#FFF8EE] px-2 sm:px-2.5 py-1 sm:py-1.5 rounded-full border border-[#E6CEB2] shadow-[0_3px_10px_rgba(122,85,66,0.08)] tabular-nums whitespace-nowrap"
          title={levelText}
          data-testid="level-display"
        >
          <span className="sm:hidden">{t.levelShort(currentLevel)}</span>
          <span className="hidden sm:inline">{levelText}</span>
        </span>

        <span
          className="inline-flex items-center gap-1 sm:gap-1.5 font-display text-[11px] sm:text-xs font-bold text-[#6E4A39] bg-white px-2 sm:px-2.5 py-1 sm:py-1.5 rounded-full border border-[#EFE4D8] shadow-[0_3px_10px_rgba(122,85,66,0.08)] tabular-nums whitespace-nowrap"
          title={t.layerTooltip(fullLabel)}
          data-testid="layer-display"
        >
          <Layers className="h-3 w-3 sm:h-3.5 sm:w-3.5 text-[#D17B8E] shrink-0" aria-hidden="true" />
          <span>
            {layerIndex + 1}/{totalLayers}
          </span>
          <span
            className={`hidden min-[400px]:inline font-extrabold ${textClass}`}
            data-testid="difficulty-display"
          >
            · {shortLabel}
          </span>
        </span>

        {isTimed && (
          <span
            className={`font-display text-[11px] sm:text-base font-bold px-2 sm:px-3.5 py-1 sm:py-1.5 rounded-full border shadow-[0_3px_10px_rgba(122,85,66,0.08)] tabular-nums whitespace-nowrap transition-colors ${
              isLowTime
                ? 'bg-[#FFF3F4] text-[#D93848] border-[#F4B8BF]'
                : 'bg-white text-[#6E4A39] border-[#EFE4D8]'
            }`}
            title={t.timedTooltip}
            data-testid="timer-display"
          >
            {formatTime(remainingSeconds)}
          </span>
        )}

        <button
          type="button"
          onClick={(e) => {
            e.currentTarget.blur();
            onToggleGuide();
          }}
          aria-label={t.guideTooltip}
          aria-expanded={guideOpen}
          title={t.guideTooltip}
          data-testid="guide-toggle-button"
          className={`h-8 w-8 sm:h-9 sm:w-9 rounded-full border shadow-[0_3px_10px_rgba(122,85,66,0.08)] flex items-center justify-center shrink-0 active:scale-95 transition-all cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#6E4A39] ${
            guideOpen
              ? 'bg-[#5C3428] border-[#E0AA78]/70 text-[#FFF8EE]'
              : 'bg-white border-[#EFE4D8] text-[#8B6754] hover:bg-[#FAF3EB] hover:text-[#6E4A39]'
          }`}
        >
          <HelpCircle className="h-3.5 w-3.5 sm:h-4 sm:w-4" aria-hidden="true" />
        </button>

        <button
          type="button"
          onClick={(e) => {
            e.currentTarget.blur();
            onToggleMute();
          }}
          aria-label={muted ? t.unmute : t.mute}
          title={muted ? t.unmute : t.mute}
          className="h-8 w-8 sm:h-9 sm:w-9 rounded-full bg-white border border-[#EFE4D8] shadow-[0_3px_10px_rgba(122,85,66,0.08)] flex items-center justify-center shrink-0 text-[#8B6754] hover:bg-[#FAF3EB] hover:text-[#6E4A39] active:scale-95 transition-all cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#6E4A39]"
        >
          {muted ? (
            <VolumeX className="h-3.5 w-3.5 sm:h-4 sm:w-4 text-[#C2AEA0]" aria-hidden="true" />
          ) : (
            <Volume2 className="h-3.5 w-3.5 sm:h-4 sm:w-4" aria-hidden="true" />
          )}
        </button>

        <button
          type="button"
          onClick={(e) => {
            e.currentTarget.blur();
            onOpenSettings();
          }}
          aria-label={t.settings}
          title={t.settings}
          data-testid="settings-button"
          className="h-8 w-8 sm:h-9 sm:w-9 rounded-full bg-white border border-[#EFE4D8] shadow-[0_3px_10px_rgba(122,85,66,0.08)] flex items-center justify-center shrink-0 text-[#8B6754] hover:bg-[#FAF3EB] hover:text-[#6E4A39] active:scale-95 transition-all cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#6E4A39]"
        >
          <Settings className="h-3.5 w-3.5 sm:h-4 sm:w-4" aria-hidden="true" />
        </button>

        <button
          type="button"
          onClick={(e) => {
            e.currentTarget.blur();
            onOpenMenu();
          }}
          aria-label={t.homeMenu}
          title={t.homeMenu}
          data-testid="home-menu-button"
          className="h-8 w-8 sm:h-9 sm:w-9 rounded-full bg-white border border-[#EFE4D8] shadow-[0_3px_10px_rgba(122,85,66,0.08)] flex items-center justify-center shrink-0 text-[#8B6754] hover:bg-[#FAF3EB] hover:text-[#6E4A39] active:scale-95 transition-all cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#6E4A39]"
        >
          <Home className="h-3.5 w-3.5 sm:h-4 sm:w-4" aria-hidden="true" />
        </button>
      </div>
    </div>
  );
});
