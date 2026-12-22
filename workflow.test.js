import test from "node:test";
import assert from "node:assert/strict";
import { application, moderation, events } from "./staff.js";
import { get, set, can, roles } from "./core.js";
import { players } from "./players.js";
import { plan } from "./setup.js";
import {
  Collection,
  PermissionsBitField as Bits,
  PermissionFlagsBits as P,
} from "discord.js";
const u = "123456789123456789",
  other = "234567891234567891";
const msgs = [],
  g = {
    ownerId: other,
    channels: {
      cache: new Map([["room", { send: async (m) => msgs.push(m) }]]),
    },
  },
  i = {
    guild: g,
    user: { id: u },
    fields: {
      getTextInputValue: () => "I can help with bug reports and feedback.",
    },
    client: { users: { send: async () => {} } },
  };
test("application decisions are private and do not auto-promote", async () => {
  await application(i, "submit", {});
  await assert.rejects(application(i, "submit", {}));
  await application(i, "accept", { userid: u });
  assert.equal(await application(i, "application", {}), "Accepted");
  assert.equal(get("app:" + u).answer, undefined);
});
test("event membership is unique and cancel removes event", async () => {
  set("id:announcements", "room");
  await events(i, "event", { text: "Jungle race" });
  const data = { eventid: 1 };
  await events(i, "join", data);
  await events(i, "join", data);
  assert.equal(get("event:1").users.length, 1);
  await events(i, "leave", data);
  assert.equal(get("event:1").users.length, 0);
  await events(i, "cancelevent", data);
  assert.equal(get("event:1"), undefined);
});
test("shop requires sufficient balance and persists purchases", async () => {
  const x = { item: "Crimson Fang" };
  await assert.rejects(players(i, "buy", x, i.user));
  set("player:" + u, { coins: 310, items: [] });
  await players(i, "buy", x, i.user);
  await players(i, "equip", x, i.user);
  assert.equal(get("player:" + u).coins, 60);
  assert.equal(get("player:" + u).equipped, x.item);
  await assert.rejects(players(i, "buy", x, i.user));
});
test("moderation cannot target owner and owner role cannot run setup", async () => {
  set("id:Owner", "owner-role");
  const member = {
    guild: g,
    id: u,
    roles: { cache: new Map([["owner-role", true]]) },
  };
  assert.ok(can(member, "admin"));
  assert.ok(!can(member, "owner"));
  const owner = { id: other, user: { bot: false } };
  g.members = { fetch: async () => owner };
  await assert.rejects(
    moderation({ ...i, member }, "kick", { user: other }, owner),
    /cannot moderate/,
  );
});
test("missing Community and existing names block setup", async () => {
  const p = await plan({
    roles: {
      fetch: async () => {},
      everyone: { permissions: new Bits(P.ViewChannel) },
      cache: new Collection([["x", { name: "Verified" }]]),
    },
    members: {
      fetchMe: async () => ({ permissions: new Bits(P.Administrator) }),
    },
    channels: { fetch: async () => {}, cache: new Collection() },
    features: [],
  });
  assert.ok(p.errors.some((e) => e.includes("Community")));
  assert.ok(p.errors.some((e) => e.includes("conflict")));
});
