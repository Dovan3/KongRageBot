import { ChannelType, PermissionFlagsBits as P } from "discord.js";
import { mkdirSync, writeFileSync, rmSync } from "node:fs";
import {
  get,
  set,
  id,
  check,
  has,
  moderatorRoles,
  all,
  config,
  types,
  applicationType,
  panels,
  groups,
  management,
  admins,
  mods,
  card,
  btn,
  row,
  locked,
  log,
  channel,
} from "./core.js";
const dir = process.env.NODE_TEST_CONTEXT ? "transcripts/tests" : "transcripts";
if (!Number.isSafeInteger(config.retentionHours) || config.retentionHours < 1)
  throw new Error("retentionHours must be a positive whole number.");
const expiresAt = (closed) => closed + config.retentionHours * 3_600_000;
mkdirSync(dir, { recursive: true });
const teams = [
  ["Support Team", ...admins],
  mods,
  ["Support Team", "Developer", "Lead Developer", ...admins],
  mods,
  [...management, ...admins],
  management,
];
export async function upgradeTicketMenu(g) {
  const c = channel(g, "create-ticket"),
    messageId = get("panel:create-ticket");
  if (!c || !messageId) return;
  const message = await c.messages.fetch(messageId);
  if (message.author.id !== g.client.user.id) return;
  const menu = message.components[0]?.components[0];
  if (menu?.customId !== "ticket" || !menu.options) return;
  const expected = panels["create-ticket"]();
  const patch = {};
  if (
    menu.options.length === types.length &&
    menu.options.every((o) => types.includes(o.value))
  )
    patch.components = expected.components;
  const embed = message.embeds?.[0];
  if (
    embed?.title === expected.embeds[0].title &&
    embed.description !== expected.embeds[0].description
  )
    patch.embeds = expected.embeds;
  if (Object.keys(patch).length) {
    await message.edit(patch);
    console.log("Ticket panel updated.");
  }
}
export function teamFor(type) {
  const department =
    type === applicationType ? groups.apply : teams[types.indexOf(type)];
  if (!department || type === "Staff Report") return department;
  return [...new Set([...department, ...moderatorRoles])];
}
const ticketAccess = {
  ViewChannel: true,
  SendMessages: true,
  ReadMessageHistory: true,
  AttachFiles: true,
  EmbedLinks: true,
  UseApplicationCommands: true,
};
const allow = Object.keys(ticketAccess).map((name) => P[name]);

export async function syncModeratorAccess(g) {
  let updated = 0,
    failed = 0,
    checked = 0;
  for (const [channelId, ticket] of all("ticket:")) {
    if (!teamFor(ticket.type)?.includes("Moderator")) continue;
    const room = g.channels.cache.get(channelId);
    if (!room || room.type !== ChannelType.GuildText) continue;
    checked++;
    for (const key of moderatorRoles) {
      const roleId = id(key);
      if (!roleId || roleId === g.id || !g.roles.cache.has(roleId)) {
        failed++;
        continue;
      }
      const existing = room.permissionOverwrites.cache.get(roleId);
      if (existing?.allow.has(allow, false)) continue;
      try {
        await room.permissionOverwrites.edit(roleId, ticketAccess, {
          type: 0,
          reason: "KongRage moderator ticket access",
        });
        updated++;
      } catch (error) {
        failed++;
        console.error(
          "Could not sync moderator access",
          channelId,
          key,
          error.code,
        );
      }
    }
  }
  console.log(
    "Moderator ticket access:",
    checked,
    "channels checked,",
    updated,
    "role updates,",
    failed,
    "failures.",
  );
  return { checked, updated, failed };
}
const authorized = (m, t) =>
  m.id === m.guild.ownerId || teamFor(t.type)?.some((n) => has(m, n));
const file = (c) => dir + "/" + c + ".txt";
const controls = () =>
  row(
    btn("claim", "Claim"),
    btn("close", "Close", 4),
    btn("reopen", "Reopen", 3),
    btn("transcript", "Transcript"),
  );
