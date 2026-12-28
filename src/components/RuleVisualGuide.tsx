import { memo } from 'react';
import { BLOCK_IMG, NUMBERED_BLOCK_IMG, PLAYABLE_BLOCK_IMG } from './GameBoard';
import type { TextureMode } from '../game/storage';
import { useLanguage } from '../game/LanguageContext';

interface RuleVisualGuideProps {
  textureMode?: TextureMode;
}

interface RuleItem {
  value: number;
  tilePx: number;
  fruitPx: number;
  cardClass: string;
}

const RULE_ITEMS: ReadonlyArray<RuleItem> = [
  { value: 1, tilePx: 6.5, fruitPx: 11, cardClass: 'bg-[#C88E5B]/90 border-[#F2C99A]/45' },
  { value: 2, tilePx: 6.5, fruitPx: 11, cardClass: 'bg-[#C88E5B]/90 border-[#F2C99A]/45' },
  { value: 3, tilePx: 6, fruitPx: 10.5, cardClass: 'bg-[#C88E5B]/90 border-[#F2C99A]/45' },
  { value: 4, tilePx: 5.5, fruitPx: 9.5, cardClass: 'bg-[#C88E5B]/90 border-[#F2C99A]/45' },
  { value: 5, tilePx: 5, fruitPx: 9, cardClass: 'bg-[#C88E5B]/90 border-[#F2C99A]/45' },
  { value: 6, tilePx: 4.5, fruitPx: 8.5, cardClass: 'bg-[#C88E5B]/90 border-[#F2C99A]/45' },
];

export const RuleVisualGuide = memo(function RuleVisualGuide({
  textureMode = 'classic',
}: RuleVisualGuideProps) {
  const { t } = useLanguage();
  const iconMap = textureMode === 'numbered' ? NUMBERED_BLOCK_IMG : BLOCK_IMG;

  return (
    <section
      aria-label={t.ruleGuideAria}
      className="w-full rounded-[20px] bg-[#5C3428] border-[3px] border-[#E0AA78]/70 shadow-[0_8px_22px_rgba(92,52,40,0.24),inset_0_1px_0_rgba(255,228,196,0.2)] px-2 py-1.5"
    >
      <div className="grid grid-cols-6 gap-1.5">
        {RULE_ITEMS.map((item) => {
          const countArr = Array.from({ length: item.value }, (_, idx) => idx);
          const colorName = t.colorNames[item.value] ?? '';
          return (
            <div
              key={item.value}
              aria-label={t.ruleItemAria(colorName, item.value)}
              className={`flex items-center justify-center rounded-xl border px-1 py-1 h-[44px] overflow-hidden shadow-[inset_0_2px_5px_rgba(70,34,18,0.28)] ${item.cardClass}`}
            >
              <div aria-hidden="true" className="inline-flex flex-col items-start gap-[1px]">
                <div className="inline-flex items-center gap-[1px]">
                  <img
                    src={iconMap[item.value]}
                    alt=""
                    decoding="async"
                    draggable={false}
                    style={{ width: `${item.fruitPx}px`, height: `${item.fruitPx}px` }}
                    className="object-contain select-none shrink-0"
                  />
                  {countArr.map((idx) => (
                    <img
                      key={`h-${idx}`}
                      src={PLAYABLE_BLOCK_IMG.blackCracked}
                      alt=""
                      decoding="async"
                      draggable={false}
                      style={{ width: `${item.tilePx}px`, height: `${item.tilePx}px` }}
                      className="object-contain select-none shrink-0"
                    />
                  ))}
                </div>
                <div
                  className="inline-flex flex-col items-center gap-[1px]"
                  style={{ width: `${item.fruitPx}px` }}
                >
                  {countArr.map((idx) => (
                    <img
                      key={`v-${idx}`}
                      src={PLAYABLE_BLOCK_IMG.blackCracked}
                      alt=""
                      decoding="async"
                      draggable={false}
                      style={{ width: `${item.tilePx}px`, height: `${item.tilePx}px` }}
                      className="object-contain select-none shrink-0"
                    />
                  ))}
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
});
