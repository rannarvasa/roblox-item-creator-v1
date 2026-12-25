export type StudioWorkspace = 'character' | 'world';
export type CharacterStudioSubject = 'character' | 'swords' | 'fountain';

export type ItemRarity = 'normal' | 'common' | 'rare' | 'epic' | 'legendary' | 'mythic';
export type ItemEquipSlot = 'hand' | 'back' | 'outfit';

export interface RarityMeta {
  id: ItemRarity;
  label: string;
  colorHex: string;
  beamColor: number;
  sellRatio: number;
  bidStepMin: number;
}

export const RARITY_META: Record<ItemRarity, RarityMeta> = {
  normal: {
    id: 'normal',
    label: 'Normal',
    colorHex: '#9ca3af',
    beamColor: 0x9ca3af,
    sellRatio: 0.65,
    bidStepMin: 5,
  },
  common: {
    id: 'common',
    label: 'Common',
    colorHex: '#cbd5e1',
    beamColor: 0x94a3b8,
    sellRatio: 0.7,
    bidStepMin: 5,
  },
  rare: {
    id: 'rare',
    label: 'Rare',
    colorHex: '#34d399',
    beamColor: 0x10b981,
    sellRatio: 0.72,
    bidStepMin: 10,
  },
  epic: {
    id: 'epic',
    label: 'Epic',
    colorHex: '#c084fc',
    beamColor: 0xa855f7,
    sellRatio: 0.74,
    bidStepMin: 15,
  },
  legendary: {
    id: 'legendary',
    label: 'Legendary',
    colorHex: '#fbbf24',
    beamColor: 0xf59e0b,
    sellRatio: 0.76,
    bidStepMin: 25,
  },
  mythic: {
    id: 'mythic',
    label: 'Mythic',
    colorHex: '#60a5fa',
    beamColor: 0x818cf8,
    sellRatio: 0.8,
    bidStepMin: 30,
  },
};

export type WeaponCategory = 'swords' | 'axes';

export type RobloxSwordTierId =
  | 'rusty_sword'
  | 'steel_blade'
  | 'emerald_edge'
  | 'void_greatsword'
  | 'sunfire_claymore'
  | 'cosmic_harbinger';

export type RobloxAxeTierId =
  | 'woodsman_axe'
  | 'iron_battleaxe'
  | 'emerald_greataxe'
  | 'void_cleaver'
  | 'sunfire_waraxe'
  | 'cosmic_doomsday';

export type StudioItemId = RobloxSwordTierId | RobloxAxeTierId;

export interface StudioItemDef {
  id: StudioItemId;
  name: string;
  rarity: ItemRarity;
  slot: ItemEquipSlot;
  basePrice: number;
  damage?: number;
  cooldownSec?: number;
  description: string;
  colorPrimary: number;
  colorAccent: number;
  robloxToolClass: 'Tool' | 'Accessory' | 'LayeredClothing';
}

