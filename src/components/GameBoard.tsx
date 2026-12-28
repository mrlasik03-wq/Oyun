import {
  memo,
  useState,
  useMemo,
  useEffect,
  useCallback,
  useRef,
  type CSSProperties,
  type PointerEvent as ReactPointerEvent,
} from 'react';
import type { Cell, ToolMode } from '../game/puzzle';
import { getClueProgress } from '../game/puzzle';
import type { TextureMode } from '../game/storage';
import { useLanguage } from '../game/LanguageContext';

export const CASCADE_STEP_MS = 36;
export const CASCADE_ANIM_MS = 300;

interface GameBoardProps {
  puzzleId?: string;
  cells: Cell[][];
  nextLayerCells?: Cell[][] | null;
  toolMode: ToolMode;
  textureMode?: TextureMode;
  combo: number;
  disabled: boolean;
  layerIndex?: number;
  totalLayers?: number;
  layerTransition?: 'idle' | 'dropping' | 'entering' | 'revealing';
  layerClearing?: boolean;
  introActive?: boolean;
  lastErrorCell: { row: number; col: number; nonce: number } | null;
  lastFilledCell: { row: number; col: number; nonce: number } | null;
  lastHintCell: { row: number; col: number; nonce: number } | null;
  lastHeartBreakNonce: number;
  onCellPrimaryClick: (row: number, col: number) => void;
  onCellFlagToggle: (row: number, col: number) => void;
}

interface SparkleRay {
  id: number;
  angle: number;
  dist: number;
  length: number;
}

interface SparkleParticle {
  id: number;
  angle: number;
  dist: number;
  size: number;
  color: string;
}

interface SparkleBurst {
  id: number;
  row: number;
  col: number;
  isCombo: boolean;
  rays: SparkleRay[];
  particles: SparkleParticle[];
}

export const CLUE_SHATTER_FRAMES: Record<number, readonly [string]> = {
  1: ['/assets/blocks/shatter/blue-sheet.png'],
  2: ['/assets/blocks/shatter/green-sheet.png'],
  3: ['/assets/blocks/shatter/red-sheet.png'],
  4: ['/assets/blocks/shatter/purple-sheet.png'],
  5: ['/assets/blocks/shatter/orange-sheet.png'],
  6: ['/assets/blocks/shatter/yellow-sheet.png'],
};

export const WHITE_SHATTER_FRAMES: readonly [string] = ['/assets/blocks/shatter/white-sheet.png'];
export const DARK_SHATTER_FRAMES: readonly [string] = ['/assets/blocks/shatter/dark-sheet.png'];
export const WAFFLE_SHATTER_FRAMES: readonly [string] = ['/assets/waffle-shatter-sheet.png'];

const ALL_SHATTER_SHEET_URLS: string[] = [
  ...DARK_SHATTER_FRAMES,
  ...WHITE_SHATTER_FRAMES,
  ...Object.values(CLUE_SHATTER_FRAMES).flat(),
  ...WAFFLE_SHATTER_FRAMES,
];
const PRELOADED_IMAGE_CACHE: HTMLImageElement[] = [];
let hasPreloadedCoreAssets = false;

function preloadImageUrls(urls: readonly string[]): void {
  if (typeof Image === 'undefined') return;
  for (const url of urls) {
    const img = new Image();
    img.decoding = 'async';
    img.src = url;
    img.decode?.().catch(() => {});
    PRELOADED_IMAGE_CACHE.push(img);
  }
}

const ShatterSprite = memo(function ShatterSprite({
  frames,
  delayMs = 0,
  durationMs = 260,
  zClass = 'z-30',
  sizeClass = 'h-[145%] w-[145%]',
}: {
  frames: readonly string[];
  delayMs?: number;
  durationMs?: number;
  zClass?: string;
  sizeClass?: string;
}) {
  const style = useMemo(() => {
    const vars: Record<string, string> = {
      '--shatter-duration': `${durationMs}ms`,
    };
    if (delayMs > 0) {
      vars['--shatter-delay'] = `${delayMs}ms`;
    }
    return vars as CSSProperties;
  }, [delayMs, durationMs]);

  return (
    <span
      aria-hidden="true"
      className={`pointer-events-none absolute inset-0 overflow-visible [contain:layout_style] ${zClass}`}
    >
      <span
        style={style}
        className={`absolute left-1/2 top-1/2 ${sizeClass} overflow-hidden select-none animate-shatter-motion`}
      >
        <img
          src={frames[0]}
          alt=""
          style={style}
          decoding="sync"
          draggable={false}
          className="block h-full w-[400%] max-w-none select-none animate-shatter-strip"
        />
      </span>
    </span>
  );
});

const WAFFLE_BASE_IMG = '/assets/waffle-base.jpg';

const NextLayerUnderlay = memo(function NextLayerUnderlay({
  nextLayerCells,
  textureMode,
}: {
  nextLayerCells: Cell[][];
  textureMode: TextureMode;
}) {
  const underSize = nextLayerCells.length;
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 grid bg-[#D99E5B] rounded-[8px] z-0 transform-gpu"
      style={{
        gridTemplateColumns: `repeat(${underSize}, minmax(0, 1fr))`,
        gridTemplateRows: `repeat(${underSize}, minmax(0, 1fr))`,
        gap: '1px',
        backgroundImage: `url('${WAFFLE_BASE_IMG}')`,
        backgroundSize: 'cover',
        backgroundPosition: 'center',
      }}
    >
      {nextLayerCells.map((row, r) =>
        row.map((nc, c) => {
          const underSrc =
            nc.kind === 'clue'
              ? (textureMode === 'numbered' ? NUMBERED_BLOCK_IMG[nc.clueValue] : BLOCK_IMG[nc.clueValue]) ||
                BLOCK_IMG[1]
              : PLAYABLE_BLOCK_IMG.black;
          return (
            <span
              key={`under-${r},${c}`}
              className="relative flex items-center justify-center p-0"
            >
              <img
                src={underSrc}
                alt=""
                decoding="async"
                draggable={false}
                className="h-full w-full object-contain select-none"
              />
            </span>
          );
        })
      )}
    </div>
  );
});

