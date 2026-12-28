import { useEffect, useState, memo } from 'react';
import {
  BLOCK_IMG,
  NUMBERED_BLOCK_IMG,
  CRACKED_BLOCK_IMG,
  CLASSIC_CRACKED_BLOCK_IMG,
  CLUE_SHATTER_FRAMES,
  DARK_SHATTER_FRAMES,
  WHITE_SHATTER_FRAMES,
  PLAYABLE_BLOCK_IMG,
  WAFFLE_SHATTER_FRAMES,
} from './GameBoard';
import { useLanguage } from '../game/LanguageContext';

interface LoadingScreenProps {
  target?: 'playing' | 'menu';
  onComplete: () => void;
}

const TOTAL_LOAD_MS = 3400;
const MENU_LOAD_MS = 2000;
const COMPLETE_HOLD_MS = 220;

// Module-level cache prevents garbage collection so decoded textures stay hot in GPU memory
const RETAINED_TEXTURE_CACHE = new Map<string, HTMLImageElement>();

function getAllGameTextureUrls(): string[] {
  return [
    '/assets/background.jpg',
    '/assets/waffle-frame-slim.png',
    '/assets/waffle-base.jpg',
    '/assets/heart-full.png',
    '/assets/heart-empty.png',
    '/assets/btn-hint.png',
    '/assets/btn-reset.png',
    '/assets/win-logo.png',
    PLAYABLE_BLOCK_IMG.black,
    PLAYABLE_BLOCK_IMG.white,
    PLAYABLE_BLOCK_IMG.blackCracked,
    ...Object.values(BLOCK_IMG),
    ...Object.values(NUMBERED_BLOCK_IMG),
    ...Object.values(CLASSIC_CRACKED_BLOCK_IMG),
    ...Object.values(CRACKED_BLOCK_IMG),
    ...DARK_SHATTER_FRAMES,
    ...WHITE_SHATTER_FRAMES,
    ...WAFFLE_SHATTER_FRAMES,
    ...Object.values(CLUE_SHATTER_FRAMES).flat(),
  ];
}

function getMenuTextureUrls(): string[] {
  return [
    '/assets/menu-logo.png',
    '/assets/menu-waffle-small.png',
    '/assets/menu-waffle-strawberry.png',
  ];
}

function preloadAndDecodeUrls(urls: string[]): Promise<void> {
  if (typeof Image === 'undefined') return Promise.resolve();
  const tasks = urls.map((url) => {
    const existing = RETAINED_TEXTURE_CACHE.get(url);
    if (existing && existing.complete && existing.naturalWidth > 0) {
      return existing.decode ? existing.decode().catch(() => {}) : Promise.resolve();
    }
    const img = new Image();
    img.decoding = 'async';
    img.src = url;
    RETAINED_TEXTURE_CACHE.set(url, img);
    return new Promise<void>((resolve) => {
      const done = () => {
        if (img.decode) {
          img.decode().then(() => resolve(), () => resolve());
        } else {
          resolve();
        }
      };
      if (img.complete) {
        done();
      } else {
        img.addEventListener('load', done, { once: true });
        img.addEventListener('error', () => resolve(), { once: true });
      }
    });
  });

  // Never let a transient slow asset stall forever
  const timeoutGuard = new Promise<void>((resolve) => window.setTimeout(resolve, 7500));
  return Promise.race([Promise.all(tasks).then(() => {}), timeoutGuard]);
}

function easeLoadingProgress(t: number): number {
  const clamped = Math.max(0, Math.min(1, t));
  if (clamped < 0.35) {
    const p = clamped / 0.35;
    return 0.38 * (1 - Math.pow(1 - p, 2));
  }
  if (clamped < 0.5) {
    const p = (clamped - 0.35) / 0.15;
    return 0.38 + 0.08 * p;
  }
  if (clamped < 0.78) {
    const p = (clamped - 0.5) / 0.28;
    return 0.46 + 0.32 * (p < 0.5 ? 2 * p * p : 1 - Math.pow(-2 * p + 2, 2) / 2);
  }
  if (clamped < 0.88) {
    const p = (clamped - 0.78) / 0.1;
    return 0.78 + 0.06 * p;
  }
  const p = (clamped - 0.88) / 0.12;
  return 0.84 + 0.16 * (1 - Math.pow(1 - p, 2));
}