export const STUDIO_ITEMS: ReadonlyArray<StudioItemDef> = [
  {
    id: 'rusty_sword',
    name: 'Rusty Sword',
    rarity: 'normal',
    slot: 'hand',
    basePrice: 25,
    damage: 12,
    cooldownSec: 0.55,
    description: 'Weathered iron starter sword speckled with rust. Balanced beginner weapon.',
    colorPrimary: 0x7c8288,
    colorAccent: 0x7a4e32,
    robloxToolClass: 'Tool',
  },
  {
    id: 'steel_blade',
    name: 'Steel Blade',
    rarity: 'common',
    slot: 'hand',
    basePrice: 55,
    damage: 18,
    cooldownSec: 0.5,
    description: 'Crisp forged steel longsword with golden guard and blue leather grip.',
    colorPrimary: 0xd8e1ea,
    colorAccent: 0xd4a437,
    robloxToolClass: 'Tool',
  },
  {
    id: 'emerald_edge',
    name: 'Emerald Edge',
    rarity: 'rare',
    slot: 'hand',
    basePrice: 115,
    damage: 28,
    cooldownSec: 0.48,
    description: 'Luminous emerald crystal blade set into a gold guard with jade gems.',
    colorPrimary: 0x34d399,
    colorAccent: 0xd4a437,
    robloxToolClass: 'Tool',
  },
  {
    id: 'void_greatsword',
    name: 'Void Greatsword',
    rarity: 'epic',
    slot: 'hand',
    basePrice: 210,
    damage: 42,
    cooldownSec: 0.62,
    description: 'Serrated obsidian greatsword etched with violet runes and a skull crossguard.',
    colorPrimary: 0x4c1d95,
    colorAccent: 0xc084fc,
    robloxToolClass: 'Tool',
  },
  {
    id: 'sunfire_claymore',
    name: 'Sunfire Claymore',
    rarity: 'legendary',
    slot: 'hand',
    basePrice: 360,
    damage: 62,
    cooldownSec: 0.58,
    description: 'Molten claymore blazing with solar cracks and sculpted dragon-wing guards.',
    colorPrimary: 0xf97316,
    colorAccent: 0xfacc15,
    robloxToolClass: 'Tool',
  },
  {
    id: 'cosmic_harbinger',
    name: 'Cosmic Harbinger',
    rarity: 'mythic',
    slot: 'hand',
    basePrice: 580,
    damage: 90,
    cooldownSec: 0.52,
    description: 'Celestial constellation blade crowned by a ringed planet and prism starburst.',
    colorPrimary: 0x6366f1,
    colorAccent: 0x67e8f9,
    robloxToolClass: 'Tool',
  },
  {
    id: 'woodsman_axe',
    name: 'Woodsman Axe',
    rarity: 'normal',
    slot: 'hand',
    basePrice: 28,
    damage: 14,
    cooldownSec: 0.72,
    description: 'Weathered single-bit iron hatchet with rawhide-wrapped hickory haft.',
    colorPrimary: 0x7c8288,
    colorAccent: 0x7a4e32,
    robloxToolClass: 'Tool',
  },
  {
    id: 'iron_battleaxe',
    name: 'Iron Battleaxe',
    rarity: 'common',
    slot: 'hand',
    basePrice: 60,
    damage: 22,
    cooldownSec: 0.78,
    description: 'Broad symmetric double-headed steel battleaxe with riveted hub and leather grip.',
    colorPrimary: 0xd8e1ea,
    colorAccent: 0x64748b,
    robloxToolClass: 'Tool',
  },
  {
    id: 'emerald_greataxe',
    name: 'Emerald Greataxe',
    rarity: 'rare',
    slot: 'hand',
    basePrice: 125,
    damage: 34,
    cooldownSec: 0.74,
    description: 'Double crescent emerald crystal greataxe trimmed in ornate gold and inlaid gems.',
    colorPrimary: 0x34d399,
    colorAccent: 0xd4a437,
    robloxToolClass: 'Tool',
  },
  {
    id: 'void_cleaver',
    name: 'Void Cleaver',
    rarity: 'epic',
    slot: 'hand',
    basePrice: 225,
    damage: 50,
    cooldownSec: 0.76,
    description: 'Jagged obsidian cleaver etched with glowing purple runes and a horned demon skull collar.',
    colorPrimary: 0x4c1d95,
    colorAccent: 0xc084fc,
    robloxToolClass: 'Tool',
  },
  {
    id: 'sunfire_waraxe',
    name: 'Sunfire Waraxe',
    rarity: 'legendary',
    slot: 'hand',
    basePrice: 385,
    damage: 72,
    cooldownSec: 0.7,
    description: 'Blazing molten-gold double waraxe with cracked magma blades and spiked dragon crest.',
    colorPrimary: 0xf97316,
    colorAccent: 0xfacc15,
    robloxToolClass: 'Tool',
  },
  {
    id: 'cosmic_doomsday',
    name: 'Cosmic Doomsday',
    rarity: 'mythic',
    slot: 'hand',
    basePrice: 620,
    damage: 98,
    cooldownSec: 0.65,
    description: 'Celestial constellation double-axe crowned by a ringed Saturn orb and floating prism shards.',
    colorPrimary: 0x6366f1,
    colorAccent: 0x67e8f9,
    robloxToolClass: 'Tool',
  },
];

export const STUDIO_ITEM_MAP: Record<StudioItemId, StudioItemDef> = Object.fromEntries(
  STUDIO_ITEMS.map((item) => [item.id, item]),
) as Record<StudioItemId, StudioItemDef>;

export function isAxeItemId(id: string): id is RobloxAxeTierId {
  return (
    id === 'woodsman_axe' ||
    id === 'iron_battleaxe' ||
    id === 'emerald_greataxe' ||
    id === 'void_cleaver' ||
    id === 'sunfire_waraxe' ||
    id === 'cosmic_doomsday'
  );
}

export function getMysteryWeaponLabel(itemId: StudioItemId): 'Mystery Sword' | 'Mystery Axe' {
  return isAxeItemId(itemId) ? 'Mystery Axe' : 'Mystery Sword';
}

export function getMysteryDisplayId(itemId: StudioItemId): 'mystery_sword' | 'mystery_axe' {
  return isAxeItemId(itemId) ? 'mystery_axe' : 'mystery_sword';
}

