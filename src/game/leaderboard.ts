export interface LeaderboardBot {
  id: string;
  name: string;
  chocolates: number;
  avatarColor: string;
  tier: 'elite' | 'pro' | 'active' | 'casual';
}

export interface LeaderboardEntry {
  id: string;
  rank: number;
  name: string;
  chocolates: number;
  avatarColor: string;
  isPlayer: boolean;
}

interface StoredLeaderboardState {
  bots: LeaderboardBot[];
  lastUpdatedAt: number;
}

const LEADERBOARD_KEY = 'numerik_bulmaca_leaderboard_v1';
const BOT_COUNT = 99;
const MAX_CATCHUP_MINUTES = 48 * 60;

const FIRST_NAMES: readonly string[] = [
  'Lucas', 'Sofia', 'Mateo', 'Hana', 'Liam', 'Elena', 'Noah', 'Mei',
  'Diego', 'Chloe', 'Jakub', 'Amina', 'Oliver', 'Mia', 'Ethan', 'Yuna',
  'Leo', 'Freya', 'Gabriel', 'Nina', 'Julian', 'Sora', 'Henrik', 'Camila',
  'Marco', 'Isabella', 'Owen', 'Nadia', 'Sebastian', 'Klara', 'Felix', 'Zoe',
  'Tomas', 'Lina', 'Rafael', 'Hannah', 'Victor', 'Aisha', 'Emil', 'Aria',
  'Jonas', 'Clara', 'Daniel', 'Mila', 'Adrian', 'Eva', 'Nico', 'Naomi',
  'Theo', 'Maya', 'Hugo', 'Julia', 'Samir', 'Iris', 'Oscar', 'Rina',
  'Dante', 'Leah', 'Axel', 'Sienna', 'Bram', 'Kaito', 'Luka', 'Vera',
  'Enzo', 'Tessa', 'Ivan', 'Noemi', 'Caleb', 'Maren', 'Roman', 'Anika',
  'David', 'Faye', 'Simon', 'Olivia', 'Max', 'Amelie', 'Erik', 'Grace',
  'Rohan', 'Elise', 'Matteo', 'Nora', 'Arjun', 'Sylvie', 'Stefan', 'Ruby',
  'Pedro', 'Celine', 'Kieran', 'Yuki', 'Ren', 'Bianca', 'Gavin', 'Astrid',
  'Bruno', 'Alina', 'Tariq', 'Ines',
];

const LAST_NAMES: readonly string[] = [
  'Moreau', 'Lindqvist', 'Silva', 'Sato', 'OConnor', 'Novak', 'Becker', 'Chen',
  'Morales', 'Bennett', 'Kowalski', 'Patel', 'Hansen', 'Rossi', 'Brooks', 'Kim',
  'Dubois', 'Nilsson', 'Costa', 'Petrov', 'Weber', 'Tanaka', 'Solberg', 'Rojas',
  'Conti', 'Garcia', 'Walker', 'Haddad', 'Richter', 'Horvat', 'Bauer', 'Wright',
  'Dvorak', 'Mendez', 'Ferreira', 'Keller', 'Laurent', 'Malik', 'Berg', 'Collins',
  'Holm', 'Fischer', 'Ortiz', 'Kovac', 'Alvarez', 'Meyer', 'Rinaldi', 'Fujimoto',
  'Mercier', 'Turner', 'Vargas', 'Schmidt', 'Nasser', 'Popescu', 'Madsen', 'Kato',
  'Moretti', 'Hayes', 'Nystrom', 'Ito', 'Visser', 'Saito', 'Horvath', 'Ivanova',
  'Romero', 'Jensen', 'Volkov', 'Gallo', 'Carter', 'Dahl', 'Kozlov', 'Sharma',
  'Foster', 'Reid', 'Hoffman', 'Hughes', 'Krause', 'Girard', 'Svensson', 'Price',
  'Nair', 'Perrin', 'Bianchi', 'Eriksen', 'Mehta', 'Bernard', 'Lazar', 'Ward',
  'Santos', 'Lemoine', 'Gallagher', 'Watanabe', 'Suzuki', 'Esposito', 'Murphy', 'Birk',
  'Almeida', 'Popov', 'Farah', 'Pereira',
];

