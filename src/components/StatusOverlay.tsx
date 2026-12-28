import {
  RotateCcw,
  HeartCrack,
  Clock,
  Home,
  Volume2,
  VolumeX,
  Settings,
} from 'lucide-react';
import type { Difficulty, GamePhase } from '../game/puzzle';
import { formatTime } from '../game/puzzle';
import { useLanguage } from '../game/LanguageContext';

interface StatusOverlayProps {
  phase: GamePhase;
  completedLevel?: number;
  upcomingLevel?: number;
  upcomingDifficulty?: Difficulty;
  timedOut?: boolean;
  difficulty?: Difficulty;
  foundTargets: number;
  totalTargets: number;
  totalLayers?: number;
  hearts: number;
  maxHearts: number;
  elapsedSeconds: number;
  bestTimeSeconds?: number;
  streak: number;
  solvedCount: number;
  restartCountdown: number;
  muted?: boolean;
  onToggleMute?: () => void;
  onOpenSettings?: () => void;
  onOpenMenu?: () => void;
  onRestartSame: () => void;
  onNextPuzzle: () => void;
}

export function StatusOverlay({
  phase,
  completedLevel,
  timedOut = false,
  foundTargets,
  totalTargets,
  elapsedSeconds,
  muted = false,
  onToggleMute,
  onOpenSettings,
  onOpenMenu,
  onRestartSame,
}: StatusOverlayProps) {
  const { t, fmtNum } = useLanguage();
  if (phase === 'playing' || phase === 'won') return null;

  const progressPct =
    totalTargets > 0 ? Math.min(100, Math.round((foundTargets / totalTargets) * 100)) : 0;

  return (
    <div
      className="fixed inset-0 z-20 h-[100dvh] w-full overflow-hidden flex flex-col items-center justify-between px-4 py-[clamp(10px,2.4vh,24px)] animate-overlay-in"
      style={{
        background:
          'radial-gradient(circle at 50% 18%, #FFFDF9 0%, #FAF2E6 56%, #F2E4D2 100%)',
      }}
      role="dialog"
      aria-modal="true"
      aria-labelledby="status-dialog-title"
      data-testid="restart-overlay"
    >
      {/* Top-right Sound & Settings buttons matching MainMenu & Victory */}
      <div className="w-full max-w-[440px] flex items-center justify-end gap-2 shrink-0">
        {onToggleMute && (
          <button
            type="button"
            onClick={(e) => {
              e.currentTarget.blur();
              onToggleMute();
            }}
            aria-label={muted ? t.unmute : t.mute}
            title={muted ? t.unmute : t.mute}
            className="h-10 w-10 sm:h-11 sm:w-11 rounded-[13px] bg-gradient-to-b from-[#FFFBF6] to-[#F3E5D3] border border-[#E6D4BC] shadow-[0_3px_0_#E2CCB0,0_6px_14px_rgba(122,85,66,0.14)] flex items-center justify-center text-[#B98253] hover:brightness-[1.03] active:translate-y-[1px] active:shadow-[0_2px_0_#E2CCB0] transition-all cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#B98253]"
          >
            {muted ? (
              <VolumeX className="h-4.5 w-4.5 sm:h-5 sm:w-5 text-[#C2AEA0]" aria-hidden="true" />
            ) : (
              <Volume2 className="h-4.5 w-4.5 sm:h-5 sm:w-5 fill-[#C9915F]/20" aria-hidden="true" />
            )}
          </button>
        )}

        {onOpenSettings && (
          <button
            type="button"
            onClick={(e) => {
              e.currentTarget.blur();
              onOpenSettings();
            }}
            aria-label={t.settings}
            title={t.settings}
            className="h-10 w-10 sm:h-11 sm:w-11 rounded-[13px] bg-gradient-to-b from-[#FFFBF6] to-[#F3E5D3] border border-[#E6D4BC] shadow-[0_3px_0_#E2CCB0,0_6px_14px_rgba(122,85,66,0.14)] flex items-center justify-center text-[#B98253] hover:brightness-[1.03] active:translate-y-[1px] active:shadow-[0_2px_0_#E2CCB0] transition-all cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#B98253]"
          >
            <Settings className="h-4.5 w-4.5 sm:h-5 sm:w-5" aria-hidden="true" />
          </button>
        )}
      </div>

      {/* Center Defeat Hero + Progress Card + Actions */}
      <div className="w-full max-w-[360px] flex-1 min-h-0 flex flex-col items-center justify-center gap-[clamp(14px,2.8vh,26px)]">
        <div className="flex flex-col items-center select-none shrink-0 text-center">
          <div className="mb-3 flex h-20 w-20 sm:h-24 sm:w-24 items-center justify-center rounded-[28px] bg-gradient-to-b from-[#FFF7F6] to-[#FBE3E6] border-2 border-white shadow-[0_8px_0_#EBC9CE,0_14px_26px_rgba(180,45,62,0.18)]">
            {timedOut ? (
              <Clock className="h-11 w-11 sm:h-12 sm:w-12 text-[#D97706] drop-shadow-[0_2px_4px_rgba(160,82,0,0.25)]" aria-hidden="true" />
            ) : (
              <img
                src="/assets/heart-broken.png"
                alt={t.heartBroken}
                draggable={false}
                className="h-14 w-14 sm:h-16 sm:w-16 object-contain drop-shadow-[0_4px_8px_rgba(160,28,45,0.24)] animate-heart-break"
              />
            )}
          </div>

          <h2
            id="status-dialog-title"
            className="font-display text-[30px] sm:text-[36px] font-extrabold leading-none tracking-wide text-[#C82339] drop-shadow-[0_2px_0_rgba(255,255,255,0.9)]"
          >
            {timedOut ? t.timeUpTitle : t.defeatTitle}
          </h2>

          <p className="mt-2 font-display text-[13px] sm:text-[14px] font-bold text-[#6E4A39]">
            {timedOut ? t.timeUpSubtitle : t.defeatSubtitle}
          </p>

          {completedLevel !== undefined && (
            <span
              className="mt-2 inline-flex items-center rounded-full bg-[#F5E8D6] border border-[#E5D1B8] px-3 py-0.5 font-display text-[11px] font-extrabold tracking-[0.06em] uppercase text-[#8E5B3A] tabular-nums"
              data-testid="lose-level-badge"
            >
              {t.levelLabel(fmtNum(completedLevel))}
            </span>
          )}
        </div>

        {/* Creamy stats card */}
        <div className="relative w-full max-w-[274px] sm:max-w-[298px] shrink-0 rounded-[26px] sm:rounded-[30px] bg-gradient-to-b from-[#FFFDF9] to-[#F8EEE1] border-2 border-white shadow-[0_8px_0_#EBDAC5,0_18px_34px_rgba(130,86,58,0.18),inset_0_2px_0_#FFFFFF] px-4 py-4 sm:px-5 sm:py-5">
          <div className="flex flex-col gap-2.5">
            <div className="flex flex-col gap-1.5 rounded-[16px] bg-gradient-to-b from-[#FAF1E4] to-[#F2E5D3] border border-[#EAD9C4] shadow-[inset_0_1.5px_3px_rgba(122,85,66,0.08)] px-3.5 py-2.5 tabular-nums">
              <div className="flex items-center justify-between gap-3">
                <span className="inline-flex items-center gap-2 text-[#9B7455] font-display text-[13px] sm:text-[14px] font-extrabold tracking-wide uppercase">
                  <HeartCrack className="h-4 w-4 sm:h-[18px] sm:w-[18px] text-[#D94356]" aria-hidden="true" />
                  {t.brokenCount}
                </span>
                <span className="font-display text-[17px] sm:text-[19px] font-extrabold text-[#4C291B]">
                  {foundTargets}/{totalTargets}
                </span>
              </div>
              <div className="h-2 w-full rounded-full bg-[#E5D3BC] overflow-hidden">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-[#FF5E6D] to-[#D9263E] transition-all duration-300"
                  style={{ width: `${progressPct}%` }}
                />
              </div>
            </div>

            <div className="flex items-center justify-between gap-3 rounded-[16px] bg-gradient-to-b from-[#FAF1E4] to-[#F2E5D3] border border-[#EAD9C4] shadow-[inset_0_1.5px_3px_rgba(122,85,66,0.08)] px-3.5 py-2.5 tabular-nums">
              <span className="inline-flex items-center gap-2 text-[#9B7455] font-display text-[13px] sm:text-[14px] font-extrabold tracking-wide uppercase">
                <Clock className="h-4 w-4 sm:h-[18px] sm:w-[18px] text-[#B4855E]" aria-hidden="true" />
                {t.elapsedTime}
              </span>
              <span className="font-display text-[17px] sm:text-[19px] font-extrabold text-[#4C291B]">
                {formatTime(elapsedSeconds)}
              </span>
            </div>
          </div>
        </div>

        {/* Action buttons: Retry & Main Menu */}
        <div className="w-full max-w-[238px] sm:max-w-[254px] flex flex-col gap-2.5 sm:gap-3 pt-2 shrink-0">
          <button
            type="button"
            onClick={onRestartSame}
            data-start="true"
            data-testid="lose-retry-button"
            className="relative w-full h-[52px] sm:h-[58px] px-4 rounded-full bg-gradient-to-b from-[#FF5263] via-[#EE344A] to-[#D42038] border-2 border-[#B9182E] shadow-[0_5px_0_#A61529,0_10px_22px_rgba(212,32,56,0.34),inset_0_2px_0_rgba(255,215,220,0.6)] flex items-center justify-center gap-2 text-white font-display text-[18px] sm:text-[20px] font-extrabold tracking-wide whitespace-nowrap hover:brightness-[1.05] active:translate-y-[3px] active:shadow-[0_2px_0_#A61529,0_5px_12px_rgba(212,32,56,0.3)] transition-all cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#EE344A]"
          >
            <span
              aria-hidden="true"
              className="pointer-events-none absolute top-[4px] left-5 right-5 h-[11px] rounded-full bg-gradient-to-b from-white/50 to-white/0"
            />
            <RotateCcw
              className="h-5 w-5 sm:h-5.5 sm:w-5.5 stroke-[2.8] shrink-0 drop-shadow-[0_1px_2px_rgba(120,10,25,0.4)]"
              aria-hidden="true"
            />
            <span className="drop-shadow-[0_2px_2px_rgba(120,10,25,0.38)]">{t.retry}</span>
          </button>

          {onOpenMenu && (
            <button
              type="button"
              onClick={onOpenMenu}
              data-testid="lose-menu-button"
              className="relative w-full h-[44px] sm:h-[50px] px-4 rounded-full bg-gradient-to-b from-[#CFA982] via-[#BC9167] to-[#9E734B] border-2 border-[#8E643E] shadow-[0_4px_0_#7B5432,0_8px_16px_rgba(116,78,46,0.22),inset_0_2px_0_rgba(255,244,228,0.45)] flex items-center justify-center gap-2 text-white font-display text-[14px] sm:text-[15px] font-extrabold tracking-wide whitespace-nowrap hover:brightness-[1.04] active:translate-y-[2px] active:shadow-[0_2px_0_#7B5432] transition-all cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#BC9167]"
            >
              <span
                aria-hidden="true"
                className="pointer-events-none absolute top-[3px] left-5 right-5 h-[9px] rounded-full bg-gradient-to-b from-white/35 to-white/0"
              />
              <Home
                className="h-4.5 w-4.5 sm:h-5 sm:w-5 shrink-0 text-[#FFF4E2] fill-[#FFF4E2]/25 drop-shadow-[0_1px_1px_rgba(90,56,28,0.35)]"
                aria-hidden="true"
              />
              <span className="drop-shadow-[0_1px_2px_rgba(90,56,28,0.35)]">{t.mainMenu}</span>
            </button>
          )}
        </div>
      </div>

      {/* Bottom spacer for balanced vertical centering */}
      <div className="h-4 shrink-0" aria-hidden="true" />
    </div>
  );
}
