import test from 'node:test';
import assert from 'node:assert/strict';
import {
  STUDIO_ITEMS,
  STUDIO_ITEM_MAP,
  computeItemSellPrice,
  createAuctionState,
  equipInventoryItem,
  getEquippedItemId,
  getMysteryDisplayId,
  getMysteryWeaponLabel,
  isAxeItemId,
  placeBid,
  sellItemToFountain,
  settleAuctionRound,
  startAuctionRound,
  stepAuctionTimer,
} from './auctionCore';

test('Auction Fountain initializes with Cosmic Harbinger and keeps all 12 crafted weapons (6 swords + 6 axes)', () => {
  assert.equal(STUDIO_ITEMS.length, 12);
  const state = createAuctionState(500, false);
  assert.equal(state.activeItemId, 'cosmic_harbinger');
  assert.equal(state.phase, 'bidding');
  assert.equal(placeBid(state, 'player', state.startingPrice - 1).ok, false);
  assert.equal(placeBid(state, 'player', 999).ok, false);
  assert.equal(placeBid(state, 'player', state.startingPrice).ok, true);
  assert.equal(state.highestBidderId, 'player');
  assert.equal(placeBid(state, 'bot_aurelia', state.currentBid).ok, false);
  assert.equal(placeBid(state, 'bot_aurelia', state.currentBid + 20).ok, true);
  assert.equal(state.highestBidderId, 'bot_aurelia');
});

test('Winning an auction deducts gold, adds item to inventory, supports equip and sell back to fountain', () => {
  const state = createAuctionState(600, false);
  assert.equal(placeBid(state, 'player', 400).ok, true);
  const settled = settleAuctionRound(state);
  assert.equal(settled.winnerId, 'player');
  assert.equal(state.playerGold, 200);
  assert.equal(state.inventory.length, 1);

  const instId = state.inventory[0].instanceId;
  const equipRes = equipInventoryItem(state, instId);
  assert.equal(equipRes.ok, true);
  assert.equal(equipRes.active, true);
  assert.equal(getEquippedItemId(state, 'hand'), 'cosmic_harbinger');

  const expectedSell = computeItemSellPrice(
    STUDIO_ITEM_MAP.cosmic_harbinger.basePrice,
    STUDIO_ITEM_MAP.cosmic_harbinger.rarity,
  );
  const sellRes = sellItemToFountain(state, instId);
  assert.equal(sellRes.ok, true);
  assert.equal(sellRes.payout, expectedSell);
  assert.equal(state.playerGold, 200 + expectedSell);
  assert.equal(state.inventory.length, 0);
  assert.equal(getEquippedItemId(state, 'hand'), null);
});

test('Timer advances rounds automatically and supports forced sword & axe spawning', () => {
  const state = createAuctionState(400, false);
  state.timeRemaining = 0.1;
  const res1 = stepAuctionTimer(state, 0.2, 1.0, () => 0.1);
  assert.equal(res1.event, 'settled');
  assert.equal(state.phase, 'unsold');

  state.nextRoundDelay = 0.05;
  const res2 = stepAuctionTimer(state, 0.1, 2.0, () => 0.3);
  assert.equal(res2.event, 'new_round');
  assert.equal(state.phase, 'bidding');
  assert.equal(state.isMystery, true);
  assert.equal(state.revealed, false);

  startAuctionRound(state, 'sunfire_claymore', 18, () => 0.5, false);
  assert.equal(state.activeItemId, 'sunfire_claymore');
  assert.equal(state.isMystery, false);
  assert.equal(state.timeRemaining, 18);

  startAuctionRound(state, 'sunfire_waraxe', 20, () => 0.5, false);
  assert.equal(state.activeItemId, 'sunfire_waraxe');
  assert.equal(isAxeItemId(state.activeItemId), true);
  assert.equal(state.isMystery, false);
});

test('Mystery Sword and Mystery Axe spawn hidden in Auction Fountain and reveal true forms when won', () => {
  const state = createAuctionState(600);
  assert.equal(state.isMystery, true);
  assert.equal(state.revealed, false);
  assert.equal(state.lastRevealedItemId, null);

  assert.equal(placeBid(state, 'player', state.startingPrice + 25).ok, true);
  const settled = settleAuctionRound(state);
  assert.equal(settled.winnerId, 'player');
  assert.equal(settled.didRevealMystery, true);
  assert.equal(state.revealed, true);
  assert.equal(state.lastRevealedItemId, state.activeItemId);
  assert.equal(state.inventory.length, 1);
  assert.equal(state.inventory[0].itemId, state.activeItemId);
  assert.equal(state.log[0].kind, 'reveal');
  assert.match(state.log[0].text, /REVEALED!/);

  // Forced mystery round drawn exclusively from the Axe pool
  startAuctionRound(state, undefined, 22, () => 0.99, true, 'axe');
  assert.equal(state.isMystery, true);
  assert.equal(state.revealed, false);
  assert.equal(isAxeItemId(state.activeItemId), true);
  assert.equal(getMysteryDisplayId(state.activeItemId), 'mystery_axe');
  assert.equal(getMysteryWeaponLabel(state.activeItemId), 'Mystery Axe');
  assert.match(state.log[0].text, /Mystery Axe/i);

  assert.equal(placeBid(state, 'player', state.startingPrice + 10).ok, true);
  const axeSettle = settleAuctionRound(state);
  assert.equal(axeSettle.didRevealMystery, true);
  assert.equal(state.revealed, true);
  assert.equal(isAxeItemId(state.lastRevealedItemId!), true);

  // Forced mystery round hiding a specific axe reveals Cosmic Doomsday
  startAuctionRound(state, 'cosmic_doomsday', 22, () => 0.4, true);
  assert.equal(state.isMystery, true);
  assert.equal(state.activeItemId, 'cosmic_doomsday');
  const s3 = settleAuctionRound(state);
  assert.equal(s3.didRevealMystery, true);
  assert.equal(state.revealed, true);
  assert.equal(state.lastRevealedItemId, 'cosmic_doomsday');
});
