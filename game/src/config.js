// Every tuning number in one place: player stats, the shape of the climb, rewards and the
// economy. The layout is designed for 1280x720 and scales down with CSS; no rule depends on
// pixels. Nothing here reads the clock or the network, so a run is reproducible from its seed.

export const PLAYER = {
  maxHp: 65,
  energy: 3,
  handSize: 5,
  maxHand: 10,
};

export const RUN = {
  /** Map rows; the last one holds the boss. Row 0 is the bottom of the spire. */
  rows: 8,
  startGold: 25,
  /** Rest site heal, as a fraction of max HP. */
  restHealPct: 0.35,
  rewardGold: [14, 24],
  rewardGoldElite: [26, 40],
  rewardGoldBoss: 0,
  /** Shop prices, in gold: by rarity, plus a per-shop removal fee that never changes. */
  cardPrices: { common: 45, uncommon: 70, rare: 110 },
  priceJitter: 10,
  removalCost: 45,
  treasureGold: [18, 32],
};

/** How often each node type appears in the middle rows. */
export const NODE = {
  weights: { battle: 42, elite: 14, rest: 16, shop: 12, treasure: 16 },
  /** Row 1 has no elites: the second floor is a warm-up. */
  rowOneWeights: { battle: 50, rest: 18, shop: 12, treasure: 20 },
};

/** Card offer odds after a fight, before the floor bonus. */
export const RARITY_WEIGHTS = { common: 62, uncommon: 28, rare: 10 };

/** Enemy HP grows FLOOR_HP_SCALE per floor; elites carry ELITE_HP_SCALE on top. */
export const FLOOR_HP_SCALE = 0.12;
export const ELITE_HP_SCALE = 1.45;
/** Enemy attacks grow by one point every third floor, so late fights stay threatening. */
export const ATTACK_BONUS_PER_FLOORS = 3;

export const STATUS = {
  /** Weak: deals 25% less damage. Vulnerable: takes 25% more. Both tick down each round. */
  weakFactor: 0.75,
  vulnerableFactor: 1.25,
};