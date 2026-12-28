import { X, Volume2, VolumeX, Music, Check, Globe } from 'lucide-react';
import type { TextureMode } from '../game/storage';
import { LANGUAGES } from '../game/i18n';
import { useLanguage } from '../game/LanguageContext';

interface SettingsModalProps {
  open: boolean;
  textureMode: TextureMode;
  muted: boolean;
  musicEnabled: boolean;
  onSelectTextureMode: (mode: TextureMode) => void;
  onToggleMute: () => void;
  onToggleMusic: () => void;
  onClose: () => void;
}

export function SettingsModal({
  open,
  textureMode,
  muted,
  musicEnabled,
  onSelectTextureMode,
  onToggleMute,
  onToggleMusic,
  onClose,
}: SettingsModalProps) {
  const { language, t, setLanguage } = useLanguage();
  if (!open) return null;
  const isMusicActive = !muted && musicEnabled;

  return (
    <div
      className="fixed inset-0 z-30 flex items-center justify-center p-4 bg-[#4A3024]/35 backdrop-blur-[4px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="settings-title"
      onClick={onClose}
    >
      <div
        className="w-full max-w-[380px] rounded-[24px] bg-[#FFFDFB] border-2 border-[#EFE4D8] shadow-[0_24px_60px_rgba(90,55,40,0.28)] p-5 text-[#6E4A39] animate-overlay-in max-h-[92dvh] overflow-y-auto"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between mb-4">
          <h2 id="settings-title" className="font-display text-lg font-extrabold text-[#583B2E]">
            {t.settingsTitle}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label={t.closeSettings}
            className="h-8 w-8 rounded-full bg-[#FAF3EB] border border-[#EFE4D8] flex items-center justify-center text-[#8B6754] hover:text-[#583B2E] active:scale-95 transition-all cursor-pointer"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <div className="flex flex-col gap-4">
          {/* Language Picker (6 languages in 3x2 grid) */}
          <div>
            <p className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#9A7866] mb-2">
              <Globe className="h-3.5 w-3.5 text-[#B98253]" aria-hidden="true" />
              <span>{t.languageLabel}</span>
            </p>
            <div className="grid grid-cols-3 gap-2" role="group" aria-label={t.chooseLanguage}>
              {LANGUAGES.map((lang) => {
                const active = lang.code === language;
                return (
                  <button
                    key={lang.code}
                    type="button"
                    onClick={() => setLanguage(lang.code)}
                    data-testid={`lang-option-${lang.code}`}
                    aria-pressed={active}
                    className={`relative flex flex-col items-center justify-center gap-0.5 rounded-2xl px-2 py-2.5 border-2 transition-all cursor-pointer text-center ${
                      active
                        ? 'border-[#7A5542] bg-[#FAF3EB] shadow-[0_4px_10px_rgba(122,85,66,0.14)] text-[#583B2E]'
                        : 'border-[#EFE4D8] bg-white hover:bg-[#FAF6F1] text-[#6E4A39]'
                    }`}
                  >
                    {active && (
                      <span className="absolute top-1.5 right-1.5 h-4 w-4 rounded-full bg-[#7A5542] text-white flex items-center justify-center">
                        <Check className="h-2.5 w-2.5 stroke-[3]" aria-hidden="true" />
                      </span>
                    )}
                    <span className="text-[11px] font-extrabold tracking-wider uppercase text-[#B98253]">
                      {lang.shortLabel}
                    </span>
                    <span className="text-[12px] font-bold leading-tight truncate max-w-full">
                      {lang.nativeName}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-[#9A7866] mb-2">
              {t.blockAppearance}
            </p>
            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => onSelectTextureMode('classic')}
                data-testid="texture-mode-classic"
                aria-pressed={textureMode === 'classic'}
                className={`relative flex flex-col items-center gap-2 rounded-2xl p-3 border-2 transition-all cursor-pointer text-center ${
                  textureMode === 'classic'
                    ? 'border-[#7A5542] bg-[#FAF3EB] shadow-[0_4px_12px_rgba(122,85,66,0.14)]'
                    : 'border-[#EFE4D8] bg-white hover:bg-[#FAF6F1]'
                }`}
              >
                {textureMode === 'classic' && (
                  <span className="absolute top-2 right-2 h-5 w-5 rounded-full bg-[#7A5542] text-white flex items-center justify-center">
                    <Check className="h-3 w-3 stroke-[3]" aria-hidden="true" />
                  </span>
                )}
                <div className="flex items-center justify-center gap-1.5 pt-1">
                  <img src="/assets/blocks/blue.png" alt="" className="h-8 w-8 object-contain" />
                  <img src="/assets/blocks/red.png" alt="" className="h-8 w-8 object-contain" />
                </div>
                <div>
                  <div className="text-xs font-bold text-[#583B2E]">{t.classicFruit}</div>
                  <div className="text-[11px] text-[#8B6754]">{t.classicFruitDesc}</div>
                </div>
              </button>

              <button
                type="button"
                onClick={() => onSelectTextureMode('numbered')}
                data-testid="texture-mode-numbered"
                aria-pressed={textureMode === 'numbered'}
                className={`relative flex flex-col items-center gap-2 rounded-2xl p-3 border-2 transition-all cursor-pointer text-center ${
                  textureMode === 'numbered'
                    ? 'border-[#7A5542] bg-[#FAF3EB] shadow-[0_4px_12px_rgba(122,85,66,0.14)]'
                    : 'border-[#EFE4D8] bg-white hover:bg-[#FAF6F1]'
                }`}
              >
                {textureMode === 'numbered' && (
                  <span className="absolute top-2 right-2 h-5 w-5 rounded-full bg-[#7A5542] text-white flex items-center justify-center">
                    <Check className="h-3 w-3 stroke-[3]" aria-hidden="true" />
                  </span>
                )}
                <div className="flex items-center justify-center gap-1.5 pt-1">
                  <img src="/assets/blocks/blue-numbered.png" alt="" className="h-8 w-8 object-contain" />
                  <img src="/assets/blocks/red-numbered.png" alt="" className="h-8 w-8 object-contain" />
                </div>
                <div>
                  <div className="text-xs font-bold text-[#583B2E]">{t.numberedCandy}</div>
                  <div className="text-[11px] text-[#8B6754]">{t.numberedCandyDesc}</div>
                </div>
              </button>
            </div>
          </div>

          <div className="flex flex-col gap-2.5">
            <div className="flex items-center justify-between rounded-2xl bg-[#FAF6F1] border border-[#EFE4D8] px-3.5 py-2.5">
              <div className="flex items-center gap-2.5">
                <Music
                  className={`h-4 w-4 ${isMusicActive ? 'text-[#7A5542]' : 'text-[#A99284]'}`}
                  aria-hidden="true"
                />
                <span className="text-sm font-semibold text-[#583B2E]">{t.backgroundMusic}</span>
              </div>
              <button
                type="button"
                onClick={onToggleMusic}
                data-testid="music-toggle-button"
                className={`px-3 py-1 rounded-full text-xs font-bold transition-colors cursor-pointer ${
                  isMusicActive
                    ? 'bg-[#7A5542] text-white'
                    : 'bg-[#EFE4D8] text-[#8B6754]'
                }`}
              >
                {isMusicActive ? t.on : t.off}
              </button>
            </div>

            <div className="flex items-center justify-between rounded-2xl bg-[#FAF6F1] border border-[#EFE4D8] px-3.5 py-2.5">
              <div className="flex items-center gap-2.5">
                {muted ? (
                  <VolumeX className="h-4 w-4 text-[#A99284]" aria-hidden="true" />
                ) : (
                  <Volume2 className="h-4 w-4 text-[#7A5542]" aria-hidden="true" />
                )}
                <span className="text-sm font-semibold text-[#583B2E]">{t.soundEffects}</span>
              </div>
              <button
                type="button"
                onClick={onToggleMute}
                className={`px-3 py-1 rounded-full text-xs font-bold transition-colors cursor-pointer ${
                  muted
                    ? 'bg-[#EFE4D8] text-[#8B6754]'
                    : 'bg-[#7A5542] text-white'
                }`}
              >
                {muted ? t.off : t.on}
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