const AVATAR_COLORS: readonly string[] = [
  '#D96B43', '#4E8F63', '#5280B8', '#9A63B5', '#D69A32',
  '#C95A6E', '#3D9699', '#B8764C', '#6B7CC4', '#7C9E42',
];

function formatSurname(raw: string): string {
  if (raw === 'OConnor') return "O'Connor";
  return raw;
}

function createInitialBots(now: number): LeaderboardBot[] {
  // Shuffle indices cleanly so every browser gets a unique random foreign roster
  const firsts = [...FIRST_NAMES];
  const lasts = [...LAST_NAMES];
  for (let i = firsts.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [firsts[i], firsts[j]] = [firsts[j], firsts[i]];
  }
  for (let i = lasts.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [lasts[i], lasts[j]] = [lasts[j], lasts[i]];
  }

  const bots: LeaderboardBot[] = [];
  for (let i = 0; i < BOT_COUNT; i++) {
    // Rank fraction t: 0 = #99 (hard entry floor ~85), 1 = #1 (steep champion ~13,500)
    const t = i / (BOT_COUNT - 1);
    const curve = 85 + Math.pow(t, 2.35) * 12900;
    const jitter = (Math.random() - 0.5) * Math.max(24, curve * 0.06);
    const chocolates = Math.max(70, Math.round(curve + jitter));

    const tier: LeaderboardBot['tier'] =
      t >= 0.88 ? 'elite' : t >= 0.62 ? 'pro' : t >= 0.30 ? 'active' : 'casual';

    const name = `${firsts[i % firsts.length]} ${formatSurname(lasts[i % lasts.length])}`;
    bots.push({
      id: `bot-${i}`,
      name,
      chocolates,
      avatarColor: AVATAR_COLORS[i % AVATAR_COLORS.length],
      tier,
    });
  }

  // Sort strictly descending so initial tiers align cleanly
  bots.sort((a, b) => b.chocolates - a.chocolates);

  // Enforce minimum gaps so the top of the ladder stays tough and clearly staggered
  for (let i = bots.length - 2; i >= 0; i--) {
    const minGap = i < 10 ? 95 : i < 30 ? 45 : 12;
    if (bots[i].chocolates <= bots[i + 1].chocolates + minGap) {
      bots[i].chocolates = bots[i + 1].chocolates + minGap + Math.floor(Math.random() * 25);
    }
  }

  saveLeaderboardState({ bots, lastUpdatedAt: now });
  return bots;
}

function saveLeaderboardState(state: StoredLeaderboardState): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(LEADERBOARD_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage quota errors
  }
}

function advanceBots(bots: LeaderboardBot[], elapsedMs: number): LeaderboardBot[] {
  const minutes = Math.min(MAX_CATCHUP_MINUTES, Math.max(0, elapsedMs / 60000));
  if (minutes < 0.2) return bots;

  // Higher-tier bots climb faster and more often so climbing to the top stays tough
  const stepCount = Math.min(120, Math.max(1, Math.round(minutes / 0.5)));
  const scale = minutes / stepCount;

  const updated = bots.map((bot) => ({ ...bot }));
  for (const bot of updated) {
    const chance =
      bot.tier === 'elite'
        ? 0.48
        : bot.tier === 'pro'
          ? 0.36
          : bot.tier === 'active'
            ? 0.26
            : 0.16;

    const avgGain =
      bot.tier === 'elite'
        ? 2.8
        : bot.tier === 'pro'
          ? 1.9
          : bot.tier === 'active'
            ? 1.2
            : 0.7;

    let gain = 0;
    for (let s = 0; s < stepCount; s++) {
      if (Math.random() < Math.min(0.95, chance * Math.min(2.2, scale))) {
        gain += Math.max(1, Math.round((0.4 + Math.random() * 1.4) * avgGain * Math.min(2.5, scale)));
      }
    }
    if (gain > 0) {
      bot.chocolates += gain;
    }
  }

  return updated;
}