export const LoadingScreen = memo(function LoadingScreen({
  target = 'playing',
  onComplete,
}: LoadingScreenProps) {
  const { t } = useLanguage();
  const [progress, setProgress] = useState(0);
  const isReturningToMenu = target === 'menu';
  const loadDurationMs = isReturningToMenu ? MENU_LOAD_MS : TOTAL_LOAD_MS;

  useEffect(() => {
    let assetsReady = false;
    let cancelled = false;
    let rafId = 0;
    let doneTimer = 0;

    preloadAndDecodeUrls(
      isReturningToMenu ? getMenuTextureUrls() : getAllGameTextureUrls()
    ).then(() => {
      assetsReady = true;
    });

    const startTime = performance.now();

    const tick = (now: number) => {
      if (cancelled) return;
      const elapsed = now - startTime;
      const ratio = elapsed / loadDurationMs;
      const easedPct = Math.round(easeLoadingProgress(ratio) * 100);

      if (!assetsReady) {
        // Wait gently at 96% until every texture is decoded into GPU memory
        setProgress(Math.min(96, easedPct));
        rafId = window.requestAnimationFrame(tick);
        return;
      }

      if (ratio < 1) {
        setProgress(Math.min(99, easedPct));
        rafId = window.requestAnimationFrame(tick);
      } else {
        setProgress(100);
        doneTimer = window.setTimeout(() => {
          if (!cancelled) onComplete();
        }, COMPLETE_HOLD_MS);
      }
    };

    rafId = window.requestAnimationFrame(tick);

    return () => {
      cancelled = true;
      window.cancelAnimationFrame(rafId);
      if (doneTimer) window.clearTimeout(doneTimer);
    };
  }, [isReturningToMenu, loadDurationMs, onComplete]);

  return (
    <div
      className="fixed inset-0 z-20 h-[100dvh] w-full overflow-hidden flex flex-col items-center justify-between px-6 py-[clamp(24px,6vh,56px)]"
      style={{
        background:
          'radial-gradient(circle at 50% 24%, #FFFDF9 0%, #FAF2E6 58%, #F2E4D2 100%)',
      }}
      role="status"
      aria-live="polite"
      aria-label={
        isReturningToMenu
          ? t.loadingAriaMenu(progress)
          : t.loadingAriaGame(progress)
      }
      data-testid="loading-screen"
    >
      {/* Top waffle logo */}
      <div className="shrink-0 flex flex-col items-center pt-[clamp(4px,2vh,20px)]">
        <img
          src="/assets/menu-logo.png"
          alt={t.appTitle}
          draggable={false}
          className="h-auto object-contain select-none drop-shadow-[0_8px_16px_rgba(88,48,30,0.16)]"
          style={{ width: 'clamp(210px, 52vw, 310px)', maxHeight: '22dvh' }}
        />
      </div>

      {/* Center floating strawberry waffle + soft ground shadow */}
      <div className="flex flex-col items-center justify-center my-auto select-none">
        <img
          src="/assets/loading-waffle.png"
          alt=""
          aria-hidden="true"
          draggable={false}
          className="h-auto object-contain animate-waffle-float"
          style={{ width: 'clamp(140px, 38vw, 220px)', maxHeight: '26dvh' }}
        />
        <span
          aria-hidden="true"
          className="mt-3 h-3.5 rounded-full bg-[#B59272]/35 blur-[5px] animate-shadow-breathe"
          style={{ width: 'clamp(96px, 26vw, 150px)' }}
        />

        {/* Glossy strawberry-to-peach progress bar */}
        <div className="mt-[clamp(18px,4vh,36px)] w-[clamp(220px,68vw,310px)] flex flex-col items-center gap-3">
          <div className="w-full h-[26px] sm:h-[30px] rounded-full bg-[#F6ECDF] border-2 border-[#EADAC5] p-[3px] shadow-[0_6px_16px_rgba(122,85,66,0.14),inset_0_2px_4px_rgba(122,85,66,0.12)]">
            <div
              className="relative h-full rounded-full transition-[width] duration-100 ease-linear overflow-hidden"
              style={{
                width: `${Math.max(progress > 0 ? 6 : 0, progress)}%`,
                background:
                  'linear-gradient(90deg, #E8384F 0%, #F25A55 56%, #F6944D 100%)',
                boxShadow: 'inset 0 -2px 4px rgba(176,30,48,0.28)',
              }}
            >
              <span
                aria-hidden="true"
                className="pointer-events-none absolute top-[2px] left-1.5 right-1.5 h-[42%] rounded-full bg-gradient-to-b from-white/55 to-white/0"
              />
            </div>
          </div>

          <p
            className="font-display text-base sm:text-lg font-extrabold tracking-wide text-[#4E2D1E] tabular-nums"
            data-testid="loading-percent"
          >
            {t.loadingPercent(progress)}
          </p>
        </div>
      </div>

      {/* Bottom cozy helper copy */}
      <div className="shrink-0 text-center pb-[clamp(2px,1vh,12px)] select-none">
        <p className="font-display text-[11px] sm:text-xs font-bold tracking-[0.08em] text-[#A28570] uppercase leading-relaxed">
          {isReturningToMenu ? (
            <>
              {t.loadingToMenuLine1}
              <br />
              {t.loadingToMenuLine2}
            </>
          ) : (
            <>
              {t.loadingGameLine1}
              <br />
              {t.loadingGameLine2}
            </>
          )}
        </p>
      </div>
    </div>
  );
});