export function computeItemSellPrice(basePrice: number, rarity: ItemRarity): number {
  const ratio = RARITY_META[rarity].sellRatio;
  return Math.max(10, Math.round(basePrice * ratio));
}

export interface PlazaBidder {
  id: 'player' | 'bot_aurelia' | 'bot_kael' | 'bot_momo';
  name: string;
  color: number;
  accent: number;
  maxMultiplier: number;
}

export const PLAZA_BIDDERS: ReadonlyArray<PlazaBidder> = [
  { id: 'player', name: 'You', color: 0x38bdf8, accent: 0x0ea5e9, maxMultiplier: 99 },
  { id: 'bot_aurelia', name: 'Aurelia', color: 0xf59e0b, accent: 0xfde68a, maxMultiplier: 1.55 },
  { id: 'bot_kael', name: 'Kael', color: 0xa855f7, accent: 0xe9d5ff, maxMultiplier: 1.4 },
  { id: 'bot_momo', name: 'Momo', color: 0x34d399, accent: 0xa7f3d0, maxMultiplier: 1.28 },
];

export type AuctionPhase = 'bidding' | 'sold' | 'unsold';

export interface InventoryItem {
  instanceId: string;
  itemId: StudioItemId;
  paidPrice: number;
  acquiredAtRound: number;
}

export interface AuctionLogEntry {
  id: number;
  round: number;
  text: string;
  kind: 'spawn' | 'bid' | 'win' | 'sell' | 'reveal' | 'system';
}

export interface AuctionState {
  round: number;
  phase: AuctionPhase;
  paused: boolean;
  playerGold: number;
  activeItemId: StudioItemId;
  isMystery: boolean;
  revealed: boolean;
  lastRevealedItemId: StudioItemId | null;
  startingPrice: number;
  currentBid: number;
  highestBidderId: PlazaBidder['id'] | null;
  timeRemaining: number;
  roundDuration: number;
  nextRoundDelay: number;
  aiThinkCooldown: number;
  inventory: InventoryItem[];
  equipped: Partial<Record<ItemEquipSlot, string>>;
  log: AuctionLogEntry[];
  nextLogId: number;
  nextInstanceId: number;
  lastBidderReact: { bidderId: PlazaBidder['id']; at: number } | null;
}

function pushLog(
  state: AuctionState,
  text: string,
  kind: AuctionLogEntry['kind'],
): void {
  state.log.unshift({
    id: state.nextLogId++,
    round: state.round,
    text,
    kind,
  });
  if (state.log.length > 24) {
    state.log.length = 24;
  }
}

export function getMysteryStartingPrice(rng: () => number = Math.random): number {
  return Math.max(40, Math.round(95 + rng() * 65));
}

export function createAuctionState(
  startingGold = 600,
  initialAsMystery = true,
): AuctionState {
  const firstItem = STUDIO_ITEM_MAP.cosmic_harbinger;
  const startPrice = initialAsMystery ? 120 : Math.round(firstItem.basePrice * 0.65);
  return {
    round: 1,
    phase: 'bidding',
    paused: false,
    playerGold: startingGold,
    activeItemId: firstItem.id,
    isMystery: initialAsMystery,
    revealed: !initialAsMystery,
    lastRevealedItemId: null,
    startingPrice: startPrice,
    currentBid: startPrice,
    highestBidderId: null,
    timeRemaining: 22,
    roundDuration: 22,
    nextRoundDelay: 0,
    aiThinkCooldown: 2.2,
    inventory: [],
    equipped: {},
    log: [
      {
        id: 1,
        round: 1,
        text: initialAsMystery
          ? `Fountain spawned a ??? Mystery Sword (Unknown Tier) — starting at ${startPrice}g! Win to reveal its true form!`
          : `Fountain produced ${firstItem.name} (${RARITY_META[firstItem.rarity].label}) — starting at ${startPrice}g!`,
        kind: 'spawn',
      },
    ],
    nextLogId: 2,
    nextInstanceId: 1,
    lastBidderReact: null,
  };
}

