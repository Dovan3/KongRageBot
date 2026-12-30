import test from "node:test";
import assert from "node:assert/strict";
import { application, needsApplicationForm, moderation, events } from "./staff.js";
import { get, set, can, roles, groups } from "./core.js";
import { ticketAction } from "./tickets.js";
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
    user: { id: u, username: "kongcreator" },
    fields: {
      getTextInputValue: () => "I can help with bug reports and feedback.",
    },
    client: { users: { send: async () => {} } },
  };
test("staff applications create exactly one private ticket with reviewer controls", async () => {
  g.id = "guild";
  g.client = { user: { id: "bot" } };
  for (const name of [...groups.apply, ...groups.mod]) set("id:" + name, name);
  const posts = [];
  let created = 0;
  g.channels.create = async (data) => {
    if (data.type === 4) {
      const category = { ...data, id: "applications-category" };
      g.channels.cache.set(category.id, category);
      return category;
    }
    const room = {
      ...data,
      id: "private" + ++created,
      send: async (m) => posts.push(m),
    };
    g.channels.cache.set(room.id, room);
    return room;
  };
  assert.match(await application(i, "submit", {}), /<#private1>/);
  assert.match(await application(i, "submit", {}), /<#private1>/);
  assert.equal(created, 1);
  const room = g.channels.cache.get("private1");
  assert.equal(room.name, "application-kongcreator");
  assert.equal(room.parent, "applications-category");
  assert.match(g.channels.cache.get(room.parent).name, /STAFF APPLICATIONS/);
  assert.ok(room.permissionOverwrites[0].deny.includes(P.ViewChannel));
  assert.ok(room.permissionOverwrites.some((x) => x.id === u));
  assert.ok(
    room.permissionOverwrites.some((x) => x.id === "Application Manager"),
  );
  assert.ok(!room.permissionOverwrites.some((x) => x.id === "Support Team"));
  assert.match(posts[0].embeds[0].description, /bug reports/);
  const reviewer = {
    ...i,
    user: { id: "reviewer" },
    member: { id: "reviewer", guild: g, roles: { cache: new Map() } },
    channel: room,
    editReply: async (s) => s,
  };
  await assert.rejects(ticketAction(reviewer, "claim"));
  reviewer.member.roles.cache.set("Application Manager", true);
  await ticketAction(reviewer, "claim");
  await application(i, "accept", { userid: u });
  assert.equal(await application(i, "application", {}), "Accepted");
  assert.equal(get("app:" + u).answer, undefined);
  assert.match(posts.at(-1), /Accepted/);
});
test("legacy pending applications get a ticket and failures remain retryable", async () => {
  const user = { ...i, user: { id: "legacy", username: "legacy" } };
  set("app:legacy", {
    status: "Pending",
    answer: "Previously submitted answer",
  });
  const guild = {
    ...g,
    channels: {
      cache: new Map(),
      create: async () => {
        throw Error("No access");
      },
    },
  };
  await assert.rejects(
    application({ ...user, guild }, "application", {}),
    /No access/,
  );
  assert.equal(get("app:legacy").ticketId, undefined);
  await assert.rejects(
    application({ ...user, guild, user: { id: "new", username: "new" } }, "submit", {}),
    /No access/,
  );
  assert.equal(get("app:new"), undefined);
  assert.match(await application(user, "application", {}), /<#private2>/);
  assert.equal(get("app:legacy").answer, "Previously submitted answer");
});
test("deleted application tickets allow a fresh submission without duplicating live tickets", async () => {
  for (const admin of [true, false]) {
    const user = admin ? "admin-user" : "regular-user";
    const key = "app:" + user;
    const old = { status: "Pending", ticketId: "gone", answer: "Old answer" };
    set(key, old);
    const channels = { ...g.channels };
    const applicant = {
      ...i,
      guild: { ...g, channels },
      user: { id: user, username: user },
      member: { roles: { cache: new Map(admin ? [["Head Administrator", true]] : []) } },
    };
    assert.equal(needsApplicationForm(applicant), true);
    channels.fetch = async () => ({ id: "gone" });
    assert.match(await application(applicant, "submit", {}), /<#gone>/);
    channels.fetch = async () => { throw Object.assign(Error("No access"), {code: 50001}); };
    await assert.rejects(application(applicant, "submit", {}), /No access/);
    assert.deepEqual(get(key), old);
    channels.fetch = async () => { throw Object.assign(Error("Unknown channel"), {code: 10003}); };
    assert.match(await application(applicant, "application", {}), /\/apply/);
    assert.match(await application(applicant, "submit", {}), /private application ticket/);
    const saved = get(key);
    assert.equal(saved.answer, i.fields.getTextInputValue("answer"));
    assert.notEqual(saved.ticketId, old.ticketId);
    assert.equal(needsApplicationForm(applicant), false);
    assert.ok((await application(applicant, "submit", {})).includes(saved.ticketId));
  }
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
  assert.ok(!can(member, "admin"));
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
test("updates the existing ticket dropdown only once", async () => {
  const { upgradeTicketMenu } = await import("./tickets.js");
  const { types } = await import("./core.js");
  const menu = {
    customId: "ticket",
    options: types.map((value) => ({ value })),
  };
  let edits = 0;
  const message = {
    author: g.client.user,
    components: [{ components: [menu] }],
    edit: async (data) => {
      edits++;
      menu.options = data.components[0].components[0].options;
    },
  };
  set("id:create-ticket", "support");
  set("panel:create-ticket", "panel");
  g.channels.cache.set("support", { messages: { fetch: async () => message } });
  await upgradeTicketMenu(g);
  await upgradeTicketMenu(g);
  assert.equal(edits, 1);
  assert.equal(menu.options.at(-1).value, "Staff Application");
});
test("an existing seven-option menu receives the new 24-hour notice once", async () => {
  const { upgradeTicketMenu } = await import("./tickets.js");
  const { panels } = await import("./core.js");
  const panel = panels["create-ticket"]();
  const menu = {
    customId: "ticket",
    options: panel.components[0].components[0].options,
  };
  let edits = 0;
  const message = {
    author: { id: "bot" },
    components: [{ components: [menu] }],
    embeds: [
      {
        title: panel.embeds[0].title,
        description: "Closed tickets are retained for 30 days.",
      },
    ],
    edit: async (patch) => {
      edits++;
      assert.equal(patch.components, undefined);
      message.embeds = patch.embeds;
    },
  };
  set("id:create-ticket", "support");
  set("panel:create-ticket", "panel");
  const guild = {
    client: { user: { id: "bot" } },
    channels: {
      cache: new Map([
        ["support", { messages: { fetch: async () => message } }],
      ]),
    },
  };
  await upgradeTicketMenu(guild);
  await upgradeTicketMenu(guild);
  assert.equal(edits, 1);
  assert.match(message.embeds[0].description, /24 hours/);
});
test("the moderator role can handle all tickets except staff reports without recruitment authority", async () => {
  const { moderatorRoles, types, applicationType, management } = await import(
    "./core.js"
  );
  const { teamFor, syncModeratorAccess } = await import("./tickets.js");
  assert.equal(moderatorRoles.length, 1);
  const guild = {
    id: "guild",
    ownerId: "owner",
    roles: { cache: new Map() },
    channels: { cache: new Map() },
  };
  for (const name of moderatorRoles) {
    set("id:" + name, name);
    guild.roles.cache.set(name, true);
    assert.equal(
      can(
        { guild, id: "mod", roles: { cache: new Map([[name, true]]) } },
        "apply",
      ),
      false,
    );
  }
  for (const type of [...types, applicationType]) {
    const cache = new Map();
    const channel = {
      id: "test-" + type,
      type: 0,
      send: async () => {},
      permissionOverwrites: {
        cache,
        edit: async (role, access) => {
          assert.ok(moderatorRoles.includes(role));
          assert.equal(type === "Staff Report", false);
          assert.ok(
            access.ViewChannel &&
              access.SendMessages &&
              access.ReadMessageHistory,
          );
          cache.set(role, {
            allow: new Bits(Object.keys(access).map((k) => P[k])),
          });
        },
      },
    };
    guild.channels.cache.set(channel.id, channel);
    const key = "ticket:" + channel.id;
    const team = teamFor(type);
    assert.equal(team.length, new Set(team).size);
    for (const role of moderatorRoles) {
      set(key, { type, user: "applicant" });
      const mod = {
        guild,
        user: { id: "reviewer" },
        member: {
          id: "reviewer",
          guild,
          roles: { cache: new Map([[role, true]]) },
        },
        channel,
        editReply: async (s) => s,
      };
      if (type === "Staff Report") {
        assert.deepEqual(team, management);
        await assert.rejects(ticketAction(mod, "claim"));
      } else {
        assert.ok(team.includes(role));
        await ticketAction(mod, "claim");
      }
    }
  }
  assert.deepEqual(await syncModeratorAccess(guild), {
    checked: 6,
    updated: 6,
    failed: 0,
  });
  assert.deepEqual(await syncModeratorAccess(guild), {
    checked: 6,
    updated: 0,
    failed: 0,
  });
});
