import { useState, useEffect, useMemo, useRef } from 'react';
import { X, Flame, CheckCircle2, Clock, LocateFixed, Trophy } from 'lucide-react';
import type { StoredStats } from '../game/storage';
import { formatTime, type Difficulty } from '../game/puzzle';
import {
  loadOrTickLeaderboardBots,
  tickLeaderboardBotsLive,
  buildLeaderboardEntries,
  getInitials,
  type LeaderboardBot,
} from '../game/leaderboard';
import { useLanguage } from '../game/LanguageContext';

interface LeaderboardModalProps {
  open: boolean;
  stats: StoredStats;
  onClose: () => void;
}

type ModalTab = 'ranking' | 'records';

const BEST_TIME_ROWS: ReadonlyArray<{
  difficulty: Difficulty;
  sizeText: string;
  badgeClass: string;
}> = [
  { difficulty: 'easy', sizeText: '5×5', badgeClass: 'bg-[#E9F8E5] text-[#2F8420] border-[#BFE6B6]' },
  { difficulty: 'medium', sizeText: '7×7', badgeClass: 'bg-[#FFF3E0] text-[#B86814] border-[#F4D0A0]' },
  { difficulty: 'hard', sizeText: '8×8', badgeClass: 'bg-[#FDECEF] text-[#C82339] border-[#F6B8C2]' },
];

export function getClipboardPillStyle(rank: number, isPlayer: boolean): {
  rowClass: string;
  badgeClass: string;
  textClass: string;
  countClass: string;
} {
  if (rank === 1) {
    return {
      rowClass: `bg-gradient-to-b from-[#FCE694] via-[#F9D666] to-[#F1BE3E] border-[#CE9420] shadow-[inset_0_2px_0_rgba(255,250,214,0.85),0_2px_0_rgba(182,126,20,0.45)] ${
        isPlayer ? 'ring-2 ring-[#8A460E] ring-offset-1 ring-offset-[#FCF4E0]' : ''
      }`,
      badgeClass: 'bg-[#E5AF34]/65 border-[#C28718] text-[#5C3600] shadow-[inset_0_1.5px_2px_rgba(128,80,8,0.22)]',
      textClass: 'text-[#523000]',
      countClass: 'text-[#523000]',
    };
  }
  if (rank === 2) {
    return {
      rowClass: `bg-gradient-to-b from-[#ECF1F6] via-[#DAE2EA] to-[#C6D1DC] border-[#96A6B5] shadow-[inset_0_2px_0_rgba(255,255,255,0.85),0_2px_0_rgba(122,138,154,0.4)] ${
        isPlayer ? 'ring-2 ring-[#CF7C19] ring-offset-1 ring-offset-[#FCF4E0]' : ''
      }`,
      badgeClass: 'bg-[#B7C4D0]/70 border-[#8E9FAD] text-[#314152] shadow-[inset_0_1.5px_2px_rgba(52,68,86,0.2)]',
      textClass: 'text-[#2F3E4E]',
      countClass: 'text-[#2F3E4E]',
    };
  }
  if (rank === 3) {
    return {
      rowClass: `bg-gradient-to-b from-[#F5CFB2] via-[#EBB995] to-[#DF9F74] border-[#BA7C52] shadow-[inset_0_2px_0_rgba(255,240,224,0.75),0_2px_0_rgba(160,96,54,0.38)] ${
        isPlayer ? 'ring-2 ring-[#8A460E] ring-offset-1 ring-offset-[#FCF4E0]' : ''
      }`,
      badgeClass: 'bg-[#D39368]/65 border-[#AE7046] text-[#562A0D] shadow-[inset_0_1.5px_2px_rgba(104,48,16,0.22)]',
      textClass: 'text-[#52290E]',
      countClass: 'text-[#52290E]',
    };
  }
  if (isPlayer) {
    return {
      rowClass:
        'bg-gradient-to-b from-[#FFF3C8] via-[#FCE49D] to-[#F6CE6F] border-[#CF8A22] ring-2 ring-[#D9821E]/70 shadow-[inset_0_2px_0_rgba(255,251,226,0.9),0_2px_0_rgba(190,122,24,0.42)]',
      badgeClass: 'bg-[#E5A736] border-[#B87716] text-white shadow-[inset_0_1px_1px_rgba(255,245,214,0.4)]',
      textClass: 'text-[#4C291B]',
      countClass: 'text-[#4C291B]',
    };
  }
  return {
    rowClass:
      'bg-gradient-to-b from-[#FCF7EB] to-[#F5EAD6] border-[#DCC8AA] shadow-[inset_0_2px_0_rgba(255,255,255,0.8),0_1.5px_0_rgba(196,172,138,0.4)]',
    badgeClass: 'bg-[#EBE0CC] border-[#D3BFA0] text-[#8B684A] shadow-[inset_0_1.5px_2px_rgba(130,96,62,0.14)]',
    textClass: 'text-[#6A4632]',
    countClass: 'text-[#5A3926]',
  };
}

