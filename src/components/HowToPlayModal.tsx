import { X, HelpCircle, Layers, MousePointerClick } from 'lucide-react';
import { BLOCK_IMG, NUMBERED_BLOCK_IMG, PLAYABLE_BLOCK_IMG } from './GameBoard';
import type { TextureMode } from '../game/storage';
import { useLanguage } from '../game/LanguageContext';

interface HowToPlayModalProps {
  open: boolean;
  textureMode: TextureMode;
  onClose: () => void;
}

const COLOR_VALUES = [1, 2, 3, 4, 5, 6] as const;

export function HowToPlayModal({ open, textureMode, onClose }: HowToPlayModalProps) {
  const { t } = useLanguage();
  if (!open) return null;
  const iconMap = textureMode === 'numbered' ? NUMBERED_BLOCK_IMG : BLOCK_IMG;

  return (
    <div
      className="fixed inset-0 z-30 flex items-center justify-center p-4 bg-[#4A3024]/38 backdrop-blur-[4px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="howto-title"
      data-testid="howto-modal"
      onClick={onClose}
    >
      <div
        className="w-full max-w-[390px] rounded-[24px] bg-[#FFFDFB] border-2 border-[#EFE4D8] shadow-[0_24px_60px_rgba(90,55,40,0.28)] p-5 text-[#6E4A39] animate-overlay-in"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-2">
            <HelpCircle className="h-5 w-5 text-[#BC9167]" aria-hidden="true" />
            <h2 id="howto-title" className="font-display text-lg font-extrabold text-[#583B2E]">
              {t.howToTitle}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={t.close}
            className="h-8 w-8 rounded-full bg-[#FAF3EB] border border-[#EFE4D8] flex items-center justify-center text-[#8B6754] hover:text-[#583B2E] active:scale-95 transition-all cursor-pointer"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <div className="flex flex-col gap-3">
          <div className="rounded-2xl bg-[#FAF6F1] border border-[#EFE4D8] p-3">
            <div className="text-xs font-extrabold text-[#583B2E] mb-2">
              {t.howToRuleHeading}
            </div>
            <div className="grid grid-cols-6 gap-1.5">
              {COLOR_VALUES.map((val) => (
                <div
                  key={val}
                  className="flex flex-col items-center gap-1 rounded-xl bg-white border border-[#EFE4D8] py-1.5"
                >
                  <img src={iconMap[val]} alt="" className="h-7 w-7 object-contain" />
                  <span className="font-display text-xs font-extrabold text-[#583B2E]">{val}</span>
                </div>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <div className="flex items-center gap-2.5 rounded-2xl bg-[#FAF6F1] border border-[#EFE4D8] p-3">
              <img src={PLAYABLE_BLOCK_IMG.black} alt="" className="h-8 w-8 object-contain shrink-0" />
              <div className="text-xs leading-snug">
                <div className="font-extrabold text-[#583B2E]">{t.toolBreak}</div>
                <div className="text-[#8B6754]">{t.howToBreakDesc}</div>
              </div>
            </div>
            <div className="flex items-center gap-2.5 rounded-2xl bg-[#FAF6F1] border border-[#EFE4D8] p-3">
              <img src={PLAYABLE_BLOCK_IMG.white} alt="" className="h-8 w-8 object-contain shrink-0" />
              <div className="text-xs leading-snug">
                <div className="font-extrabold text-[#583B2E]">{t.toolFlag}</div>
                <div className="text-[#8B6754]">{t.howToFlagDesc}</div>
              </div>
            </div>
          </div>

          <div className="flex items-start gap-2.5 rounded-2xl bg-[#FAF6F1] border border-[#EFE4D8] px-3 py-2.5 text-xs leading-snug">
            <MousePointerClick className="h-4 w-4 text-[#B98253] shrink-0 mt-0.5" aria-hidden="true" />
            <div>
              <span className="font-extrabold text-[#583B2E]">{t.howToHighlightTitle}</span>{' '}
              {t.howToHighlightDesc}
            </div>
          </div>

          <div className="flex items-start gap-2.5 rounded-2xl bg-[#FAF6F1] border border-[#EFE4D8] px-3 py-2.5 text-xs leading-snug">
            <Layers className="h-4 w-4 text-[#D17B8E] shrink-0 mt-0.5" aria-hidden="true" />
            <div>
              <span className="font-extrabold text-[#583B2E]">{t.howToLayersTitle}</span>{' '}
              {t.howToLayersDesc}
            </div>
          </div>
        </div>

        <button
          type="button"
          onClick={onClose}
          className="mt-5 w-full py-2.5 rounded-full bg-gradient-to-b from-[#CFA982] to-[#9E734B] text-white font-display font-extrabold text-sm shadow-[0_3px_0_#7B5432] active:translate-y-[1px] transition-all cursor-pointer"
        >
          {t.understood}
        </button>
      </div>
    </div>
  );
}