function createSparkleBurst(id: number, row: number, col: number, isCombo: boolean): SparkleBurst {
  const rayCount = isCombo ? 4 : 3;
  const rays: SparkleRay[] = [];
  for (let i = 0; i < rayCount; i++) {
    const angle = (360 / rayCount) * i;
    rays.push({
      id: i,
      angle,
      dist: 22,
      length: 10,
    });
  }

  const particleCount = isCombo ? 6 : 4;
  const particles: SparkleParticle[] = [];
  const palette = ['#FFF4D1', '#FFE066', '#FFB703', '#FFFFFF'];
  for (let i = 0; i < particleCount; i++) {
    const angle = (360 / particleCount) * i + 45;
    particles.push({
      id: i,
      angle,
      dist: 16 + (i % 2) * 8,
      size: 3.5,
      color: palette[i % palette.length],
    });
  }

  return { id, row, col, isCombo, rays, particles };
}

export const BLOCK_IMG: Record<number, string> = {
  1: '/assets/blocks/blue.png',
  2: '/assets/blocks/green.png',
  3: '/assets/blocks/red.png',
  4: '/assets/blocks/purple.png',
  5: '/assets/blocks/orange.png',
  6: '/assets/blocks/yellow.png',
};

export const NUMBERED_BLOCK_IMG: Record<number, string> = {
  1: '/assets/blocks/blue-numbered.png',
  2: '/assets/blocks/green-numbered.png',
  3: '/assets/blocks/red-numbered.png',
  4: '/assets/blocks/purple-numbered.png',
  5: '/assets/blocks/orange-numbered.png',
  6: '/assets/blocks/yellow-numbered.png',
};

export const CRACKED_BLOCK_IMG: Record<number, string> = {
  1: '/assets/blocks/blue-cracked.png',
  2: '/assets/blocks/green-cracked.png',
  3: '/assets/blocks/red-cracked.png',
  4: '/assets/blocks/purple-cracked.png',
  5: '/assets/blocks/orange-cracked.png',
  6: '/assets/blocks/yellow-cracked.png',
};

export const CLASSIC_CRACKED_BLOCK_IMG: Record<number, string> = {
  1: '/assets/blocks/blue-classic-cracked.png',
  2: '/assets/blocks/green-classic-cracked.png',
  3: '/assets/blocks/red-classic-cracked.png',
  4: '/assets/blocks/purple-classic-cracked.png?v=2',
  5: '/assets/blocks/orange-classic-cracked.png?v=2',
  6: '/assets/blocks/yellow-classic-cracked.png?v=2',
};

export const PLAYABLE_BLOCK_IMG = {
  white: '/assets/blocks/white.png',
  whiteCracked: '/assets/blocks/white-cracked.png',
  black: '/assets/blocks/black.png',
  blackCracked: '/assets/blocks/black-cracked.png',
};

const CAKE_LAYER_THEMES: ReadonlyArray<{ bg: string; border: string; slotBg: string; slotInner: string }> = [
  {
    bg: 'bg-[#F8DCE3]',
    border: 'border-[#EBBBC7]',
    slotBg: 'bg-gradient-to-br from-[#FDEBF0] to-[#F4CBD6]',
    slotInner: 'border-[#EAB6C4]/70',
  },
  {
    bg: 'bg-[#EFE0CF]',
    border: 'border-[#D9C0A6]',
    slotBg: 'bg-gradient-to-br from-[#FBF2E6] to-[#E9D4BC]',
    slotInner: 'border-[#D5B99C]/70',
  },
  {
    bg: 'bg-[#E3F1DC]',
    border: 'border-[#C5DCBA]',
    slotBg: 'bg-gradient-to-br from-[#F1FAEC] to-[#D8EAC9]',
    slotInner: 'border-[#BED8B2]/70',
  },
  {
    bg: 'bg-[#E8DDF6]',
    border: 'border-[#CFC0E8]',
    slotBg: 'bg-gradient-to-br from-[#F4EEFC] to-[#DED0F0]',
    slotInner: 'border-[#C7B6E2]/70',
  },
];

interface ClueCellProps {
  row: number;
  col: number;
  clueValue: number;
  rowFilled: number;
  colFilled: number;
  target: number;
  isSatisfied: boolean;
  isActiveClue: boolean;
  layerClearing: boolean;
  cascadeDelayMs?: number;
  textureMode: TextureMode;
  onClueToggle: (row: number, col: number) => void;
  onClueHoverStart: (row: number, col: number) => void;
  onClueHoverEnd: (row: number, col: number) => void;
}

