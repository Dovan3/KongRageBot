import { roleStyle } from "./style.js";
import test from "node:test";
import assert from "node:assert/strict";
import {
  Collection,
  PermissionFlagsBits as P,
  PermissionsBitField as Bits,
  ApplicationCommandManager as A,
} from "discord.js";
import { entries, plan, setup, perms, upgradeVoiceRooms } from "./setup.js";
import { set, get, id, roles, can, types, panels, day } from "./core.js";
import { commands, payload } from "./commands.js";
import { player, rank, collect, transfer, toggle } from "./players.js";
import { cleanup, createTicket, openTicket, ticketAction, organizeTickets } from "./tickets.js";
import { existsSync } from "node:fs";
let nextChannelId = 1000;
const cache = new Collection(),
  g = {
    id: "1",
    ownerId: "2",
    features: ["COMMUNITY"],
    client: { user: { id: "3" } },
    members: {
      fetchMe: async () => ({ permissions: new Bits(P.Administrator) }),
    },
    roles: {
      cache: new Collection(),
      fetch: async () => {},
      everyone: { permissions: new Bits(P.ViewChannel) },
      setPositions: async () => {},
      create: async (data) => {
        let r = {
          ...data,
          id: String(100 + g.roles.cache.size),
          editable: true,
        };
        g.roles.cache.set(r.id, r);
        return r;
      },
    },
    channels: {
      cache,
      fetch: async (k) => cache.get(k),
      create: async (data) => {
        const c = {
          ...data,
          id: String(nextChannelId++),
          parentId: data.parent,
          setParent: async (parent, options) => {
            assert.equal(options.lockPermissions, false);
            c.parentId = parent;
          },
          isThread: () => false,
          send: async () => ({ id: "msg" }),
          messages: {
            fetch: async (o) => (typeof o === "string" ? {} : new Collection()),
          },
          delete: async () => cache.delete(c.id),
          overwrites: data.permissionOverwrites,
          permissionOverwrites: { edit: async () => {} },
        };
        cache.set(c.id, c);
        return c;
      },
    },
  };