export function startAuctionRound(
  state: AuctionState,
  forcedItemId?: StudioItemId,
  durationSec = 22,
  rng: () => number = Math.random,
  asMystery = true,
  mysteryPool?: 'sword' | 'axe',
): AuctionState {
  const pool =
    mysteryPool === 'axe'
      ? STUDIO_ITEMS.filter((it) => isAxeItemId(it.id))
      : mysteryPool === 'sword'
        ? STUDIO_ITEMS.filter((it) => !isAxeItemId(it.id))
        : STUDIO_ITEMS;
  const item = forcedItemId
    ? STUDIO_ITEM_MAP[forcedItemId]
    : pool[Math.floor(rng() * pool.length) % pool.length];
  const startPrice = asMystery
    ? getMysteryStartingPrice(rng)
    : Math.max(20, Math.round(item.basePrice * (0.55 + rng() * 0.2)));
  state.round += 1;
  state.phase = 'bidding';
  state.activeItemId = item.id;
  state.isMystery = asMystery;
  state.revealed = !asMystery;
  state.lastRevealedItemId = null;
  state.startingPrice = startPrice;
  state.currentBid = startPrice;
  state.highestBidderId = null;
  state.roundDuration = Math.max(8, durationSec);
  state.timeRemaining = state.roundDuration;
  state.nextRoundDelay = 0;
  state.aiThinkCooldown = 1.6 + rng() * 1.4;
  const mysteryLabel = getMysteryWeaponLabel(item.id);
  pushLog(
    state,
    asMystery
      ? `Fountain spawned a ??? ${mysteryLabel} (Unknown Tier) — ${startPrice}g start!`
      : `Fountain spawned ${item.name} (${RARITY_META[item.rarity].label}) — ${startPrice}g start.`,
    'spawn',
  );
  return state;
}

export interface BidActionResult {
  ok: boolean;
  reason?: string;
}

export function placeBid(
  state: AuctionState,
  bidderId: PlazaBidder['id'],
  amount: number,
  elapsedTime = 0,
): BidActionResult {
  if (state.phase !== 'bidding') {
    return { ok: false, reason: 'No active auction round right now.' };
  }
  const cleanAmount = Math.floor(amount);
  if (!Number.isFinite(cleanAmount) || cleanAmount <= 0) {
    return { ok: false, reason: 'Bid must be a positive number.' };
  }
  const minAllowed = state.highestBidderId === null ? state.startingPrice : state.currentBid + 1;
  if (cleanAmount < minAllowed) {
    return { ok: false, reason: `Bid must be at least ${minAllowed}g.` };
  }
  if (bidderId === 'player' && cleanAmount > state.playerGold) {
    return { ok: false, reason: `Not enough gold (${state.playerGold}g available).` };
  }
  const bidder = PLAZA_BIDDERS.find((b) => b.id === bidderId);
  const label = bidder ? bidder.name : bidderId;
  state.currentBid = cleanAmount;
  state.highestBidderId = bidderId;
  state.lastBidderReact = { bidderId, at: elapsedTime };
  // Slight Magic-Chess-style anti-snipe extension if bid lands in last 4s
  if (state.timeRemaining < 4.5) {
    state.timeRemaining = Math.min(state.roundDuration, 5.5);
  }
  pushLog(state, `${label} bid ${cleanAmount}g.`, 'bid');
  return { ok: true };
}

export function settleAuctionRound(state: AuctionState): {
  winnerId: PlazaBidder['id'] | null;
  itemId: StudioItemId;
  finalPrice: number;
  didRevealMystery: boolean;
} {
  const item = STUDIO_ITEM_MAP[state.activeItemId];
  const winnerId = state.highestBidderId;
  const didRevealMystery = state.isMystery && !state.revealed;
  state.nextRoundDelay = didRevealMystery ? 6.5 : 4.5;
  state.timeRemaining = 0;

  if (didRevealMystery) {
    state.revealed = true;
    state.lastRevealedItemId = item.id;
  }

  if (!winnerId) {
    state.phase = 'unsold';
    pushLog(
      state,
      didRevealMystery
        ? `Nobody bid — ${item.name} returned to the Fountain.`
        : `${item.name} returned to the Fountain (no bids).`,
      'system',
    );
    if (didRevealMystery) {
      pushLog(
        state,
        `REVEALED! True form is ${item.name} (${RARITY_META[item.rarity].label})!`,
        'reveal',
      );
    }
    return { winnerId: null, itemId: item.id, finalPrice: 0, didRevealMystery };
  }

  state.phase = 'sold';
  if (winnerId === 'player') {
    const cost = Math.min(state.playerGold, state.currentBid);
    state.playerGold = Math.max(0, state.playerGold - cost);
    const inst: InventoryItem = {
      instanceId: `item_${state.nextInstanceId++}`,
      itemId: item.id,
      paidPrice: cost,
      acquiredAtRound: state.round,
    };
    state.inventory.unshift(inst);
    pushLog(state, `You won ${item.name} (${RARITY_META[item.rarity].label}) for ${cost}g! Added to inventory.`, 'win');
  } else {
    const winnerName = PLAZA_BIDDERS.find((b) => b.id === winnerId)?.name ?? winnerId;
    pushLog(state, `${winnerName} won ${item.name} (${RARITY_META[item.rarity].label}) for ${state.currentBid}g.`, 'win');
  }
  if (didRevealMystery) {
    pushLog(
      state,
      `REVEALED! True form is ${item.name} (${RARITY_META[item.rarity].label})!`,
      'reveal',
    );
  }
  return { winnerId, itemId: item.id, finalPrice: state.currentBid, didRevealMystery };
}