async function history(c) {
  let before;
  const lines = [];
  do {
    const page = await c.messages.fetch({ limit: 100, before, cache: false });
    for (const m of page.values())
      lines.push(
        m.createdAt.toISOString() +
          " " +
          m.author.tag +
          " (" +
          m.author.id +
          "): " +
          m.content +
          " " +
          m.attachments.map((a) => a.name).join(" ") +
          " " +
          m.embeds.map((e) => e.description).join(" "),
      );
    before = page.size === 100 ? page.last().id : undefined;
  } while (before);
  return Buffer.from(lines.reverse().join("\n"));
}
export async function openTicket(i, type) {
  check(types.includes(type), "Choose a valid ticket category.");
  const c = await createTicket(i, type);
  return i.editReply("Your private ticket: <#" + c.id + ">");
}
export async function createTicket(i, type, applicationAnswer) {
  const applying = type === applicationType;
  check(
    !applying || applicationAnswer?.trim(),
    "An application answer is required.",
  );
  const g = i.guild,
    u = i.user.id;
  return locked("open:" + u, async () => {
    const active = all("ticket:").filter(
      ([k, t]) => t.user === u && !t.closed && g.channels.cache.has(k),
    );
    check(
      active.length < 3 && !active.some(([, t]) => t.type === type),
      "You already have an open ticket in this category or reached the three-ticket limit.",
    );
    check(
      Date.now() - get("lastTicket:" + u, 0) > 30000,
      "Please wait 30 seconds between tickets.",
    );
    const num = set("counter", get("counter", 0) + 1),
      team = teamFor(type),
      name =
        (applying ? "application-" : "ticket-") + String(num).padStart(4, "0");
    check(
      team.every((n) => id(n)),
      "Ticket roles are missing. Ask the server owner to check /audit.",
    );
    const c = await g.channels.create({
      name,
      type: ChannelType.GuildText,
      permissionOverwrites: [
        { id: g.id, type: 0, deny: [P.ViewChannel] },
        ...team.map((n) => ({ id: id(n), type: 0, allow })),
        {
          id: g.client.user.id,
          type: 1,
          allow: [...allow, P.ManageChannels],
        },
        { id: u, type: 1, allow },
      ],
    });
    try {
      await c.send({
        ...card(
          type,
          applying
            ? "**How would you help?**\n" +
                applicationAnswer +
                "\n\nRecruitment staff, moderators and administrators can access this application. Keep personal information private."
            : "Describe your issue here. Keep personal information private. " +
                (type === "Staff Report"
                  ? "Management and server administrators can access this report."
                  : "Moderators, administrators and the assigned support team can access this ticket."),
          [controls()],
        ),
        content: "<@" + u + ">",
        allowedMentions: { parse: [] },
      });
    } catch (error) {
      await c
        .delete("Could not initialize new ticket")
        .catch(() => console.error("Incomplete ticket", c.id));
      throw error;
    }
    set("ticket:" + c.id, { type, user: u });
    set("lastTicket:" + u, Date.now());
    if (type !== "Staff Report" && !applying)
      await log(g, name + " opened • " + type, "ticket-logs");
    return c;
  });
}
export async function ticketAction(i, action, value) {
  const c = i.channel,
    k = "ticket:" + c.id;
  return locked(k, async () => {
    const t = get(k);
    check(t, "Use this inside a ticket.");
    const team = authorized(i.member, t),
      own = i.user.id === t.user;
    check(team || own);
    if (action === "rate") {
      check(
        own && t.closed && !t.rating && [1, 2, 3, 4, 5].includes(+value),
        "Only the creator can rate a closed ticket once.",
      );
      t.rating = +value;
      set(k, t);
      await c.send("Support rating: " + value + "/5");
      return i.editReply("Thank you!");
    }
    if (action === "transcript") {
      check(team);
      const data = await history(c);
      check(data.length < 10000000, "Transcript too large for Discord.");
      return i.editReply({
        files: [{ attachment: data, name: c.name + ".txt" }],
      });
    }
    if (action === "claim") {
      check(
        team && !t.closed && !t.agent,
        "Only staff can claim an open, unclaimed ticket.",
      );
      t.agent = i.user.id;
      set(k, t);
      await c.send("Claimed by <@" + t.agent + ">.");
    }
    if (action === "close") {
      check(!t.closed, "Already closed.");
      await c.permissionOverwrites.edit(
        t.user,
        { SendMessages: false },
        { type: 1 },
      );
      t.closed = Date.now();
      set(k, t);
      await c.send(
        card(
          "Ticket closed",
          "The creator can rate this ticket. Staff can reopen it. This channel and its saved transcript will be deleted after " +
            config.retentionHours +
            " hours (<t:" +
            Math.ceil(expiresAt(t.closed) / 1000) +
            ":R>).",
          [
            row(...[1, 2, 3, 4, 5].map((n) => btn("rate:" + n, n + " ★"))),
            controls(),
          ],
        ),
      );
      writeFileSync(file(c.id), await history(c));
    }
    if (action === "reopen") {
      check(team && t.closed, "Only staff can reopen a closed ticket.");
      await c.permissionOverwrites.edit(
        t.user,
        { SendMessages: true },
        { type: 1 },
      );
      delete t.closed;
      delete t.rating;
      set(k, t);
      rmSync(file(c.id), { force: true });
      await c.send("Ticket reopened.");
    }
    if (t.type !== "Staff Report" && t.type !== applicationType)
      await log(
        i.guild,
        c.name + " • " + action + " by " + i.user.id,
        "ticket-logs",
      );
    return i.editReply("Ticket updated.");
  });
}
export async function cleanup(g, now = Date.now()) {
  for (const [k, t] of all("ticket:"))
    if (t.closed && now >= expiresAt(t.closed))
      await locked("ticket:" + k, async () => {
        // A ticket can be reopened while an earlier channel is being deleted.
        if (get("ticket:" + k)?.closed !== t.closed) return;
        const c = await g.channels.fetch(k).catch((e) => {
          if (e.code !== 10003) throw e;
        });
        if (c && c.guildId && c.guildId !== g.id) return;
        if (c) await c.delete("Ticket retention period ended");
        rmSync(file(k), { force: true });
        set("ticket:" + k, undefined);
      }).catch((e) => console.error("Cleanup failed", e.code));
}
