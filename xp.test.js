import test from "node:test";
import assert from "node:assert/strict";
import {
  level,
  xpAt,
  progress,
  onMessage,
  player,
  players,
} from "./players.js";
import { set } from "./core.js";

test("increasing XP costs and every level boundary", () => {
  let total = 0;
  assert.equal(level(total), 1);
  for (let l = 2; l <= 100; l++) {
    total += 50 * l;
    assert.equal(xpAt(l), total);
    assert.equal(level(total - 1), l - 1);
    assert.equal(level(total), l);
  }
  assert.equal(level(total + 1000), 100);
  assert.match(progress(total), /Maximum/);
});
test("consecutive messages award 5 XP each, /level shows carried progress", async () => {
  const user = { id: "player1", username: "Kong" };
  const m = {
    author: user,
    guild: { channels: { cache: new Map() } },
    channelId: "chat",
    member: {
      id: user.id,
      guild: { ownerId: "other" },
      roles: { cache: new Map() },
      permissions: { has: () => false },
    },
  };
  set("automod", false);
  for (let j = 0; j < 21; j++) await onMessage(m);
  assert.equal(player(user.id).xp, 105);
  const result = await players({ user }, "level", {}, user);
  assert.match(result.embeds[0].description, /Level 2 .*105 total XP/);
  assert.match(result.embeds[0].description, /5 \/ 150 XP/);
  await onMessage({ ...m, author: { ...user, bot: true } });
  await onMessage({ ...m, system: true });
  assert.equal(player(user.id).xp, 105);
  set("automod", true);
  set("limit", 1);
  await onMessage(m);
  await onMessage(m);
  assert.equal(player(user.id).xp, 110);
});