export function stepAuctionTimer(
  state: AuctionState,
  dt: number,
  elapsedTime = 0,
  rng: () => number = Math.random,
): {
  event: 'none' | 'ai_bid' | 'settled' | 'new_round';
  bidderId?: PlazaBidder['id'];
  didRevealMystery?: boolean;
} {
  if (state.paused) return { event: 'none' };
  const safeDt = Math.max(0, Math.min(0.25, dt));

  if (state.phase !== 'bidding') {
    state.nextRoundDelay -= safeDt;
    if (state.nextRoundDelay <= 0) {
      startAuctionRound(state, undefined, state.roundDuration, rng, true);
      return { event: 'new_round' };
    }
    return { event: 'none' };
  }

  state.timeRemaining -= safeDt;
  if (state.timeRemaining <= 0) {
    const res = settleAuctionRound(state);
    return { event: 'settled', didRevealMystery: res.didRevealMystery };
  }

  state.aiThinkCooldown -= safeDt;
  if (state.aiThinkCooldown <= 0) {
    state.aiThinkCooldown = 2.4 + rng() * 2.2;
    const item = STUDIO_ITEM_MAP[state.activeItemId];
    const bots = PLAZA_BIDDERS.filter((b) => b.id !== 'player' && b.id !== state.highestBidderId);
    const bot = bots[Math.floor(rng() * bots.length) % bots.length];
    // Bots bid blindly around a neutral estimate when the sword is hidden as a Mystery Sword
    const perceivedBase = state.isMystery && !state.revealed ? 210 : item.basePrice;
    const cap = Math.round(perceivedBase * bot.maxMultiplier);
    const step = state.isMystery && !state.revealed ? 15 : RARITY_META[item.rarity].bidStepMin;
    const nextAmount =
      state.highestBidderId === null
        ? state.startingPrice
        : state.currentBid + step * (1 + Math.floor(rng() * 2));
    if (nextAmount <= cap && rng() < 0.72) {
      placeBid(state, bot.id, nextAmount, elapsedTime);
      return { event: 'ai_bid', bidderId: bot.id };
    }
  }

  return { event: 'none' };
}

export function equipInventoryItem(
  state: AuctionState,
  instanceId: string,
): { ok: boolean; equippedSlot?: ItemEquipSlot; active: boolean } {
  const entry = state.inventory.find((it) => it.instanceId === instanceId);
  if (!entry) return { ok: false, active: false };
  const def = STUDIO_ITEM_MAP[entry.itemId];
  if (state.equipped[def.slot] === instanceId) {
    delete state.equipped[def.slot];
    pushLog(state, `Unequipped ${def.name}.`, 'system');
    return { ok: true, equippedSlot: def.slot, active: false };
  }
  state.equipped[def.slot] = instanceId;
  pushLog(state, `Equipped ${def.name} on your avatar.`, 'system');
  return { ok: true, equippedSlot: def.slot, active: true };
}

export function sellItemToFountain(
  state: AuctionState,
  instanceId: string,
): { ok: boolean; payout: number; itemName?: string } {
  const idx = state.inventory.findIndex((it) => it.instanceId === instanceId);
  if (idx === -1) return { ok: false, payout: 0 };
  const entry = state.inventory[idx];
  const def = STUDIO_ITEM_MAP[entry.itemId];
  const payout = computeItemSellPrice(def.basePrice, def.rarity);
  state.inventory.splice(idx, 1);
  if (state.equipped[def.slot] === instanceId) {
    delete state.equipped[def.slot];
  }
  state.playerGold += payout;
  pushLog(state, `Sold ${def.name} back to the Fountain for +${payout}g!`, 'sell');
  return { ok: true, payout, itemName: def.name };
}

export function getEquippedItemId(
  state: AuctionState,
  slot: ItemEquipSlot,
): StudioItemId | null {
  const instId = state.equipped[slot];
  if (!instId) return null;
  return state.inventory.find((it) => it.instanceId === instId)?.itemId ?? null;
}