const ClueCell = memo(function ClueCell({
  row,
  col,
  clueValue,
  rowFilled,
  colFilled,
  target,
  isSatisfied,
  isActiveClue,
  layerClearing,
  cascadeDelayMs,
  textureMode,
  onClueToggle,
  onClueHoverStart,
  onClueHoverEnd,
}: ClueCellProps) {
  const { t } = useLanguage();
  const blockName = t.blockNames[clueValue] ?? t.blockNames[1];
  const isNumberedMode = textureMode === 'numbered';
  const blockSrc = isNumberedMode
    ? (isSatisfied ? CRACKED_BLOCK_IMG[clueValue] : NUMBERED_BLOCK_IMG[clueValue]) ||
      BLOCK_IMG[clueValue] ||
      BLOCK_IMG[1]
    : (isSatisfied ? CLASSIC_CRACKED_BLOCK_IMG[clueValue] : BLOCK_IMG[clueValue]) ||
      BLOCK_IMG[clueValue] ||
      BLOCK_IMG[1];
  const shatterFrames = CLUE_SHATTER_FRAMES[clueValue] ?? CLUE_SHATTER_FRAMES[1];
  const cascadeStyle =
    cascadeDelayMs !== undefined
      ? ({ '--cascade-delay': `${cascadeDelayMs}ms` } as CSSProperties)
      : undefined;

  return (
    <button
      type="button"
      style={cascadeStyle}
      onClick={(e) => {
        e.stopPropagation();
        onClueToggle(row, col);
      }}
      onPointerEnter={(e) => {
        if (e.pointerType === 'mouse') onClueHoverStart(row, col);
      }}
      onPointerLeave={(e) => {
        if (e.pointerType === 'mouse') onClueHoverEnd(row, col);
      }}
      onFocus={() => onClueHoverStart(row, col)}
      onBlur={() => onClueHoverEnd(row, col)}
      onContextMenu={(e) => e.preventDefault()}
      data-row={row}
      data-col={col}
      data-kind="clue"
      data-clue-value={clueValue}
      data-satisfied={isSatisfied ? 'true' : 'false'}
      data-cracked={isSatisfied ? 'true' : 'false'}
      data-highlighted={isActiveClue ? 'true' : 'false'}
      aria-label={t.clueAria(
        row,
        col,
        blockName,
        clueValue,
        Math.max(0, target - rowFilled),
        Math.max(0, target - colFilled),
        (rowFilled > 0 || colFilled > 0) && !isSatisfied,
        isSatisfied
      )}
      className={`relative flex items-center justify-center p-0 bg-transparent cursor-pointer [contain:layout_style] transition-transform duration-150 focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-white ${
        layerClearing ? 'z-30' : isActiveClue ? 'z-[18] scale-[1.04]' : ''
      } ${cascadeDelayMs !== undefined && !layerClearing ? 'animate-block-cascade' : ''}`}
    >
      {layerClearing && (
        <ShatterSprite
          frames={shatterFrames}
          delayMs={Math.min(90, (row + col) * 12)}
          durationMs={520}
          zClass="z-30"
        />
      )}

      {!layerClearing && (
        <img
          src={blockSrc}
          alt={blockName}
          decoding="sync"
          className={`relative h-full w-full object-contain pointer-events-none select-none transition-transform duration-150 ${
            isSatisfied ? 'saturate-[0.82] brightness-[0.96] scale-[0.94]' : ''
          }`}
          draggable={false}
        />
      )}

      {!layerClearing && isActiveClue && (
        <span
          aria-hidden="true"
          className={`pointer-events-none absolute inset-0 rounded-[6px] ring-[2.5px] ring-inset shadow-[0_0_12px_rgba(255,235,150,0.85)] ${
            isSatisfied ? 'ring-[#C9FFBE]' : 'ring-[#FFFDF2]'
          }`}
        />
      )}
    </button>
  );
});

interface PlayableCellProps {
  row: number;
  col: number;
  playerState: Cell['playerState'];
  autoFlagged: boolean;
  solutionFilled: boolean;
  isRecentError: boolean;
  isRecentHint: boolean;
  fillShatterNonce: number | undefined;
  errorShatterNonce: number | undefined;
  layerClearing: boolean;
  hasNextLayer: boolean;
  cascadeDelayMs?: number;
  disabled: boolean;
  toolMode: ToolMode;
  onCellPrimaryClick: (row: number, col: number) => void;
  onCellFlagToggle: (row: number, col: number) => void;
}

