import { useEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import {
  buildLeaderboardEntries,
  getInitials,
  type LeaderboardBot,
} from '../game/leaderboard';
import { getClipboardPillStyle } from './LeaderboardModal';
import { useLanguage } from '../game/LanguageContext';

export interface RankUpData {
  completedLevel: number;
  earnedChocolates: number;
  beforeChocolates: number;
  afterChocolates: number;
  bots: LeaderboardBot[];
  nonce: number;
}

interface RankUpOverlayProps {
  data: RankUpData | null;
  onFinish: () => void;
}

interface SwirlChoco {
  id: number;
  alt: boolean;
  size: number;
  delayMs: number;
}

interface SwirlCrumb {
  id: number;
  size: number;
  delayMs: number;
  path: string;
}

// Fixed logical swirl stage (292×106)
const SWIRL_MAIN_PATH = 'M 18 82 C 58 6, 114 8, 144 40 C 162 59, 174 54, 186 53';
const SWIRL_UPPER_PATH = 'M 16 70 C 56 2, 110 2, 142 32 C 158 48, 172 47, 186 50';
const SWIRL_LOWER_PATH = 'M 22 92 C 62 18, 116 20, 148 50 C 164 64, 176 60, 186 56';

const MAX_VISUAL_CHOCOS = 14;
const SWIRL_DURATION_MS = 680;
const AUTO_CLOSE_HOLD_MS = 1000;

const TWINKLE_STARS = [
  { x: 48, y: 22, s: 9, delay: '0s' },
  { x: 92, y: 12, s: 12, delay: '0.35s' },
  { x: 132, y: 25, s: 8, delay: '0.7s' },
  { x: 162, y: 38, s: 8, delay: '0.2s' },
  { x: 30, y: 56, s: 7, delay: '0.55s' },
  { x: 70, y: 42, s: 7, delay: '0.9s' },
  { x: 112, y: 32, s: 6.5, delay: '0.15s' },
];

export function RankUpOverlay({ data, onFinish }: RankUpOverlayProps) {
  const { t, fmtNum } = useLanguage();
  const [displayedChocolates, setDisplayedChocolates] = useState(0);
  const [remainingEarned, setRemainingEarned] = useState(0);
  const [popNonce, setPopNonce] = useState(0);
  const [chocos, setChocos] = useState<SwirlChoco[]>([]);
  const [crumbs, setCrumbs] = useState<SwirlCrumb[]>([]);
  const prevRankRef = useRef<number | null>(null);
  const [overtaking, setOvertaking] = useState(false);
  const timersRef = useRef<number[]>([]);

  const clearTimers = () => {
    for (const id of timersRef.current) {
      window.clearTimeout(id);
    }
    timersRef.current = [];
  };

  const summary = useMemo(() => {
    if (!data) return null;
    const before = buildLeaderboardEntries(data.bots, data.beforeChocolates);
    const after = buildLeaderboardEntries(data.bots, data.afterChocolates);
    return {
      beforeRank: before.playerRank,
      afterRank: after.playerRank,
    };
  }, [data]);

  const live = useMemo(() => {
    if (!data) return null;
    return buildLeaderboardEntries(data.bots, displayedChocolates);
  }, [data, displayedChocolates]);

  useEffect(() => {
    if (!live) return;
    if (prevRankRef.current !== null && live.playerRank < prevRankRef.current) {
      // Player overtook a rival! Trigger climbing animation
      setOvertaking(true);
      const tid = window.setTimeout(() => setOvertaking(false), 500);
      timersRef.current.push(tid);
    }
    prevRankRef.current = live.playerRank;
  }, [live?.playerRank]);

  useEffect(() => {
    clearTimers();
    if (!data || !summary) return;

    setDisplayedChocolates(data.beforeChocolates);
    setRemainingEarned(data.earnedChocolates);
    setChocos([]);
    setCrumbs([]);
    setPopNonce(0);
    prevRankRef.current = buildLeaderboardEntries(data.bots, data.beforeChocolates).playerRank;

    const total = Math.max(1, data.earnedChocolates);
    const tokenCount = Math.min(total, MAX_VISUAL_CHOCOS);
    const stepIntervalMs = tokenCount <= 6 ? 185 : tokenCount <= 10 ? 145 : 115;
    const startDelayMs = 160;

    const baseChunk = Math.floor(total / tokenCount);
    const remainder = total % tokenCount;

    const spawnedChocos: SwirlChoco[] = [];
    const spawnedCrumbs: SwirlCrumb[] = [];
    for (let i = 0; i < tokenCount; i++) {
      const delayMs = startDelayMs + i * stepIntervalMs;
      spawnedChocos.push({
        id: i + 1,
        alt: i % 2 === 1,
        size: 28 - (i % 3) * 2,
        delayMs,
      });
      spawnedCrumbs.push({
        id: i + 1,
        size: 4 + (i % 3),
        delayMs: delayMs + 45,
        path: i % 2 === 0 ? SWIRL_UPPER_PATH : SWIRL_LOWER_PATH,
      });
    }
    setChocos(spawnedChocos);
    setCrumbs(spawnedCrumbs);

    let running = data.beforeChocolates;
    let rem = data.earnedChocolates;

    for (let i = 0; i < tokenCount; i++) {
      const addAmount = baseChunk + (i < remainder ? 1 : 0);
      const takeAtMs = startDelayMs + i * stepIntervalMs;
      const landAtMs = takeAtMs + Math.round(SWIRL_DURATION_MS * 0.9);

      const takeTimer = window.setTimeout(() => {
        rem = Math.max(0, rem - addAmount);
        setRemainingEarned(rem);
      }, takeAtMs);
      timersRef.current.push(takeTimer);

      const landTimer = window.setTimeout(() => {
        running = Math.min(data.afterChocolates, running + addAmount);
        setDisplayedChocolates(running);
        setPopNonce((n) => n + 1);
      }, landAtMs);
      timersRef.current.push(landTimer);
    }

    const finishTransferMs =
      startDelayMs + (tokenCount - 1) * stepIntervalMs + SWIRL_DURATION_MS + AUTO_CLOSE_HOLD_MS;
    const closeTimer = window.setTimeout(() => {
      onFinish();
    }, finishTransferMs);
    timersRef.current.push(closeTimer);

    return () => {
      clearTimers();
    };
  }, [data, summary, onFinish]);

  if (!data || !summary || !live) return null;

  const playerIdx = live.entries.findIndex((e) => e.isPlayer);
  const startIdx = Math.max(0, Math.min(live.entries.length - 3, playerIdx - 1));
  const windowRows = live.entries.slice(startIdx, startIdx + 3);

  const nextAbove = playerIdx > 0 ? live.entries[playerIdx - 1] : null;
  const barPct = nextAbove
    ? Math.max(5, Math.min(100, nextAbove.chocolates > 0 ? (displayedChocolates / nextAbove.chocolates) * 100 : 100))
    : 100;

  return (
    <div
      className="fixed inset-0 z-30 flex items-center justify-center p-2 sm:p-4 bg-[#462A1E]/48"
      role="status"
      aria-live="polite"
      data-testid="rank-up-overlay"
      onClick={onFinish}
    >
      {/* Exact hand-drawn clipboard frame */}
      <div
        className="relative aspect-[676/916] select-none animate-overlay-in drop-shadow-[0_24px_48px_rgba(68,36,20,0.45)]"
        style={{
          width: 'min(94vw, 420px, calc(90dvh * 676 / 916))',
        }}
        onClick={(e) => e.stopPropagation()}
      >
        <img
          src="/assets/leaderboard-clipboard.png"
          alt=""
          aria-hidden="true"
          draggable={false}
          className="pointer-events-none absolute inset-0 h-full w-full object-contain"
        />

        {/* Title centered inside the embossed wooden header plaque */}
        <div className="pointer-events-none absolute top-[11.2%] left-[24%] right-[24%] h-[7.2%] flex items-center justify-center">
          <h2 className="font-display text-[clamp(12px,3.6vw,18px)] font-extrabold tracking-[0.04em] text-[#FFF6DE] drop-shadow-[0_2px_0_rgba(72,32,12,0.75)] leading-none text-center whitespace-nowrap">
            {summary.beforeRank > live.playerRank ? t.rankUpTitle : t.levelCompleteTitle}
          </h2>
        </div>

        {/* Parchment interior opening */}
        <div className="absolute top-[24.2%] bottom-[8.2%] left-[9.5%] right-[9.5%] flex flex-col min-h-0 text-[#583B2E]">
          {/* Level & Live Rank Summary Strip (No green badges, pure real-time ladder climbing) */}
          <div className="shrink-0 flex items-center justify-between gap-1.5 rounded-full bg-gradient-to-b from-[#FFF1CC] to-[#F6DCA0] border border-[#DFB668] shadow-[inset_0_1.5px_0_rgba(255,253,238,0.85),0_2px_0_rgba(196,144,64,0.3)] px-3 py-1.5 mb-2">
            <div className="flex items-center gap-1.5 min-w-0">
              <span className="font-display text-[12px] sm:text-[13px] font-extrabold uppercase tracking-wide text-[#7C481A] whitespace-nowrap">
                {t.levelLabel(fmtNum(data.completedLevel))}
              </span>
              <span className="h-3 w-px bg-[#DFB668]/60" aria-hidden="true" />
              <div className="flex items-center gap-1">
                <span
                  className={`font-display text-[14px] sm:text-[15px] font-extrabold text-[#522E0D] tabular-nums leading-none transition-transform duration-300 ${
                    overtaking ? 'scale-125 text-[#2E7D32]' : ''
                  }`}
                >
                  #{live.playerRank} <span className="text-[10px] font-bold text-[#9A6F3B]">/100</span>
                </span>
              </div>
            </div>

            <span className="truncate text-[10.5px] font-bold text-[#8A5B2A] tabular-nums">
              {live.chocolatesToNextRank !== null
                ? t.nextRankNeed(fmtNum(live.chocolatesToNextRank))
                : t.atTheTop}
            </span>
          </div>

          {/* Golden S-curve chocolate block stacking swirl pouring into the glossy chocolate pill counter */}
          <div className="relative mx-auto w-[276px] sm:w-[292px] h-[98px] my-1 rounded-[16px] bg-gradient-to-b from-[#FFF9EA] to-[#F6E8CC] border border-[#E6D0AC] shadow-[inset_0_2px_5px_rgba(140,94,48,0.12)] overflow-visible">
            <svg
              viewBox="0 0 292 106"
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 h-full w-full overflow-visible"
            >
              <defs>
                <linearGradient id="swirl-ribbon-outer" x1="0%" y1="100%" x2="100%" y2="0%">
                  <stop offset="0%" stopColor="#F5C451" stopOpacity="0" />
                  <stop offset="22%" stopColor="#F7CE66" stopOpacity="0.45" />
                  <stop offset="68%" stopColor="#FFE17D" stopOpacity="0.65" />
                  <stop offset="100%" stopColor="#FFF2B2" stopOpacity="0.88" />
                </linearGradient>
                <linearGradient id="swirl-ribbon-core" x1="0%" y1="100%" x2="100%" y2="0%">
                  <stop offset="0%" stopColor="#FFF0A8" stopOpacity="0" />
                  <stop offset="25%" stopColor="#FFE484" stopOpacity="0.82" />
                  <stop offset="75%" stopColor="#FFF3BD" stopOpacity="0.95" />
                  <stop offset="100%" stopColor="#FFFFFF" stopOpacity="1" />
                </linearGradient>
                <filter id="swirl-glow" x="-20%" y="-20%" width="140%" height="140%">
                  <feGaussianBlur stdDeviation="4.5" result="blur" />
                  <feMerge>
                    <feMergeNode in="blur" />
                    <feMergeNode in="SourceGraphic" />
                  </feMerge>
                </filter>
              </defs>

              <path
                d={SWIRL_MAIN_PATH}
                fill="none"
                stroke="url(#swirl-ribbon-outer)"
                strokeWidth="20"
                strokeLinecap="round"
                filter="url(#swirl-glow)"
              />
              <path
                d={SWIRL_UPPER_PATH}
                fill="none"
                stroke="#FFE38A"
                strokeOpacity="0.55"
                strokeWidth="2.5"
                strokeLinecap="round"
              />
              <path
                d={SWIRL_LOWER_PATH}
                fill="none"
                stroke="#F3B842"
                strokeOpacity="0.42"
                strokeWidth="2.2"
                strokeLinecap="round"
              />
              <path
                d={SWIRL_MAIN_PATH}
                fill="none"
                stroke="url(#swirl-ribbon-core)"
                strokeWidth="6.5"
                strokeLinecap="round"
              />

              {TWINKLE_STARS.map((st, idx) => (
                <g key={idx} transform={`translate(${st.x}, ${st.y})`}>
                  <g
                    className="animate-swirl-star"
                    style={{
                      transformBox: 'fill-box',
                      transformOrigin: 'center',
                      animationDelay: st.delay,
                    }}
                  >
                    <path
                      d={`M 0 ${-st.s} Q 0 0 ${st.s} 0 Q 0 0 0 ${st.s} Q 0 0 ${-st.s} 0 Q 0 0 0 ${-st.s} Z`}
                      fill="#FFF2A8"
                      stroke="#F3B73E"
                      strokeWidth="0.6"
                    />
                  </g>
                </g>
              ))}
            </svg>

            <div className="absolute left-2.5 bottom-2 z-10 inline-flex items-center gap-1 rounded-full bg-[#FFFDF5] border border-[#DFC7A0] shadow-[0_2px_0_rgba(182,138,84,0.3)] px-2 py-0.5">
              <img
                src="/assets/choco-piece.png"
                alt=""
                aria-hidden="true"
                draggable={false}
                className="h-4 w-4 object-contain"
              />
              <span className="font-display text-[12px] font-extrabold text-[#6E3B16] tabular-nums leading-none">
                +{fmtNum(remainingEarned)}
              </span>
            </div>

            {crumbs.map((crumb) => {
              const style: CSSProperties = {
                offsetPath: `path("${crumb.path}")`,
                width: `${crumb.size}px`,
                height: `${crumb.size}px`,
                animationDelay: `${crumb.delayMs}ms`,
                opacity: 0,
              };
              return (
                <span
                  key={`crumb-${crumb.id}`}
                  aria-hidden="true"
                  style={style}
                  className="pointer-events-none absolute left-0 top-0 -ml-[2px] -mt-[2px] z-20 rounded-[2px] bg-gradient-to-br from-[#8B4C27] to-[#4A220F] shadow-[0_1px_2px_rgba(68,30,10,0.4)] animate-swirl-crumb"
                />
              );
            })}

            {chocos.map((choco) => {
              const style: CSSProperties = {
                offsetPath: `path("${SWIRL_MAIN_PATH}")`,
                width: `${choco.size}px`,
                height: `${choco.size}px`,
                marginLeft: `${-choco.size / 2}px`,
                marginTop: `${-choco.size / 2}px`,
                animationDelay: `${choco.delayMs}ms`,
                opacity: 0,
              };
              return (
                <img
                  key={choco.id}
                  src={choco.alt ? '/assets/choco-piece-alt.png' : '/assets/choco-piece.png'}
                  alt=""
                  aria-hidden="true"
                  draggable={false}
                  style={style}
                  className="pointer-events-none absolute left-0 top-0 z-20 object-contain drop-shadow-[0_3px_6px_rgba(72,32,12,0.42)] animate-swirl-choco"
                />
              );
            })}

            {popNonce > 0 && (
              <svg
                key={`burst-${popNonce}`}
                viewBox="0 0 80 80"
                aria-hidden="true"
                className="pointer-events-none absolute left-[184px] top-[48px] z-30 h-[64px] w-[64px] animate-pill-impact-spark"
              >
                <circle cx="40" cy="40" r="16" fill="#FFE684" fillOpacity="0.6" />
                <path
                  d="M 40 4 Q 42 36 76 40 Q 42 44 40 76 Q 38 44 4 40 Q 38 36 40 4 Z"
                  fill="#FFF8C8"
                  stroke="#F4B633"
                  strokeWidth="1.2"
                />
                <path
                  d="M 40 16 Q 44 36 64 40 Q 44 44 40 64 Q 36 44 16 40 Q 36 36 40 16 Z"
                  fill="#FFFFFF"
                  transform="rotate(45 40 40)"
                  opacity="0.88"
                />
              </svg>
            )}

            <div
              key={`pill-${popNonce}`}
              className={`absolute right-[6px] top-[28px] z-10 w-[110px] h-[40px] flex items-center justify-center ${
                popNonce > 0 ? 'animate-choco-pop' : ''
              }`}
            >
              <img
                src="/assets/choco-pill-slot.png"
                alt=""
                aria-hidden="true"
                draggable={false}
                className="pointer-events-none absolute inset-0 h-full w-full object-fill drop-shadow-[0_3px_6px_rgba(76,38,16,0.28)]"
              />
              <span className="relative z-10 inline-flex items-center gap-1 font-display text-[13px] font-extrabold text-[#4E2712] tabular-nums leading-none">
                <img
                  src="/assets/choco-piece.png"
                  alt=""
                  aria-hidden="true"
                  draggable={false}
                  className="h-3.5 w-3.5 object-contain"
                />
                {fmtNum(displayedChocolates)}
              </span>
            </div>
          </div>

          {/* Slim progress bar */}
          <div className="mb-2 px-1">
            <div className="h-2 w-full rounded-full bg-[#EAD9BE] border border-[#D4BC96] overflow-hidden p-[1.5px]">
              <div
                className="h-full rounded-full transition-[width] duration-150"
                style={{
                  width: `${barPct}%`,
                  background: 'linear-gradient(90deg, #E57F2D 0%, #F7C744 100%)',
                }}
              />
            </div>
          </div>

          {/* Compact 3-row rival ladder with smooth shifting & climbing highlight when overtaking */}
          <div className="flex-1 min-h-0 overflow-y-auto flex flex-col gap-1.5 mb-2">
            {windowRows.map((entry) => {
              const style = getClipboardPillStyle(entry.rank, entry.isPlayer);
              return (
                <div
                  key={entry.id}
                  className={`flex items-center gap-2 rounded-full border pl-1.5 pr-3 py-1 transition-all duration-300 ${style.rowClass} ${
                    entry.isPlayer && overtaking ? 'scale-[1.02] shadow-[0_4px_12px_rgba(46,125,50,0.3)]' : ''
                  }`}
                >
                  <span
                    className={`shrink-0 h-6 w-6 rounded-full border flex items-center justify-center font-display text-[11px] font-extrabold tabular-nums transition-transform duration-300 ${style.badgeClass}`}
                  >
                    {entry.rank}
                  </span>
                  <span
                    aria-hidden="true"
                    className="shrink-0 h-5.5 w-5.5 rounded-full flex items-center justify-center font-display text-[9.5px] font-extrabold text-white shadow-[inset_0_-1px_1px_rgba(0,0,0,0.2)]"
                    style={{ backgroundColor: entry.avatarColor }}
                  >
                    {entry.isPlayer ? '★' : getInitials(entry.name)}
                  </span>
                  <span
                    className={`flex-1 min-w-0 truncate text-[12.5px] ${
                      entry.isPlayer ? 'font-display font-extrabold' : 'font-bold'
                    } ${style.textClass}`}
                  >
                    {entry.isPlayer ? t.you : entry.name}
                  </span>
                  <span
                    className={`shrink-0 inline-flex items-center gap-1 font-display text-[12px] font-extrabold tabular-nums ${style.countClass}`}
                  >
                    <img
                      src="/assets/choco-piece.png"
                      alt=""
                      aria-hidden="true"
                      className="h-3.5 w-3.5 object-contain"
                      draggable={false}
                    />
                    {fmtNum(entry.chocolates)}
                  </span>
                </div>
              );
            })}
          </div>

          {/* Glossy 3D caramel continue button */}
          <button
            type="button"
            onClick={onFinish}
            className="relative shrink-0 w-full h-[40px] sm:h-[42px] rounded-full bg-gradient-to-b from-[#F59C4B] via-[#E57F2D] to-[#C8631D] border-2 border-[#B35415] shadow-[0_3.5px_0_#9B4610,0_6px_12px_rgba(176,84,22,0.24),inset_0_2px_0_rgba(255,232,196,0.55)] flex items-center justify-center text-white font-display text-[14px] font-extrabold tracking-wide hover:brightness-[1.04] active:translate-y-[1.5px] active:shadow-[0_1.5px_0_#9B4610] transition-all cursor-pointer"
          >
            <span
              aria-hidden="true"
              className="pointer-events-none absolute top-[2px] left-5 right-5 h-[8px] rounded-full bg-gradient-to-b from-white/40 to-white/0"
            />
            <span className="drop-shadow-[0_1px_2px_rgba(120,55,10,0.4)]">{t.continueBtn}</span>
          </button>
        </div>
      </div>
    </div>
  );
}