export function loadOrTickLeaderboardBots(now: number = Date.now()): LeaderboardBot[] {
  if (typeof window === 'undefined') return createInitialBots(now);
  try {
    const raw = window.localStorage.getItem(LEADERBOARD_KEY);
    if (!raw) return createInitialBots(now);
    const parsed = JSON.parse(raw) as Partial<StoredLeaderboardState>;
    if (!Array.isArray(parsed.bots) || parsed.bots.length !== BOT_COUNT) {
      return createInitialBots(now);
    }
    const cleaned: LeaderboardBot[] = parsed.bots.map((b, idx) => ({
      id: typeof b.id === 'string' ? b.id : `bot-${idx}`,
      name: typeof b.name === 'string' ? b.name : `Player ${idx + 1}`,
      chocolates:
        typeof b.chocolates === 'number' && Number.isFinite(b.chocolates) && b.chocolates >= 0
          ? Math.floor(b.chocolates)
          : 100,
      avatarColor: typeof b.avatarColor === 'string' ? b.avatarColor : AVATAR_COLORS[idx % AVATAR_COLORS.length],
      tier:
        b.tier === 'elite' || b.tier === 'pro' || b.tier === 'active' || b.tier === 'casual'
          ? b.tier
          : 'casual',
    }));

    // Keep timestamp fresh on load without applying runaway offline jumps
    saveLeaderboardState({ bots: cleaned, lastUpdatedAt: now });
    return cleaned;
  } catch {
    return createInitialBots(now);
  }
}

export function tickLeaderboardBotsLive(now: number = Date.now()): LeaderboardBot[] {
  const current = loadOrTickLeaderboardBots(now);
  // Simulate ~10–15 seconds of active rival play per live tick
  const updated = advanceBots(current, 14000);
  saveLeaderboardState({ bots: updated, lastUpdatedAt: now });
  return updated;
}

export function buildLeaderboardEntries(
  bots: LeaderboardBot[],
  playerChocolates: number
): {
  entries: LeaderboardEntry[];
  playerRank: number;
  chocolatesToNextRank: number | null;
} {
  const combined: Array<Omit<LeaderboardEntry, 'rank'>> = [
    ...bots.map((bot) => ({
      id: bot.id,
      name: bot.name,
      chocolates: bot.chocolates,
      avatarColor: bot.avatarColor,
      isPlayer: false,
    })),
    {
      id: 'player-self',
      name: 'Sen',
      chocolates: Math.max(0, Math.floor(playerChocolates)),
      avatarColor: '#583B2E',
      isPlayer: true,
    },
  ];

  // Ties favor existing rivals so climbing requires strictly passing them
  combined.sort((a, b) => {
    if (b.chocolates !== a.chocolates) return b.chocolates - a.chocolates;
    if (a.isPlayer !== b.isPlayer) return a.isPlayer ? 1 : -1;
    return a.name.localeCompare(b.name);
  });

  const entries: LeaderboardEntry[] = combined.map((item, idx) => ({
    ...item,
    rank: idx + 1,
  }));

  const playerIdx = entries.findIndex((e) => e.isPlayer);
  const playerRank = playerIdx >= 0 ? playerIdx + 1 : entries.length;
  const chocolatesToNextRank =
    playerIdx > 0
      ? Math.max(1, entries[playerIdx - 1].chocolates - entries[playerIdx].chocolates + 1)
      : null;

  return { entries, playerRank, chocolatesToNextRank };
}

export function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/);
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0] ?? ''}${parts[parts.length - 1][0] ?? ''}`.toUpperCase();
}