const PlayableCell = memo(function PlayableCell({
  row,
  col,
  playerState,
  autoFlagged,
  solutionFilled,
  isRecentError,
  isRecentHint,
  fillShatterNonce,
  errorShatterNonce,
  layerClearing,
  hasNextLayer,
  cascadeDelayMs,
  disabled,
  toolMode,
  onCellPrimaryClick,
  onCellFlagToggle,
}: PlayableCellProps) {
  const { t } = useLanguage();
  const stateLabel =
    playerState === 'filled'
      ? t.cellFilled
      : playerState === 'flagged'
        ? t.cellFlagged
        : playerState === 'wrong'
          ? t.cellWrong
          : t.cellEmpty;

  const cursorClass =
    disabled || playerState === 'filled' || playerState === 'wrong'
      ? 'cursor-default'
      : toolMode === 'flag'
        ? 'cursor-cell'
        : 'cursor-pointer';

  const isFilled = playerState === 'filled';
  const isWrong = playerState === 'wrong';
  const isFlagged = playerState === 'flagged';
  const isWrongShattering = isWrong && errorShatterNonce !== undefined && !layerClearing;
  const isFillShattering = isFilled && fillShatterNonce !== undefined;
  const isClearedHole = isFilled;
  const isLayerDarkShattering = layerClearing && !isClearedHole;
  const cascadeStyle =
    cascadeDelayMs !== undefined
      ? ({ '--cascade-delay': `${cascadeDelayMs}ms` } as CSSProperties)
      : undefined;

  return (
    <button
      type="button"
      style={cascadeStyle}
      disabled={disabled && playerState === 'empty'}
      onClick={(e) => {
        if (e.detail !== 0) return;
        e.currentTarget.blur();
        if (disabled) return;
        if (toolMode === 'flag') {
          onCellFlagToggle(row, col);
        } else {
          onCellPrimaryClick(row, col);
        }
      }}
      onContextMenu={(e) => {
        e.preventDefault();
        if (disabled) return;
        onCellFlagToggle(row, col);
      }}
      data-row={row}
      data-col={col}
      data-kind="playable"
      data-state={playerState}
      data-auto-flagged={autoFlagged ? 'true' : 'false'}
      data-target={solutionFilled ? 'true' : 'false'}
      aria-label={t.playableAria(row, col, stateLabel)}
      className={`relative flex items-center justify-center p-0 bg-transparent [contain:layout_style] transition-transform duration-75 focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[#FFF6EB] ${cursorClass} ${
        isWrongShattering || isFillShattering || isLayerDarkShattering ? 'z-30' : ''
      } ${
        isClearedHole
          ? ''
          : isWrong
            ? isRecentError
              ? 'animate-wrong-impact'
              : ''
            : 'hover:scale-[1.02]'
      } ${cascadeDelayMs !== undefined && !layerClearing ? 'animate-block-cascade' : ''}`}
    >
      {isClearedHole && (!layerClearing || !hasNextLayer) && (
        <span
          aria-hidden="true"
          className={`pointer-events-none absolute inset-[2px] rounded-[7px] bg-[#FFF4DC]/50 shadow-[inset_0_3px_8px_rgba(68,30,8,0.48),inset_0_-1px_0_rgba(255,250,235,0.6)] ${
            isRecentHint
              ? 'ring-[2.5px] ring-inset ring-[#FFD700] shadow-[inset_0_0_12px_rgba(255,215,0,0.55)]'
              : 'ring-1 ring-inset ring-[#6B3814]/45'
          }`}
        >
          {/* Inner molded cavity rim so emptied slot clearly reads as hollow & gone */}
          <span className="absolute inset-[16%] rounded-[4px] border border-[#8A4D1E]/22 bg-[#6E3B16]/[0.07]" />
        </span>
      )}

      {isFillShattering && (!layerClearing || !hasNextLayer) && (
        <span
          key={`clear-ring-${fillShatterNonce}`}
          aria-hidden="true"
          className="pointer-events-none absolute inset-[1px] z-20 rounded-[8px] border-[3px] border-[#FFF5C8] shadow-[0_0_12px_rgba(255,210,70,0.85)] animate-clear-ring"
        />
      )}

      {!isClearedHole && !isLayerDarkShattering && (
        <img
          src={
            isWrong
              ? PLAYABLE_BLOCK_IMG.blackCracked
              : isFlagged
                ? PLAYABLE_BLOCK_IMG.white
                : PLAYABLE_BLOCK_IMG.black
          }
          alt={
            isWrong
              ? t.darkBlockCracked
              : isFlagged
                ? t.whiteBlock
                : t.darkBlock
          }
          decoding="sync"
          className={`h-full w-full object-contain pointer-events-none select-none transition-transform duration-100 ${
            isWrong ? 'saturate-[0.75] brightness-[0.82] scale-[0.95]' : ''
          }`}
          draggable={false}
        />
      )}

      {isWrong && !isLayerDarkShattering && (
        <span
          aria-hidden="true"
          data-testid="wrong-cell-mark"
          className="pointer-events-none absolute inset-[1px] z-20 flex items-center justify-center rounded-[7px] bg-[#D91E36]/36 ring-[2.5px] ring-inset ring-[#FF4757] shadow-[inset_0_0_12px_rgba(255,30,55,0.55)]"
        >
          <svg
            viewBox="0 0 24 24"
            className="h-[58%] w-[58%] drop-shadow-[0_2px_3px_rgba(85,0,12,0.85)]"
            fill="none"
          >
            <path
              d="M6.5 6.5L17.5 17.5M17.5 6.5L6.5 17.5"
              stroke="#991B1B"
              strokeWidth="6.2"
              strokeLinecap="round"
            />
            <path
              d="M6.5 6.5L17.5 17.5M17.5 6.5L6.5 17.5"
              stroke="#FFFFFF"
              strokeWidth="3.2"
              strokeLinecap="round"
            />
          </svg>
        </span>
      )}

      {isFillShattering && (
        <ShatterSprite
          key={`fill-shatter-${fillShatterNonce}`}
          frames={DARK_SHATTER_FRAMES}
          durationMs={260}
          sizeClass="h-[155%] w-[155%]"
          zClass="z-30"
        />
      )}

      {isLayerDarkShattering && (
        <ShatterSprite
          frames={isFlagged ? WHITE_SHATTER_FRAMES : DARK_SHATTER_FRAMES}
          delayMs={Math.min(80, (row + col) * 10)}
          durationMs={480}
          zClass="z-30"
        />
      )}
    </button>
  );
});