const i = { guild: g, user: { id: "2" }, editReply: async (r) => r };
test("82 unique commands survive Discord serialization", () => {
  assert.equal(new Set(commands.map((c) => c.name)).size, 82);
  for (const cmd of payload) {
    const data = A.transformCommand(cmd);
    assert.match(data.name, /^[a-z]{1,32}$/);
    for (const opt of data.options) {
      assert.ok(opt.type);
      assert.ok(opt.description);
      if (opt.choices) assert.ok(opt.choices.length <= 25);
    }
  }
});
test("preview is read-only and setup can resume without duplication", async () => {
  assert.equal(roles.length, 36);
  assert.equal(entries.length, 34);
  await assert.rejects(setup({ ...i, user: { id: "8" } }));
  const preview = await setup(i);
  assert.equal(cache.size, 0);
  const key = preview.components[0].components[0].custom_id.split(":")[2];
  await assert.rejects(setup(i, "confirm", "invalid"));
  await setup(i, "confirm", key);
  assert.equal(cache.size, 34);
  assert.equal(g.roles.cache.size, 36);
  const p = await plan(g);
  assert.equal(
    p.errors.length + p.missing.length + p.newRooms.length + p.changes.length,
    0,
  );
  for (const e of entries) {
    const a = perms(g, e);
    assert.equal(a[0].deny.includes(P.ViewChannel), e.i !== 0);
    assert.equal(
      a.some((x) => x.id === id("Verified")),
      e.i !== 6,
    );
    for (const x of a) {
      assert.ok(x.id);
      Bits.resolve(x.allow || []);
      Bits.resolve(x.deny || []);
    }
  }
  for (const build of Object.values(panels))
    assert.ok(build().embeds[0].description);
});
test("preview distinguishes public and private existing channels", async () => {
  const c = {
    id: "old",
    name: "old",
    isThread: () => false,
    manageable: true,
    permissionsFor: () => new Bits(P.Administrator),
    permissionOverwrites: { cache: new Collection() },
  };
  cache.set("old", c);
  assert.equal((await plan(g)).changes[0].keepOpen, true);
  c.permissionOverwrites.cache.set(g.id, { deny: new Bits(P.ViewChannel) });
  assert.equal((await plan(g)).changes.length, 0);
  cache.delete("old");
});
test("ordinary members cannot administer or self-assign privileged roles", async () => {
  const m = {
    guild: g,
    id: "8",
    roles: { cache: new Map([[id("Verified"), {}]]) },
  };
  assert.ok(can(m, "member"));
  assert.ok(!can(m, "admin"));
  assert.ok(!can(m, "owner"));
  const r = g.roles.cache.get(id("VIP"));
  r.permissions = new Bits(P.Administrator);
  await assert.rejects(toggle(m, "VIP", true), /unexpected permissions/);
});
test("levels and daily rewards, no negative transfers", () => {
  assert.equal(rank(0), "Baby Gorilla");
  assert.equal(rank(252450), "Supreme Kong");
  const p = player("a"),
    q = player("b");
  collect(p, day);
  assert.throws(() => collect(p, day + 100));
  assert.throws(() => transfer(p, q, -1));
  transfer(p, q, 50);
  assert.equal(q.coins, 50);
  assert.equal(p.coins, 50);
});
test("staff reports stay private and expire after 24 hours unless reopened", async (t) => {
  const logger = t.mock.method(cache.get(id("ticket-logs")), "send");
  const m = { id: "7", guild: g, roles: { cache: new Map() } },
    user = { ...i, user: { id: m.id, username: "kong.player_1" }, member: m };
  await openTicket(user, "Staff Report");
  const c = cache.last();
  user.channel = c;
  const original = c.parentId;
  assert.equal(c.name, "ticket-kong.player_1");
  assert.match(cache.get(original).name, /STAFF REPORTS/);
  const posts = [];
  c.send = async m => { posts.push(m); return {id:"notice"}; };
  assert.ok(!c.overwrites.some((x) => x.id === id("Support Team")));
  assert.ok(c.overwrites.some((x) => x.id === id("Management")));
  await assert.rejects(openTicket(user, "Staff Report"));
  await assert.rejects(ticketAction(user, "claim"));
  await ticketAction(user, "close");
  assert.match(cache.get(c.parentId).name, /CLOSED TICKETS/);
  const button = posts[0].components[1].components.find(b => b.label === "Delete");
  const stamp = button.custom_id.split(":")[1];
  await assert.rejects(ticketAction(user,"deleteTicket",stamp));
  const mod = { ...user, user:{id:"9"}, member:{id:"9", guild:g,roles:{cache:new Map([[id("Moderator"),true]])}} };
  await assert.rejects(ticketAction(mod,"deleteTicket",stamp));
  const owner = {...i, member:{id:"2",guild:g},channel:c};
  await assert.rejects(ticketAction(owner,"deleteTicket","stale"));
  await organizeTickets(g);
  assert.equal(posts.length,1);
  await ticketAction(user, "rate", 5);
  await assert.rejects(ticketAction(user, "rate", 4));
  const firstClose = get("ticket:" + c.id).closed;
  await cleanup(g, firstClose + day - 1);
  assert.ok(cache.has(c.id));
  assert.ok(existsSync("transcripts/tests/" + c.id + ".txt"));
  await ticketAction(
    { ...i, member: { id: "2", guild: g }, channel: c },
    "reopen",
  );
  await cleanup(g, firstClose + day);
  assert.equal(c.parentId,original);
  await assert.rejects(ticketAction(owner,"deleteTicket",stamp));
  assert.ok(cache.has(c.id));
  await ticketAction(user, "close");
  await cleanup(g, get("ticket:" + c.id).closed + day);
  assert.ok(!cache.has(c.id));
  assert.equal(get("ticket:" + c.id), undefined);
  assert.ok(!existsSync("transcripts/tests/" + c.id + ".txt"));
  assert.equal(logger.mock.callCount(), 0);
});
test("legacy tickets move once and moderators can delete closed support tickets", async () => {
  const c = await g.channels.create({name:"ticket-0042",type:0});
  let lookups = 0;
  g.client.users = { fetch: async userId => {
    assert.equal(userId, "11");
    lookups++;
    return { username: "rage_player" };
  }};
  c.setName = async name => { c.name = name; };
  const k = "ticket:" + c.id;
  let posts = 0;
  c.send = async () => ({id:String(++posts)});
  set(k,{type:"General Support",user:"11"});
  await organizeTickets(g);
  assert.equal(c.name, "ticket-rage_player");
  assert.match(cache.get(c.parentId).name,/SUPPORT TICKETS/);
  const closed = Date.now();
  set(k,{...get(k),closed});
  await organizeTickets(g);
  await organizeTickets(g);
  assert.equal(posts,1);
  assert.equal(lookups, 1);
  assert.match(cache.get(c.parentId).name,/CLOSED TICKETS/);
  const mod = {guild:g, user:{id:"9"}, member:{id:"9",guild:g,roles:{cache:new Map([[id("Moderator"),true]])}},channel:c};
  await ticketAction(mod,"deleteTicket",String(closed));
  assert.equal(get(k),undefined);
  assert.ok(!cache.has(c.id));
});
for (const type of ["General Support", "Staff Application"])
test(type + " logs show the creator and actual staff username without pinging", async (t) => {
  const logs = [];
  t.mock.method(cache.get(id("ticket-logs")), "send", async message => logs.push(message));
  const creatorId = type === "Staff Application" ? "99887767" : "99887766";
  const creator = { ...i, user: { id: creatorId, username: "kong.player" } };
  const channel = await createTicket(creator, type, "Private application answer");
  const agent = {
    ...i, channel,
    user: { id: "88776655", username: "mod_one" },
    member: { id: "88776655", guild: g, roles: { cache: new Map([[id("Moderator"), true]]) } },
  };
  await ticketAction(agent, "claim");
  await ticketAction(agent, "close");
  await ticketAction(agent, "reopen");
  assert.equal(logs.length, 4);
  assert.match(logs[0].content, /Opened by.*@kong\.player/);
  assert.match(logs[1].content, /Claimed by.*@mod_one/);
  assert.match(logs[2].content, /Closed by.*@mod_one/);
  assert.match(logs[2].content, /Opened by.*@kong\.player/);
  assert.match(logs[3].content, /Reopened by.*@mod_one/);
  for (const message of logs) {
    assert.ok(message.content.includes(type));
    assert.doesNotMatch(message.content, /9988776[67]|88776655|Private application answer/);
    assert.deepEqual(message.allowedMentions.parse, []);
  }
});
import { reset } from "./reset.js";
import { ChannelType as T } from "discord.js";
test("Stage grants moderation to event managers only among regular event participants", () => {
  const stage = entries.find((e) => e.type === T.GuildStageVoice);
  assert.equal(stage.label, "🎙️・KongRage Live");
  assert.equal(new Set(entries.map((e) => e.label)).size, 34);
  for (const e of entries)
    for (const overwrite of perms(g, e))
      assert.ok(!overwrite.allow?.includes(P.ManageRoles));
  const a = perms(g, stage);
  assert.ok(
    a.find((x) => x.id === id("Event Manager")).allow.includes(P.MuteMembers),
  );
  assert.ok(
    !a.find((x) => x.id === id("Verified")).allow.includes(P.ManageChannels),
  );
});
test("full rebuild requires owner, current preview and button confirmation before deletion", async () => {
  const before = cache.size;
  for (const c of cache.values()) c.manageable = true;
  g.fetch = async () => g;
  let moved = false;
  g.edit = async (data) => {
    assert.ok(cache.has(data.rulesChannel));
    assert.equal(cache.size, before + 34);
    moved = true;
  };
  for (const r of g.roles.cache.values())
    r.delete = async () => {
      assert.ok(moved);
      g.roles.cache.delete(r.id);
    };
  const interaction = {
    ...i,
    channelId: cache.first().id,
    isButton: () => true,
  };
  await assert.rejects(reset({ ...interaction, user: { id: "3" } }));
  const preview = async () =>
    (await reset(interaction)).components[0].components[0].custom_id.split(
      ":",
    )[2];
  const first = await preview();
  await assert.rejects(
    reset({ ...interaction, channelId: "other" }, "execute", first),
  );
  assert.equal(cache.size, before);
  await reset(interaction, "cancel", first);
  await assert.rejects(reset(interaction, "execute", first));
  const stale = await preview();
  cache.first().name = "changed";
  await assert.rejects(reset(interaction, "execute", stale));
  assert.equal(cache.size, before);
  const valid = await preview();
  await reset(interaction, "execute", valid);
  assert.ok(moved);
  assert.equal(cache.size, 34);
  assert.equal(g.roles.cache.size, 36);
  assert.ok(cache.has(id("KongRage Live")));
  await assert.rejects(reset(interaction, "execute", valid));
});
test("numbered voice migration keeps IDs, Stage, AFK and staff rooms and runs once", async () => {
  const existing = entries.filter(e => e.previousLabel);
  const ids = existing.map(e => id(e.name));
  const untouched = ["KongRage Live", "AFK", "Staff Meeting"].map(n => cache.get(id(n)));
  const names = untouched.map(c => c.name);
  cache.delete(id("Comp VC 2"));
  set("id:Comp VC 2", undefined);
  for (const e of existing) {
    const c = cache.get(id(e.name));
    c.rawPosition = 3;
    c.name = e.previousLabel;
    c.setName = async name => { c.name = name; };
  }
  await upgradeVoiceRooms(g);
  await upgradeVoiceRooms(g);
  assert.deepEqual([...ids,id("Comp VC 2")].map(k => cache.get(k).name),
    ["🔊・General VC 1","🔊・General VC 2","🏆・Comp VC 1","🏆・Comp VC 2"]);
  assert.deepEqual(untouched.map(c => c.name), names);
  assert.equal(cache.size, 34);
});
test("All 36 roles have unique emoji names and no permissions in their style", () => {
  const labels = roles.map((n) => roleStyle(n).name);
  assert.equal(new Set(labels).size, 36);
  for (const n of roles) {
    const s = roleStyle(n);
    assert.ok(s.name.includes("〡"));
    assert.ok(!("permissions" in s));
    assert.equal(typeof s.colors.primaryColor, "number");
  }
});
import { rolePermissions } from "./permissions.js";
test("one native admin and one mod, with no administrator bypass or privileged self-roles", async () => {
  const { admins, moderatorRoles, self, ranks, management } = await import(
    "./core.js"
  );
  assert.deepEqual(admins, ["Head Administrator"]);
  assert.deepEqual(moderatorRoles, ["Moderator"]);
  const admin = new Bits(rolePermissions(admins[0])),
    mod = new Bits(rolePermissions("Moderator"));
  for (const p of [
    P.KickMembers,
    P.ManageMessages,
    P.ModerateMembers,
    P.MoveMembers,
  ]) {
    assert.ok(admin.has(p));
    assert.ok(mod.has(p));
  }
  for (const p of [P.BanMembers, P.ManageChannels, P.ManageRoles]) {
    assert.ok(admin.has(p));
    assert.ok(!mod.has(p));
  }
  for (const n of roles)
    assert.ok(!new Bits(rolePermissions(n)).has(P.Administrator));
  for (const n of [...self, ...ranks, ...management, "VIP"])
    assert.equal(rolePermissions(n), 0n);
  assert.equal(ranks.length, 9);
  assert.equal(self.length, 6);
  assert.ok(new Bits(rolePermissions("Verified")).has(P.SendMessages));
});
