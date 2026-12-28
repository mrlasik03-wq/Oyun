import { memo, useEffect, useRef, useState } from 'react';
import { Volume2, VolumeX, Settings, Play, Trophy, HelpCircle, Globe, Check } from 'lucide-react';
import { LANGUAGES, getLanguageMeta } from '../game/i18n';
import { useLanguage } from '../game/LanguageContext';

interface MainMenuProps {
  currentLevel?: number;
  muted: boolean;
  onPlay: () => void;
  onOpenLeaderboard: () => void;
  onOpenHowToPlay: () => void;
  onToggleMute: () => void;
  onOpenSettings: () => void;
}

export const MainMenu = memo(function MainMenu({
  currentLevel = 1,
  muted,
  onPlay,
  onOpenLeaderboard,
  onOpenHowToPlay,
  onToggleMute,
  onOpenSettings,
}: MainMenuProps) {
  const { language, t, fmtNum, setLanguage } = useLanguage();
  const [langMenuOpen, setLangMenuOpen] = useState(false);
  const langContainerRef = useRef<HTMLDivElement>(null);
  const currentLangMeta = getLanguageMeta(language);

  useEffect(() => {
    if (!langMenuOpen) return;
    const handlePointerDown = (e: PointerEvent) => {
      if (langContainerRef.current && !langContainerRef.current.contains(e.target as Node)) {
        setLangMenuOpen(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setLangMenuOpen(false);
    };
    window.addEventListener('pointerdown', handlePointerDown);
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('pointerdown', handlePointerDown);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [langMenuOpen]);

  return (
    <div
      className="fixed inset-0 z-10 h-[100dvh] w-full overflow-hidden flex flex-col items-center justify-between px-4 py-[clamp(10px,2.4vh,24px)]"
      style={{
        background:
          'radial-gradient(circle at 50% 18%, #FFFDF9 0%, #FAF2E6 56%, #F2E4D2 100%)',
      }}
      data-testid="main-menu"
    >
      {/* Top-right Language, Sound & Settings icon buttons */}
      <div className="w-full max-w-[440px] flex items-center justify-end gap-2 shrink-0">
        <div ref={langContainerRef} className="relative">
          <button
            type="button"
            onClick={(e) => {
              e.currentTarget.blur();
              setLangMenuOpen((prev) => !prev);
            }}
            aria-label={t.chooseLanguage}
            aria-expanded={langMenuOpen}
            aria-haspopup="menu"
            title={t.chooseLanguage}
            data-testid="menu-language-button"
            className="h-10 sm:h-11 px-2.5 sm:px-3 rounded-[13px] bg-gradient-to-b from-[#FFFBF6] to-[#F3E5D3] border border-[#E6D4BC] shadow-[0_3px_0_#E2CCB0,0_6px_14px_rgba(122,85,66,0.14)] flex items-center justify-center gap-1.5 text-[#B98253] hover:brightness-[1.03] active:translate-y-[1px] active:shadow-[0_2px_0_#E2CCB0] transition-all cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#B98253]"
          >
            <Globe className="h-4 w-4 sm:h-4.5 sm:w-4.5 shrink-0" aria-hidden="true" />
            <span className="font-display text-[11px] sm:text-xs font-extrabold tracking-wide text-[#7A4E2F]">
              {currentLangMeta.shortLabel}
            </span>
          </button>

          {langMenuOpen && (
            <div
              role="menu"
              aria-label={t.chooseLanguage}
              data-testid="menu-language-dropdown"
              className="absolute right-0 mt-2 w-[164px] rounded-[18px] bg-[#FFFDFB] border-2 border-[#E9D8C3] shadow-[0_14px_32px_rgba(90,55,40,0.22)] p-1.5 z-40 animate-overlay-in"
            >
              {LANGUAGES.map((lang) => {
                const active = lang.code === language;
                return (
                  <button
                    key={lang.code}
                    type="button"
                    role="menuitemradio"
                    aria-checked={active}
                    data-testid={`menu-lang-option-${lang.code}`}
                    onClick={() => {
                      setLanguage(lang.code);
                      setLangMenuOpen(false);
                    }}
                    className={`w-full flex items-center justify-between gap-2 px-2.5 py-2 rounded-xl text-left transition-colors cursor-pointer ${
                      active
                        ? 'bg-[#F5E6D3] text-[#4C291B]'
                        : 'text-[#6E4A39] hover:bg-[#FAF3EB]'
                    }`}
                  >
                    <span className="flex items-center gap-2 min-w-0">
                      <span className="font-display text-[10px] font-extrabold tracking-wider uppercase text-[#B98253] w-5 shrink-0">
                        {lang.shortLabel}
                      </span>
                      <span className="text-[13px] font-bold truncate">{lang.nativeName}</span>
                    </span>
                    {active && (
                      <Check className="h-3.5 w-3.5 text-[#7A5542] stroke-[3] shrink-0" aria-hidden="true" />
                    )}
                  </button>
                );
              })}
            </div>
          )}
        </div>

        <button
          type="button"
          onClick={(e) => {
            e.currentTarget.blur();
            onToggleMute();
          }}
          aria-label={muted ? t.unmute : t.mute}
          title={muted ? t.unmute : t.mute}
          data-testid="menu-mute-button"
          className="h-10 w-10 sm:h-11 sm:w-11 rounded-[13px] bg-gradient-to-b from-[#FFFBF6] to-[#F3E5D3] border border-[#E6D4BC] shadow-[0_3px_0_#E2CCB0,0_6px_14px_rgba(122,85,66,0.14)] flex items-center justify-center text-[#B98253] hover:brightness-[1.03] active:translate-y-[1px] active:shadow-[0_2px_0_#E2CCB0] transition-all cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#B98253]"
        >
          {muted ? (
            <VolumeX className="h-4.5 w-4.5 sm:h-5 sm:w-5 text-[#C2AEA0]" aria-hidden="true" />
          ) : (
            <Volume2 className="h-4.5 w-4.5 sm:h-5 sm:w-5 fill-[#C9915F]/20" aria-hidden="true" />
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
          data-testid="menu-settings-button"
          className="h-10 w-10 sm:h-11 sm:w-11 rounded-[13px] bg-gradient-to-b from-[#FFFBF6] to-[#F3E5D3] border border-[#E6D4BC] shadow-[0_3px_0_#E2CCB0,0_6px_14px_rgba(122,85,66,0.14)] flex items-center justify-center text-[#B98253] hover:brightness-[1.03] active:translate-y-[1px] active:shadow-[0_2px_0_#E2CCB0] transition-all cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#B98253]"
        >
          <Settings className="h-4.5 w-4.5 sm:h-5 sm:w-5" aria-hidden="true" />
        </button>
      </div>

      {/* Center Logo + Hero Play Card + Secondary Buttons — fluidly sized to ALWAYS fit 100dvh */}
      <div className="w-full max-w-[360px] flex-1 min-h-0 flex flex-col items-center justify-center gap-[clamp(14px,2.8vh,28px)]">
        <div className="flex flex-col items-center select-none shrink-0">
          <img
            src="/assets/menu-logo.png"
            alt={t.appTitle}
            draggable={false}
            className="h-auto object-contain drop-shadow-[0_8px_16px_rgba(88,48,30,0.18)]"
            style={{ width: 'clamp(190px, 50vw, 290px)', maxHeight: '20dvh' }}
          />
          <p className="mt-1.5 font-display text-[11px] sm:text-[13px] font-extrabold tracking-[0.14em] text-[#4C291B] uppercase text-center">
            {t.menuSubtitle}
          </p>
        </div>

        {/* Soft cream rounded-square hero card containing glossy red Play button */}
        <div
          className="relative w-full max-w-[260px] sm:max-w-[286px] shrink-0 rounded-[28px] sm:rounded-[32px] bg-gradient-to-b from-[#FFFDF9] to-[#F8EEE1] border-2 border-white shadow-[0_8px_0_#EBDAC5,0_18px_34px_rgba(130,86,58,0.18),inset_0_2px_0_#FFFFFF] flex flex-col items-center justify-center gap-3 px-4"
          style={{ height: 'clamp(146px, 24dvh, 210px)' }}
        >
          <span
            className="font-display text-[11px] sm:text-xs font-extrabold tracking-[0.08em] uppercase text-[#8E5B3A] bg-[#F5E8D6] border border-[#E5D1B8] px-3 py-1 rounded-full tabular-nums"
            data-testid="menu-level-badge"
          >
            {t.levelLabel(fmtNum(currentLevel))}
          </span>

          <button
            type="button"
            onClick={onPlay}
            data-testid="menu-play-button"
            data-start="true"
            className="relative z-10 w-full max-w-[198px] sm:max-w-[214px] h-[54px] sm:h-[64px] px-4 rounded-full bg-gradient-to-b from-[#FF5263] via-[#EE344A] to-[#D42038] border-2 border-[#B9182E] shadow-[0_5px_0_#A61529,0_10px_22px_rgba(212,32,56,0.36),inset_0_2px_0_rgba(255,215,220,0.6)] flex items-center justify-center gap-2 text-white font-display text-[21px] sm:text-[25px] font-extrabold tracking-wide whitespace-nowrap hover:brightness-[1.05] active:translate-y-[3px] active:shadow-[0_2px_0_#A61529,0_5px_12px_rgba(212,32,56,0.3)] transition-all cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#EE344A]"
          >
            <span
              aria-hidden="true"
              className="pointer-events-none absolute top-[4px] left-5 right-5 h-[12px] rounded-full bg-gradient-to-b from-white/50 to-white/0"
            />
            <Play className="h-5 w-5 sm:h-6 sm:w-6 fill-white stroke-white shrink-0 drop-shadow-[0_1px_2px_rgba(120,10,25,0.4)]" aria-hidden="true" />
            <span className="drop-shadow-[0_2px_2px_rgba(120,10,25,0.38)]">{t.play}</span>
          </button>

          {/* Mini chocolate-drizzled waffle tucked on bottom-right corner */}
          <img
            src="/assets/menu-waffle-small.png"
            alt=""
            aria-hidden="true"
            draggable={false}
            className="pointer-events-none select-none absolute right-2.5 bottom-2 w-[56px] sm:w-[68px] h-auto z-20 drop-shadow-[0_4px_8px_rgba(110,68,42,0.2)]"
          />
        </div>

        {/* Stacked Secondary Buttons: Leaderboard & How to Play */}
        <div className="w-full max-w-[244px] sm:max-w-[264px] flex flex-col gap-2.5 sm:gap-3 shrink-0">
          <button
            type="button"
            onClick={onOpenLeaderboard}
            data-testid="menu-leaderboard-button"
            className="relative w-full h-[44px] sm:h-[50px] px-4 rounded-full bg-gradient-to-b from-[#F59C4B] via-[#E57F2D] to-[#C8631D] border-2 border-[#B35415] shadow-[0_4px_0_#9B4610,0_8px_16px_rgba(176,84,22,0.24),inset_0_2px_0_rgba(255,232,196,0.55)] flex items-center justify-center gap-2 text-white font-display text-[13px] sm:text-[14.5px] font-extrabold tracking-wide whitespace-nowrap hover:brightness-[1.04] active:translate-y-[2px] active:shadow-[0_2px_0_#9B4610] transition-all cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#E57F2D]"
          >
            <span
              aria-hidden="true"
              className="pointer-events-none absolute top-[3px] left-5 right-5 h-[9px] rounded-full bg-gradient-to-b from-white/40 to-white/0"
            />
            <Trophy className="h-4 w-4 sm:h-4.5 sm:w-4.5 shrink-0 text-[#FFE66D] fill-[#FFD43B] drop-shadow-[0_1px_1px_rgba(120,55,10,0.45)]" aria-hidden="true" />
            <span className="drop-shadow-[0_1px_2px_rgba(120,55,10,0.4)]">{t.leaderboard}</span>
          </button>

          <button
            type="button"
            onClick={onOpenHowToPlay}
            data-testid="menu-howto-button"
            className="relative w-full h-[44px] sm:h-[50px] px-4 rounded-full bg-gradient-to-b from-[#CFA982] via-[#BC9167] to-[#9E734B] border-2 border-[#8E643E] shadow-[0_4px_0_#7B5432,0_8px_16px_rgba(116,78,46,0.22),inset_0_2px_0_rgba(255,244,228,0.45)] flex items-center justify-center gap-2 text-white font-display text-[13px] sm:text-[14.5px] font-extrabold tracking-wide whitespace-nowrap hover:brightness-[1.04] active:translate-y-[2px] active:shadow-[0_2px_0_#7B5432] transition-all cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#BC9167]"
          >
            <span
              aria-hidden="true"
              className="pointer-events-none absolute top-[3px] left-5 right-5 h-[9px] rounded-full bg-gradient-to-b from-white/35 to-white/0"
            />
            <HelpCircle className="h-4 w-4 sm:h-4.5 sm:w-4.5 shrink-0 text-[#FFF4E2] drop-shadow-[0_1px_1px_rgba(90,56,28,0.35)]" aria-hidden="true" />
            <span className="drop-shadow-[0_1px_2px_rgba(90,56,28,0.35)]">{t.howToPlay}</span>
          </button>
        </div>
      </div>

      {/* Bottom decorative strawberry waffle */}
      <div className="shrink-0 flex items-center justify-center pt-1">
        <img
          src="/assets/menu-waffle-strawberry.png"
          alt=""
          aria-hidden="true"
          draggable={false}
          className="h-auto object-contain select-none pointer-events-none drop-shadow-[0_6px_12px_rgba(110,68,42,0.16)]"
          style={{ width: 'clamp(64px, 16vw, 90px)', maxHeight: '11dvh' }}
        />
      </div>
    </div>
  );
});