export function LeaderboardModal({ open, stats, onClose }: LeaderboardModalProps) {
  const { t, fmtNum } = useLanguage();
  const [activeTab, setActiveTab] = useState<ModalTab>('ranking');
  const [bots, setBots] = useState<LeaderboardBot[]>(() => loadOrTickLeaderboardBots());
  const listRef = useRef<HTMLDivElement | null>(null);
  const playerRowRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!open) return;
    setBots(loadOrTickLeaderboardBots());
    const id = window.setInterval(() => {
      setBots(tickLeaderboardBotsLive());
    }, 10000);
    return () => window.clearInterval(id);
  }, [open]);

  const { entries, playerRank, chocolatesToNextRank } = useMemo(
    () => buildLeaderboardEntries(bots, stats.totalChocolates),
    [bots, stats.totalChocolates]
  );

  const handleJumpToPlayer = () => {
    if (!playerRowRef.current) return;
    playerRowRef.current.scrollIntoView({ behavior: 'smooth', block: 'center' });
  };

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-30 flex items-center justify-center p-2 sm:p-4 bg-[#462A1E]/48"
      role="dialog"
      aria-modal="true"
      aria-labelledby="leaderboard-title"
      data-testid="leaderboard-modal"
      onClick={onClose}
    >
      {/* Hand-drawn chocolate & strawberry clipboard frame */}
      <div
        className="relative aspect-[676/916] select-none animate-overlay-in drop-shadow-[0_24px_48px_rgba(68,36,20,0.45)]"
        style={{
          width: 'min(94vw, 430px, calc(91dvh * 676 / 916))',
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

        {/* Glossy wooden close button floating neatly on top-right edge */}
        <button
          type="button"
          onClick={onClose}
          aria-label={t.close}
          className="absolute top-[2.6%] right-[1.5%] z-20 h-9 w-9 sm:h-10 sm:w-10 rounded-full bg-gradient-to-b from-[#A85F39] to-[#6E361D] border-2 border-[#F4CF91] shadow-[0_3px_0_#4E2311,0_6px_12px_rgba(72,34,16,0.38)] flex items-center justify-center text-[#FFF6E5] hover:brightness-110 active:translate-y-[1px] active:shadow-[0_1px_0_#4E2311] transition-all cursor-pointer"
        >
          <X className="h-4.5 w-4.5 stroke-[2.8]" aria-hidden="true" />
        </button>

        {/* Title centered inside the embossed brown/gold header plaque */}
        <div className="pointer-events-none absolute top-[11.2%] left-[25%] right-[25%] h-[7.2%] flex items-center justify-center">
          <h2
            id="leaderboard-title"
            className="font-display text-[clamp(12px,3.6vw,19px)] font-extrabold tracking-[0.04em] text-[#FFF6DE] drop-shadow-[0_2px_0_rgba(72,32,12,0.75)] leading-none whitespace-nowrap"
          >
            {t.leaderboard}
          </h2>
        </div>

        {/* Parchment interior opening (clear of frosting drips & wooden borders) */}
        <div className="absolute top-[24.2%] bottom-[8.2%] left-[9.5%] right-[9.5%] flex flex-col min-h-0 text-[#583B2E]">
          {/* Tab switcher matching cocoa/cream aesthetic */}
          <div className="shrink-0 grid grid-cols-2 gap-1 rounded-full bg-[#EEDFC8] border border-[#D8C1A0] shadow-[inset_0_1.5px_3px_rgba(122,82,48,0.14)] p-[3px] mb-2">
            <button
              type="button"
              onClick={() => setActiveTab('ranking')}
              className={`py-1 rounded-full font-display text-[11px] sm:text-xs font-extrabold transition-all cursor-pointer truncate px-1 ${
                activeTab === 'ranking'
                  ? 'bg-gradient-to-b from-[#8A5032] to-[#63351F] text-[#FFF8EA] shadow-[0_1.5px_0_#422112]'
                  : 'text-[#8C6546] hover:text-[#4C291B]'
              }`}
            >
              {t.rankingTab}
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('records')}
              className={`py-1 rounded-full font-display text-[11px] sm:text-xs font-extrabold transition-all cursor-pointer truncate px-1 ${
                activeTab === 'records'
                  ? 'bg-gradient-to-b from-[#8A5032] to-[#63351F] text-[#FFF8EA] shadow-[0_1.5px_0_#422112]'
                  : 'text-[#8C6546] hover:text-[#4C291B]'
              }`}
            >
              {t.recordsTab}
            </button>
          </div>

          {activeTab === 'ranking' ? (
            <div className="flex flex-col flex-1 min-h-0">
              {/* Compact player rank strip */}
              <div className="shrink-0 flex items-center justify-between gap-1.5 rounded-full bg-gradient-to-b from-[#FFF1CC] to-[#F6DCA0] border border-[#DFB668] shadow-[inset_0_1.5px_0_rgba(255,253,238,0.85),0_2px_0_rgba(196,144,64,0.3)] px-3 py-1.5 mb-2">
                <div className="flex items-center gap-1.5 min-w-0">
                  <span className="font-display text-[14px] sm:text-[15px] font-extrabold text-[#522E0D] tabular-nums leading-none">
                    #{playerRank}
                    <span className="text-[10px] font-bold text-[#9A6F3B]">/100</span>
                  </span>
                  <span className="inline-flex items-center gap-1 rounded-full bg-[#FFFDF4] border border-[#E2C89D] px-2 py-0.5 text-[11px] font-extrabold text-[#55321D] tabular-nums leading-none">
                    <img
                      src="/assets/choco-piece.png"
                      alt=""
                      aria-hidden="true"
                      className="h-3.5 w-3.5 object-contain"
                      draggable={false}
                    />
                    {fmtNum(stats.totalChocolates)}
                  </span>
                  <span className="hidden sm:inline truncate text-[10px] font-bold text-[#8A5B2A]">
                    {chocolatesToNextRank !== null
                      ? t.nextRankShort(fmtNum(chocolatesToNextRank))
                      : t.atTheTopShort}
                  </span>
                </div>

                <button
                  type="button"
                  onClick={handleJumpToPlayer}
                  className="shrink-0 inline-flex items-center gap-1 rounded-full bg-gradient-to-b from-[#8A5032] to-[#63351F] border border-[#4B2716] shadow-[0_1.5px_0_#3F1F11] text-[#FFF8EA] px-2 py-1 text-[10px] sm:text-[10.5px] font-extrabold hover:brightness-110 active:translate-y-[1px] transition-all cursor-pointer whitespace-nowrap"
                >
                  <LocateFixed className="h-3 w-3 shrink-0" aria-hidden="true" />
                  {t.jumpToMe}
                </button>
              </div>

              {/* Scrollable 100-player pill list matching clipboard bar art */}
              <div
                ref={listRef}
                className="flex-1 min-h-0 overflow-y-auto pr-1 flex flex-col gap-1.5 overscroll-contain"
              >
                {entries.map((entry) => {
                  const style = getClipboardPillStyle(entry.rank, entry.isPlayer);
                  return (
                    <div
                      key={entry.id}
                      ref={entry.isPlayer ? playerRowRef : undefined}
                      data-testid={entry.isPlayer ? 'leaderboard-player-row' : undefined}
                      className={`flex items-center gap-2 rounded-full border pl-1.5 pr-3 py-1 sm:py-1.5 transition-colors ${style.rowClass}`}
                    >
                      {/* Recessed left circular rank medal matching clipboard artwork */}
                      <span
                        className={`shrink-0 h-6.5 w-6.5 sm:h-7 sm:w-7 rounded-full border flex items-center justify-center font-display text-[11px] font-extrabold tabular-nums ${style.badgeClass}`}
                      >
                        {entry.rank}
                      </span>

                      <span
                        aria-hidden="true"
                        className="shrink-0 h-5.5 w-5.5 sm:h-6 sm:w-6 rounded-full flex items-center justify-center font-display text-[9.5px] font-extrabold text-white shadow-[inset_0_-1px_1px_rgba(0,0,0,0.2)]"
                        style={{ backgroundColor: entry.avatarColor }}
                      >
                        {entry.isPlayer ? '★' : getInitials(entry.name)}
                      </span>

                      <span
                        className={`flex-1 min-w-0 truncate text-[12.5px] sm:text-[13.5px] ${
                          entry.isPlayer ? 'font-display font-extrabold' : 'font-bold'
                        } ${style.textClass}`}
                      >
                        {entry.isPlayer ? t.you : entry.name}
                      </span>

                      <span
                        className={`shrink-0 inline-flex items-center gap-1 font-display text-[12px] sm:text-[13px] font-extrabold tabular-nums ${style.countClass}`}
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
            </div>
          ) : (
            <div className="flex-1 min-h-0 overflow-y-auto pr-0.5">
              <div className="grid grid-cols-3 gap-1.5 mb-3 tabular-nums">
                <div className="rounded-[16px] bg-gradient-to-b from-[#FCF7EB] to-[#F3E6CF] border border-[#DCC8AA] shadow-[inset_0_1.5px_0_rgba(255,255,255,0.75)] p-2 text-center">
                  <CheckCircle2 className="h-4 w-4 text-[#5AB248] mx-auto mb-0.5" aria-hidden="true" />
                  <div className="font-display text-lg font-extrabold text-[#4C291B] leading-tight">
                    {stats.solvedCount}
                  </div>
                  <div className="text-[10px] font-bold text-[#9A7455]">{t.solved}</div>
                </div>
                <div className="rounded-[16px] bg-gradient-to-b from-[#FCF7EB] to-[#F3E6CF] border border-[#DCC8AA] shadow-[inset_0_1.5px_0_rgba(255,255,255,0.75)] p-2 text-center">
                  <Flame className="h-4 w-4 text-[#EE6C2D] mx-auto mb-0.5" aria-hidden="true" />
                  <div className="font-display text-lg font-extrabold text-[#4C291B] leading-tight">
                    {stats.streak}
                  </div>
                  <div className="text-[10px] font-bold text-[#9A7455]">{t.streak}</div>
                </div>
                <div className="rounded-[16px] bg-gradient-to-b from-[#FCF7EB] to-[#F3E6CF] border border-[#DCC8AA] shadow-[inset_0_1.5px_0_rgba(255,255,255,0.75)] p-2 text-center">
                  <Trophy className="h-4 w-4 text-[#E5A000] mx-auto mb-0.5" aria-hidden="true" />
                  <div className="font-display text-lg font-extrabold text-[#4C291B] leading-tight">
                    {stats.bestStreak}
                  </div>
                  <div className="text-[10px] font-bold text-[#9A7455]">{t.bestStreak}</div>
                </div>
              </div>

              <div className="flex flex-col gap-1.5">
                <div className="flex items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-wider text-[#9A7455] px-1">
                  <Clock className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{t.bestTimes}</span>
                </div>
                {BEST_TIME_ROWS.map((row) => {
                  const bestSec = stats.bestTimes?.[row.difficulty];
                  const label =
                    row.difficulty === 'easy'
                      ? t.easyFull
                      : row.difficulty === 'medium'
                        ? t.medium
                        : t.hardFull;
                  return (
                    <div
                      key={row.difficulty}
                      className="flex items-center justify-between rounded-full bg-gradient-to-b from-[#FCF7EB] to-[#F5EAD6] border border-[#DCC8AA] shadow-[inset_0_2px_0_rgba(255,255,255,0.8),0_1.5px_0_rgba(196,172,138,0.4)] px-3 py-2"
                    >
                      <div className="flex items-center gap-2">
                        <span className={`px-2 py-0.5 rounded-full border text-[10.5px] font-extrabold ${row.badgeClass}`}>
                          {row.sizeText}
                        </span>
                        <span className="text-[13px] font-bold text-[#4C291B]">{label}</span>
                      </div>
                      <span className="font-display text-[14px] font-extrabold text-[#6E4A39] tabular-nums">
                        {bestSec !== undefined ? formatTime(bestSec) : '—'}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* Glossy caramel OK button tucked cleanly at bottom of parchment */}
          <button
            type="button"
            onClick={onClose}
            className="relative shrink-0 mt-2 w-full h-[38px] sm:h-[42px] rounded-full bg-gradient-to-b from-[#F59C4B] via-[#E57F2D] to-[#C8631D] border-2 border-[#B35415] shadow-[0_3.5px_0_#9B4610,0_6px_12px_rgba(176,84,22,0.24),inset_0_2px_0_rgba(255,232,196,0.55)] flex items-center justify-center text-white font-display text-[13.5px] sm:text-[14.5px] font-extrabold tracking-wide hover:brightness-[1.04] active:translate-y-[1.5px] active:shadow-[0_1.5px_0_#9B4610] transition-all cursor-pointer"
          >
            <span
              aria-hidden="true"
              className="pointer-events-none absolute top-[2px] left-5 right-5 h-[8px] rounded-full bg-gradient-to-b from-white/40 to-white/0"
            />
            <span className="drop-shadow-[0_1px_2px_rgba(120,55,10,0.4)]">{t.ok}</span>
          </button>
        </div>
      </div>
    </div>
  );
}
