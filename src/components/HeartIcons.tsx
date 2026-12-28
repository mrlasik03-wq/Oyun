import { memo } from 'react';
import { useLanguage } from '../game/LanguageContext';

interface HeartIconsProps {
  hearts: number;
  maxHearts: number;
  breakNonce: number;
}

export const HeartIcons = memo(function HeartIcons({ hearts, maxHearts, breakNonce }: HeartIconsProps) {
  const { t } = useLanguage();

  return (
    <div
      className="flex items-center gap-1.5"
      role="status"
      aria-label={t.heartsAria(hearts, maxHearts)}
      data-testid="hearts-display"
    >
      <div className="flex items-center gap-2">
        {Array.from({ length: maxHearts }, (_, idx) => {
          const isFilled = idx < hearts;
          const justLost = idx === hearts && breakNonce > 0;
          return (
            <div
              key={`${idx}-${justLost ? breakNonce : 's'}`}
              className={`relative flex items-center justify-center transition-transform duration-200 ${
                justLost ? 'animate-heart-break z-10' : ''
              }`}
            >
              <img
                src={isFilled ? '/assets/heart-full.png' : '/assets/heart-broken.png'}
                alt={isFilled ? t.heartFull : t.heartBroken}
                className={`h-8 w-8 sm:h-9 sm:w-9 object-contain select-none pointer-events-none ${
                  isFilled ? '' : 'opacity-95 scale-95'
                }`}
                draggable={false}
              />
            </div>
          );
        })}
      </div>
    </div>
  );
});