export const GameBoard = memo(function GameBoard({
  puzzleId,
  cells,
  nextLayerCells = null,
  toolMode,
  textureMode = 'classic',
  combo,
  disabled,
  layerIndex = 0,
  totalLayers = 1,
  layerTransition = 'idle',
  layerClearing = false,
  introActive = false,
  lastErrorCell,
  lastFilledCell,
  lastHintCell,
  lastHeartBreakNonce,
  onCellPrimaryClick,
  onCellFlagToggle,
}: GameBoardProps) {
  const { t } = useLanguage();
  const [shaking, setShaking] = useState(false);
  const [bursts, setBursts] = useState<SparkleBurst[]>([]);
  const [errorShatters, setErrorShatters] = useState<Map<string, number>>(() => new Map());
  const [fillShatters, setFillShatters] = useState<Map<string, number>>(() => new Map());
  const [hoveredClue, setHoveredClue] = useState<{ row: number; col: number } | null>(null);
  const [pinnedClue, setPinnedClue] = useState<{ row: number; col: number } | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const comboRef = useRef<number>(combo);
  const lastHandledNonceRef = useRef<number>(0);
  const timersRef = useRef<Set<number>>(new Set());
  const dragRef = useRef<{
    active: boolean;
    pointerId: number | null;
    hitKeys: Set<string>;
  }>({ active: false, pointerId: null, hitKeys: new Set() });
  const size = cells.length;

  const handleClueToggle = useCallback((row: number, col: number) => {
    setPinnedClue((prev) => (prev && prev.row === row && prev.col === col ? null : { row, col }));
  }, []);

  const handleClueHoverStart = useCallback((row: number, col: number) => {
    setHoveredClue({ row, col });
  }, []);

  const handleClueHoverEnd = useCallback((row: number, col: number) => {
    setHoveredClue((prev) => (prev && prev.row === row && prev.col === col ? null : prev));
  }, []);

  useEffect(() => {
    if (!pinnedClue) return;
    const handleOutsidePointerDown = (e: PointerEvent) => {
      if (!containerRef.current?.contains(e.target as Node)) {
        setPinnedClue(null);
      }
    };
    window.addEventListener('pointerdown', handleOutsidePointerDown);
    return () => window.removeEventListener('pointerdown', handleOutsidePointerDown);
  }, [pinnedClue]);

  useEffect(() => {
    if (!hasPreloadedCoreAssets) {
      hasPreloadedCoreAssets = true;
      preloadImageUrls([
        ...ALL_SHATTER_SHEET_URLS,
        WAFFLE_BASE_IMG,
        PLAYABLE_BLOCK_IMG.black,
        PLAYABLE_BLOCK_IMG.white,
        PLAYABLE_BLOCK_IMG.blackCracked,
      ]);
    }
  }, []);

  useEffect(() => {
    const endDrag = (e: PointerEvent) => {
      if (dragRef.current.pointerId === null || dragRef.current.pointerId === e.pointerId) {
        dragRef.current.active = false;
        dragRef.current.pointerId = null;
        dragRef.current.hitKeys.clear();
      }
    };
    window.addEventListener('pointerup', endDrag);
    window.addEventListener('pointercancel', endDrag);
    return () => {
      window.removeEventListener('pointerup', endDrag);
      window.removeEventListener('pointercancel', endDrag);
    };
  }, []);

  useEffect(() => {
    if (disabled) {
      dragRef.current.active = false;
      dragRef.current.pointerId = null;
      dragRef.current.hitKeys.clear();
      setHoveredClue(null);
      setPinnedClue(null);
    }
  }, [disabled]);

  useEffect(() => {
    dragRef.current.active = false;
    dragRef.current.pointerId = null;
    dragRef.current.hitKeys.clear();
    setErrorShatters(new Map());
    setFillShatters(new Map());
    setBursts([]);
    setHoveredClue(null);
    setPinnedClue(null);
  }, [puzzleId]);

  useEffect(() => {
    comboRef.current = combo;
  }, [combo]);

  useEffect(() => {
    const activeTimers = timersRef.current;
    return () => {
      activeTimers.forEach((timerId) => window.clearTimeout(timerId));
      activeTimers.clear();
    };
  }, []);

  useEffect(() => {
    if (lastHeartBreakNonce <= 0) return;
    setShaking(true);
    const id = window.setTimeout(() => setShaking(false), 340);
    return () => window.clearTimeout(id);
  }, [lastHeartBreakNonce]);

  useEffect(() => {
    if (!lastErrorCell) return;
    const key = `${lastErrorCell.row},${lastErrorCell.col}`;
    const nonce = lastErrorCell.nonce;
    setErrorShatters((prev) => {
      const next = new Map(prev);
      next.set(key, nonce);
      return next;
    });
    const timerId = window.setTimeout(() => {
      timersRef.current.delete(timerId);
      setErrorShatters((prev) => {
        if (prev.get(key) !== nonce) return prev;
        const next = new Map(prev);
        next.delete(key);
        return next;
      });
    }, 650);
    timersRef.current.add(timerId);
  }, [lastErrorCell]);

  useEffect(() => {
    if (!lastFilledCell) {
      lastHandledNonceRef.current = 0;
      setBursts([]);
      setFillShatters(new Map());
      return;
    }
    if (lastFilledCell.nonce === lastHandledNonceRef.current) return;
    lastHandledNonceRef.current = lastFilledCell.nonce;
    const fillKey = `${lastFilledCell.row},${lastFilledCell.col}`;
    const fillNonce = lastFilledCell.nonce;
    setFillShatters((prev) => {
      const next = new Map(prev);
      next.set(fillKey, fillNonce);
      while (next.size > 6) {
        const oldestKey = next.keys().next().value;
        if (oldestKey === undefined) break;
        next.delete(oldestKey);
      }
      return next;
    });
    const shatterTimerId = window.setTimeout(() => {
      timersRef.current.delete(shatterTimerId);
      setFillShatters((prev) => {
        if (prev.get(fillKey) !== fillNonce) return prev;
        const next = new Map(prev);
        next.delete(fillKey);
        return next;
      });
    }, 280);
    timersRef.current.add(shatterTimerId);
    const burst = createSparkleBurst(
      lastFilledCell.nonce,
      lastFilledCell.row,
      lastFilledCell.col,
      comboRef.current >= 3
    );
    setBursts([burst]);
    const id = window.setTimeout(() => {
      timersRef.current.delete(id);
      setBursts([]);
    }, 250);
    timersRef.current.add(id);
  }, [lastFilledCell]);

  const clueStatuses = useMemo(() => {
    return cells.map((row, r) =>
      row.map((cell, c) => (cell.kind === 'clue' ? getClueProgress(cells, r, c) : null))
    );
  }, [cells]);

  const boardRef = useRef<HTMLDivElement | null>(null);
  const boardRectRef = useRef<DOMRect | null>(null);

  useEffect(() => {
    const invalidateRect = () => {
      boardRectRef.current = null;
    };
    window.addEventListener('resize', invalidateRect);
    window.addEventListener('scroll', invalidateRect, true);
    return () => {
      window.removeEventListener('resize', invalidateRect);
      window.removeEventListener('scroll', invalidateRect, true);
    };
  }, []);

  const getCellFromPoint = (clientX: number, clientY: number): { row: number; col: number } | null => {
    let rect = boardRectRef.current;
    if (!rect && boardRef.current) {
      rect = boardRef.current.getBoundingClientRect();
      boardRectRef.current = rect;
    }
    if (!rect || rect.width <= 0 || rect.height <= 0) return null;
    const x = clientX - rect.left;
    const y = clientY - rect.top;
    if (x < 0 || x >= rect.width || y < 0 || y >= rect.height) return null;
    const col = Math.floor((x / rect.width) * size);
    const row = Math.floor((y / rect.height) * size);
    if (row >= 0 && row < size && col >= 0 && col < size) {
      return { row, col };
    }
    return null;
  };

  const interactWithCoords = (clientX: number, clientY: number) => {
    const coords = getCellFromPoint(clientX, clientY);
    if (!coords) return;
    const { row, col } = coords;

    if (disabled) return;
    const cell = cells[row]?.[col];
    if (!cell || cell.kind !== 'playable') return;

    const key = `${row},${col}`;
    if (dragRef.current.hitKeys.has(key)) return;

    if (toolMode === 'fill' && cell.playerState !== 'empty') return;
    if (toolMode === 'flag' && (cell.playerState === 'filled' || cell.playerState === 'wrong')) return;

    dragRef.current.hitKeys.add(key);
    if (toolMode === 'flag') {
      onCellFlagToggle(row, col);
    } else {
      onCellPrimaryClick(row, col);
    }
  };

  const handleBoardPointerDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (disabled) return;
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    boardRectRef.current = e.currentTarget.getBoundingClientRect();
    const coords = getCellFromPoint(e.clientX, e.clientY);
    if (!coords) return;
    const targetCell = cells[coords.row]?.[coords.col];
    if (!targetCell || targetCell.kind !== 'playable') return;
    dragRef.current = {
      active: true,
      pointerId: e.pointerId,
      hitKeys: new Set(),
    };
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // ignore
    }
    interactWithCoords(e.clientX, e.clientY);
  };

  const handleBoardPointerMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (!dragRef.current.active || dragRef.current.pointerId !== e.pointerId) return;
    interactWithCoords(e.clientX, e.clientY);
  };

  const handleBoardPointerUp = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (dragRef.current.pointerId === e.pointerId) {
      try {
        if (e.currentTarget.hasPointerCapture(e.pointerId)) {
          e.currentTarget.releasePointerCapture(e.pointerId);
        }
      } catch {
        // ignore
      }
      dragRef.current.active = false;
      dragRef.current.pointerId = null;
      dragRef.current.hitKeys.clear();
    }
  };

  const tileGapClass = size >= 7 ? 'gap-0' : 'gap-[1px]';
  const remainingLayers = Math.max(0, totalLayers - layerIndex - 1);
  const peekStackCount = Math.min(3, remainingLayers);

  const hasNextLayer = Boolean(nextLayerCells && nextLayerCells.length > 0);
  const transitionClass =
    layerTransition === 'revealing'
      ? 'animate-layer-reveal'
      : layerTransition === 'entering'
        ? 'animate-layer-enter'
        : '';

  const activeClueCoord =
    !disabled && !layerClearing ? (hoveredClue ?? pinnedClue) : null;
  const activeClueCell =
    activeClueCoord && cells[activeClueCoord.row]?.[activeClueCoord.col]?.kind === 'clue'
      ? cells[activeClueCoord.row][activeClueCoord.col]
      : null;
  const activeClueProgress =
    activeClueCoord && activeClueCell
      ? clueStatuses[activeClueCoord.row]?.[activeClueCoord.col] ?? null
      : null;
  const activeRowRemaining = activeClueProgress
    ? Math.max(0, activeClueProgress.target - activeClueProgress.rowFilled)
    : 0;
  const activeColRemaining = activeClueProgress
    ? Math.max(0, activeClueProgress.target - activeClueProgress.colFilled)
    : 0;
  const activeClueIconSrc = activeClueCell
    ? (textureMode === 'numbered'
        ? NUMBERED_BLOCK_IMG[activeClueCell.clueValue]
        : BLOCK_IMG[activeClueCell.clueValue]) || BLOCK_IMG[1]
    : '';

  return (
    <div
      ref={containerRef}
      className={`relative w-full select-none ${peekStackCount > 0 ? 'pb-1.5' : ''} ${shaking ? 'animate-board-shake' : ''}`}
    >
      {/* Container reserves exact space for the slim waffle rim & top chocolate drip */}
      <div className="relative w-full pt-[5.8%] pb-[3.6%] px-[3.5%]">
        {/* Stacked cake-layer trays peeking beneath the slim waffle frame */}
        {Array.from({ length: peekStackCount }).map((_, idx) => {
          const depth = peekStackCount - idx;
          const theme = CAKE_LAYER_THEMES[(layerIndex + depth) % CAKE_LAYER_THEMES.length];
          const sidePct = 3.5 + depth * 1.3;
          const translateY = depth * 4;
          return (
            <div
              key={`cake-layer-peek-${depth}`}
              aria-hidden="true"
              className={`pointer-events-none absolute top-[6.8%] bottom-[3.6%] rounded-[16px] border-2 ${theme.bg} ${theme.border} shadow-[0_6px_14px_rgba(110,60,50,0.12)] transition-all duration-300`}
              style={{
                left: `${sidePct}%`,
                right: `${sidePct}%`,
                transform: `translateY(${translateY}px)`,
              }}
            />
          );
        })}

        <div className="relative z-10 aspect-square w-full rounded-[10px]">
          {/* Exact-fit slim waffle frame aligned to opening (19,30)-(521,528) inside 540x546 */}
          <img
            src="/assets/waffle-frame-slim.png"
            alt=""
            aria-hidden="true"
            decoding="sync"
            draggable={false}
            className="pointer-events-none select-none absolute z-20 max-w-none drop-shadow-[0_12px_22px_rgba(92,52,40,0.26)] transform-gpu"
            style={{
              left: '-3.57%',
              top: '-5.8%',
              width: '107.14%',
              height: '109.2%',
            }}
          />

          {/* Compact floating remaining-count badge when a clue is hovered or pinned */}
          {activeClueCoord && activeClueCell && activeClueProgress && (
            <div
              role="status"
              aria-live="polite"
              data-testid="clue-remaining-badge"
              className="pointer-events-none absolute -top-[9.5%] left-1/2 -translate-x-1/2 z-30 inline-flex items-center gap-2 rounded-full bg-[#4B2B20]/95 border border-[#EBC59B]/80 px-3 py-1 shadow-[0_6px_16px_rgba(65,35,24,0.38)] text-xs font-extrabold tabular-nums text-[#FFF8EE] whitespace-nowrap"
            >
              <img
                src={activeClueIconSrc}
                alt=""
                className="h-4 w-4 object-contain shrink-0"
                draggable={false}
              />
              <span
                className={
                  activeClueProgress.rowSatisfied ? 'text-[#9DF28A]' : 'text-[#FFF3C4]'
                }
              >
                ↔ {activeRowRemaining}
                {activeClueProgress.rowSatisfied ? ' ✓' : ''}
              </span>
              <span className="h-3 w-px bg-[#FFF8EE]/25" aria-hidden="true" />
              <span
                className={
                  activeClueProgress.colSatisfied ? 'text-[#9DF28A]' : 'text-[#FFF3C4]'
                }
              >
                ↕ {activeColRemaining}
                {activeClueProgress.colSatisfied ? ' ✓' : ''}
              </span>
            </div>
          )}

          {layerClearing && hasNextLayer && nextLayerCells && (
            <NextLayerUnderlay
              nextLayerCells={nextLayerCells}
              textureMode={textureMode}
            />
          )}

          {layerClearing && hasNextLayer && (
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 z-[5] overflow-hidden rounded-[8px]"
            >
              <ShatterSprite
                frames={WAFFLE_SHATTER_FRAMES}
                delayMs={0}
                durationMs={540}
                zClass="z-[5]"
                sizeClass="h-[111%] w-[111%]"
              />
            </div>
          )}

          <div
            ref={boardRef}
            className={`relative z-10 grid ${tileGapClass} ${
              layerClearing && hasNextLayer ? 'bg-transparent' : 'bg-[#D99E5B] rounded-[8px]'
            } aspect-square w-full touch-none transform-gpu ${transitionClass}`}
            style={{
              gridTemplateColumns: `repeat(${size}, minmax(0, 1fr))`,
              gridTemplateRows: `repeat(${size}, minmax(0, 1fr))`,
              ...(layerClearing && hasNextLayer
                ? {}
                : {
                    backgroundImage: `url('${WAFFLE_BASE_IMG}')`,
                    backgroundSize: 'cover',
                    backgroundPosition: 'center',
                  }),
            }}
            role="grid"
            aria-label={t.boardAria(size)}
            data-testid="puzzle-board"
            onPointerDown={handleBoardPointerDown}
            onPointerMove={handleBoardPointerMove}
            onPointerUp={handleBoardPointerUp}
            onPointerCancel={handleBoardPointerUp}
            onDragStart={(e) => e.preventDefault()}
          >
            {cells.map((row, r) =>
              row.map((cell, c) => {
                const key = `${r},${c}`;
                // Diagonal wave starting from top-right corner (0, size - 1) toward bottom-left
                const cascadeDelayMs = introActive ? (r + (size - 1 - c)) * CASCADE_STEP_MS : undefined;
                if (cell.kind === 'clue') {
                  const clueProgress = clueStatuses[r][c];
                  return (
                    <ClueCell
                      key={`${puzzleId ?? 'p'}-${key}`}
                      row={r}
                      col={c}
                      clueValue={cell.clueValue}
                      rowFilled={clueProgress?.rowFilled ?? 0}
                      colFilled={clueProgress?.colFilled ?? 0}
                      target={clueProgress?.target ?? cell.clueValue}
                      isSatisfied={Boolean(clueProgress?.isSatisfied)}
                      isActiveClue={Boolean(
                        activeClueCoord && activeClueCoord.row === r && activeClueCoord.col === c
                      )}
                      layerClearing={layerClearing}
                      cascadeDelayMs={cascadeDelayMs}
                      textureMode={textureMode}
                      onClueToggle={handleClueToggle}
                      onClueHoverStart={handleClueHoverStart}
                      onClueHoverEnd={handleClueHoverEnd}
                    />
                  );
                }

                const isRecentError =
                  lastErrorCell?.row === r && lastErrorCell?.col === c && cell.playerState === 'wrong';
                const isRecentHint =
                  lastHintCell?.row === r && lastHintCell?.col === c && cell.playerState === 'filled';

                return (
                  <PlayableCell
                    key={`${puzzleId ?? 'p'}-${key}`}
                    row={r}
                    col={c}
                    playerState={cell.playerState}
                    autoFlagged={Boolean(cell.autoFlagged)}
                    solutionFilled={cell.solutionFilled}
                    isRecentError={isRecentError}
                    isRecentHint={isRecentHint}
                    fillShatterNonce={fillShatters.get(key)}
                    errorShatterNonce={errorShatters.get(key)}
                    layerClearing={layerClearing}
                    hasNextLayer={hasNextLayer}
                    cascadeDelayMs={cascadeDelayMs}
                    disabled={disabled}
                    toolMode={toolMode}
                    onCellPrimaryClick={onCellPrimaryClick}
                    onCellFlagToggle={onCellFlagToggle}
                  />
                );
              })
            )}
          </div>

          {/* Crisp row & column crosshair highlight bands for the hovered/pinned clue */}
          {activeClueCoord && activeClueProgress && (
            <div
              aria-hidden="true"
              data-testid="clue-cross-guide"
              className="pointer-events-none absolute inset-0 z-[15] overflow-hidden rounded-[8px]"
            >
              <div
                className={`absolute left-0 right-0 transition-[background-color,border-color] duration-150 ${
                  activeClueProgress.rowSatisfied
                    ? 'bg-[#98EE85]/22 border-y-2 border-[#C2FFB5]/95 shadow-[inset_0_0_12px_rgba(120,225,100,0.28)]'
                    : 'bg-[#FFE99C]/20 border-y-2 border-[#FFF5CC]/95 shadow-[inset_0_0_12px_rgba(255,220,115,0.28)]'
                }`}
                style={{
                  top: `${(activeClueCoord.row / size) * 100}%`,
                  height: `${100 / size}%`,
                }}
              />
              <div
                className={`absolute top-0 bottom-0 transition-[background-color,border-color] duration-150 ${
                  activeClueProgress.colSatisfied
                    ? 'bg-[#98EE85]/22 border-x-2 border-[#C2FFB5]/95 shadow-[inset_0_0_12px_rgba(120,225,100,0.28)]'
                    : 'bg-[#FFE99C]/20 border-x-2 border-[#FFF5CC]/95 shadow-[inset_0_0_12px_rgba(255,220,115,0.28)]'
                }`}
                style={{
                  left: `${(activeClueCoord.col / size) * 100}%`,
                  width: `${100 / size}%`,
                }}
              />
            </div>
          )}
          {/* Brief crimson warning vignette flash around the board when a mistake happens */}
          {shaking && (
            <div
              key={`error-flash-${lastHeartBreakNonce}`}
              aria-hidden="true"
              data-testid="board-error-flash"
              className="pointer-events-none absolute inset-0 z-[25] rounded-[10px] ring-[4px] ring-inset ring-[#FF3B4E]/90 shadow-[inset_0_0_28px_rgba(220,24,48,0.55)] animate-board-error-flash"
            />
          )}

          {/* Floating -1 heart callouts rendered above board and slim waffle frame */}
          {errorShatters.size > 0 && (
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 z-40 overflow-visible"
            >
              {Array.from(errorShatters.entries()).map(([key, nonce]) => {
                const [rStr, cStr] = key.split(',');
                const r = Number(rStr);
                const c = Number(cStr);
                if (!Number.isFinite(r) || !Number.isFinite(c)) return null;
                return (
                  <span
                    key={`wrong-float-${key}-${nonce}`}
                    data-testid="wrong-float-badge"
                    className="pointer-events-none absolute inline-flex items-center gap-0.5 rounded-full bg-[#D92038] border border-white/90 px-2 py-0.5 text-xs font-extrabold leading-none text-white shadow-[0_6px_14px_rgba(140,12,28,0.6)] whitespace-nowrap animate-error-float"
                    style={{
                      left: `${((c + 0.5) / size) * 100}%`,
                      top: `${(r / size) * 100}%`,
                    }}
                  >
                    -1
                    <svg viewBox="0 0 24 24" className="h-3 w-3 fill-white" aria-hidden="true">
                      <path d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z" />
                    </svg>
                  </span>
                );
              })}
            </div>
          )}
        </div>

        {/* Lightweight GPU Sparkle Burst */}
        <div
          className="pointer-events-none absolute inset-0 z-20 overflow-visible"
          aria-hidden="true"
          data-testid="sparkle-layer"
        >
          {bursts.map((burst) => {
            const leftPct = ((burst.col + 0.5) / size) * 100;
            const topPct = ((burst.row + 0.5) / size) * 100;
            const bloomSize = burst.isCombo ? 78 : 60;
            return (
              <div
                key={burst.id}
                data-testid="sparkle-burst"
                className="absolute"
                style={{ left: `${leftPct}%`, top: `${topPct}%` }}
              >
                <span
                  className="absolute left-0 top-0 rounded-full animate-sparkle-bloom"
                  style={{
                    width: `${bloomSize}px`,
                    height: `${bloomSize}px`,
                    background:
                      'radial-gradient(circle, rgba(255,255,255,0.92) 0%, rgba(255,215,0,0.58) 45%, rgba(255,165,0,0) 72%)',
                  }}
                />

                {burst.rays.map((ray) => {
                  const style = {
                    width: '3.5px',
                    height: `${ray.length}px`,
                    background: 'linear-gradient(180deg, #FFFFFF 0%, #FFD700 65%, rgba(255,215,0,0) 100%)',
                    borderRadius: '9999px',
                    '--ray-ang': `${ray.angle}deg`,
                    '--ray-dist': `${ray.dist}px`,
                  } as CSSProperties;
                  return (
                    <span
                      key={ray.id}
                      style={style}
                      className="absolute left-0 top-0 animate-sparkle-ray"
                    />
                  );
                })}

                {burst.particles.map((p) => {
                  const style = {
                    width: `${p.size}px`,
                    height: `${p.size}px`,
                    backgroundColor: p.color,
                    borderRadius: '50%',
                    '--p-angle': `${p.angle}deg`,
                    '--p-dist': `${p.dist}px`,
                  } as CSSProperties;
                  return (
                    <span
                      key={p.id}
                      style={style}
                      className="absolute left-0 top-0 animate-sparkle-particle"
                    />
                  );
                })}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
});
