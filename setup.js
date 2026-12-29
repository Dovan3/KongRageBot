import { roleLabel, roleStyle } from "./style.js";
import { rolePermissions } from "./permissions.js";
import {
  ChannelType as T,
  PermissionFlagsBits as P,
  PermissionsBitField as Bits,
  OverwriteType as O,
} from "discord.js";
import { createHash } from "node:crypto";
import {
  get,
  set,
  id,
  roles,
  staff,
  mods,
  admins,
  groups,
  channel,
  panels,
  check,
  card,
  row,
  btn,
  locked,
} from "./core.js";
export const layout = {
  "🩸 START HERE": "welcome rules verify",
  "📢 INFORMATION": "announcements game-updates roadmap roles",
  "🦍 COMMUNITY": "general media clips memes looking-for-group",
  "📂 FORUMS": "suggestions bug-reports fan-art",
  "🎫 SUPPORT": "create-ticket applications",
  "🔊 VOICE CHANNELS": "KongRage Live|Jungle Lounge|Rage Room|Gaming Squad|Comp VC 2|AFK",
  "🔒 STAFF ONLY": "staff-chat|mod-logs|ticket-logs|Staff Meeting",
};
export const entries = Object.entries(layout).flatMap(([parent, s], i) => [
  { name: parent, type: T.GuildCategory, i },
  ...s.split(s.includes("|") ? "|" : " ").map((name) => ({
    name,
    parent,
    i,
    type:
      name === "KongRage Live"
        ? T.GuildStageVoice
        : i === 3
          ? T.GuildForum
          : i === 5 || name === "Staff Meeting"
            ? T.GuildVoice
            : T.GuildText,
  })),
]);
const icons =
  "👋 📜 ✅ 📣 🧬 🗺️ 🎭 💬 📸 🎬 🗿 🎮 💡 🐛 🎨 🎫 📝 🎙️ 🌴 🔥 🎧 🏆 💤 🛡️ 📋 🧾 🔒".split(
    " ",
  );
let index = 0;
for (const e of entries)
  e.label = e.parent
    ? icons[index++] + "・" + e.name
    : e.name.replace(" ", " ━━ ");
// Preserve the original storage keys and pinned IDs across the rename.
const renamed = new Map([
  ["Jungle Lounge", "🔊・General VC 1"],
  ["Rage Room", "🔊・General VC 2"],
  ["Gaming Squad", "🏆・Comp VC 1"],
]);
for (const e of entries) {
  if (!renamed.has(e.name)) continue;
  e.previousLabel = e.label;
  e.label = renamed.get(e.name);
}

export async function upgradeVoiceRooms(g) {
  const extra = entries.find(e => e.name === "Comp VC 2");
  const category = channel(g, extra.parent);
  if (category?.type !== T.GuildCategory) return;
  let changed = 0;
  for (const e of entries.filter(e => e.previousLabel)) {
    const room = channel(g, e.name);
    if (room?.type !== T.GuildVoice || room.parentId !== category.id) return;
    if (room.name === e.label) continue;
    if (room.name !== e.previousLabel) return;
    await room.setName(e.label, "Number KongRage voice channels");
    changed++;
  }
  if (!id(extra.name) && !g.channels.cache.some(c => c.name === extra.label)) {
    if (![...staff, "Verified"].every(n => g.roles.cache.has(id(n)))) return;
    const first = channel(g, "Gaming Squad");
    const room = await g.channels.create({
      name: extra.label,
      type: extra.type,
      parent: category.id,
      position: first.rawPosition + 1,
      permissionOverwrites: perms(g, extra),
      reason: "Add second competitive voice channel",
    });
    set("id:" + extra.name, room.id);
    changed++;
  }
  console.log("Numbered voice rooms updated:", changed);
}
const topics = {
  general: "Welcome to the jungle. Chat, meet players and keep it friendly.",
  "looking-for-group":
    "Find your squad • Include your region, mode and start time.",
  suggestions: "One idea per post • Explain how it improves the game.",
  "bug-reports":
    "Public reports only • Include your headset and steps to reproduce. Use a private ticket for sensitive issues.",
  "fan-art": "Share your original work and credit collaborators.",
  clips: "Post highlights, speedruns and close calls.",
  verify: "Read the rules and unlock the server below.",
};
const readonly = [
  P.SendMessages,
  P.CreatePublicThreads,
  P.CreatePrivateThreads,
  P.SendMessagesInThreads,
  P.AddReactions,
];
export function perms(g, { i, name }) {
  const gate = i === 0,
    privateRoom = i === 6,
    readOnly = [0, 1, 4].includes(i) || name.endsWith("-logs");
  const allows =
    name === "mod-logs"
      ? mods
      : name === "ticket-logs"
        ? [...admins, "Support Team"]
        : privateRoom
          ? staff
          : ["Verified", ...staff];
  const out = [
    {
      id: g.id,
      type: 0,
      allow: gate ? [P.ViewChannel, P.ReadMessageHistory] : [],
      deny: [...(gate ? [] : [P.ViewChannel]), ...(readOnly ? readonly : [])],
    },
    {
      id: g.client.user.id,
      type: 1,
      allow: [
        P.ViewChannel,
        P.ManageChannels,

        P.ReadMessageHistory,
        P.SendMessages,
        P.EmbedLinks,
        P.AttachFiles,
        P.ManageMessages,
        P.SendMessagesInThreads,
      ],
    },
  ];
  for (const n of allows)
    out.push({
      id: id(n),
      type: 0,
      allow: [
        P.ViewChannel,
        P.ReadMessageHistory,
        P.UseApplicationCommands,
        ...(name === "KongRage Live"
          ? [
              P.RequestToSpeak,
              ...(groups.event.includes(n)
                ? [P.ManageChannels, P.MuteMembers, P.MoveMembers]
                : []),
            ]
          : []),
        ...(readOnly
          ? admins.includes(n) && !name.endsWith("-logs")
            ? [P.SendMessages]
            : []
          : [
              P.SendMessages,
              P.SendMessagesInThreads,
              P.AddReactions,
              P.AttachFiles,
              P.EmbedLinks,
              P.Connect,
              P.Speak,
              P.Stream,
            ]),
      ],
    });
  return out;
}
const previews = new Map();
export async function plan(g) {
  await g.roles.fetch();
  await g.channels.fetch();
  const me = await g.members.fetchMe(),
    errors = [],
    lines = [],
    missing = [],
    newRooms = [],
    changes = [];
  for (const p of [
    "MuteMembers",
    "MoveMembers",
    "RequestToSpeak",
    "ManageNicknames",
    "ManageChannels",
    "ManageRoles",
    "ViewChannel",
    "SendMessages",
    "ReadMessageHistory",
    "EmbedLinks",
    "AttachFiles",
    "ManageMessages",
    "ModerateMembers",
    "KickMembers",
    "BanMembers",
    "ManageThreads",
    "SendMessagesInThreads",
    "CreatePublicThreads",
    "CreatePrivateThreads",
    "Connect",
    "Speak",
    "Stream",
    "UseApplicationCommands",
    "AddReactions",
  ])
    if (!me.permissions.has(P[p])) errors.push("Missing bot permission: " + p);
  if (g.roles.everyone.permissions.has(P.Administrator, false))
    errors.push("Remove Administrator from @everyone before setup.");
  if (!g.features.includes("COMMUNITY"))
    errors.push("Enable Community in Server Settings to create forums.");
  for (const n of roles) {
    const existing = g.roles.cache.get(id(n));
    if (existing) {
      if (
        !staff.includes(n) &&
        ((existing.permissions?.bitfield ?? 0n) & ~rolePermissions(n)) !== 0n
      )
        errors.push("Remove extra server permissions from " + n);
      if (!existing.editable) errors.push("Move the bot above " + n);
      continue;
    }
    if (
      g.roles.cache.some((r) =>
        [n, roleLabel(n)].some(
          (label) => label.toLowerCase() === r.name.toLowerCase(),
        ),
      )
    )
      errors.push(
        "Role name conflict: " + n + " (rename the existing role first)",
      );
    missing.push(n);
  }
  const owned = new Set(entries.map((e) => id(e.name)).filter(Boolean));
  for (const e of entries) {
    const c = channel(g, e.name);
    if (c) {
      if (c.type !== e.type) errors.push("Wrong channel type: " + e.name);
      continue;
    }
    if (
      g.channels.cache.some(
        (c) => c.name.toLowerCase() === e.label.toLowerCase(),
      )
    )
      errors.push(
        "Channel name conflict: " +
          e.name +
          " (rename the existing channel first)",
      );
    newRooms.push(e);
  }
  for (const c of g.channels.cache.values()) {
    if (
      owned.has(c.id) ||
      get("ticket:" + c.id) ||
      c.isThread() ||
      c.type === T.GuildCategory
    )
      continue;
    const base = c.permissionOverwrites.cache.get(g.id),
      unverified = c.permissionOverwrites.cache.get(id("Unverified"));
    if (base?.deny.has(P.ViewChannel) && !unverified?.allow.has(P.ViewChannel))
      continue;
    const keepOpen =
      !base?.deny.has(P.ViewChannel) &&
      g.roles.everyone.permissions.has(P.ViewChannel) &&
      !c.permissionOverwrites.cache
        .get(id("Verified"))
        ?.deny.has(P.ViewChannel);
    const explicit = c.permissionOverwrites.cache
      .filter(
        (x) =>
          x.id !== g.id &&
          x.id !== id("Verified") &&
          x.id !== id("Unverified") &&
          x.allow?.has(P.ViewChannel),
      )
      .map((x) => x.id);
    if (explicit.length)
      lines.push(
        "#" +
          c.name +
          ": other grants that can bypass verification: " +
          explicit.join(", "),
      );
    if (!c.manageable || !c.permissionsFor(me).has(P.ManageRoles))
      errors.push("Cannot edit " + c.name);
    changes.push({ c, keepOpen });
    lines.push(
      "#" +
        c.name +
        " (" +
        c.id +
        "): deny View Channel for @everyone and Unverified" +
        (keepOpen ? ", allow Verified" : "") +
        ". Other explicit grants remain. May detach from category sync.",
    );
  }
  const details = [
    ...errors,
    ...lines,
    "New roles: " + missing.map(roleLabel).join(", "),
    "New channels and categories: " + newRooms.map((e) => e.name).join(", "),
    "Missing welcome, rule and action panels will be posted. No deletions.",
  ].join("\n");
  return {
    errors,
    missing,
    newRooms,
    changes,
    details,
    key: createHash("sha256").update(details).digest("hex").slice(0, 20),
  };
}
export async function setup(i, action, key) {
  const g = i.guild;
  check(i.user.id === g.ownerId);
  if (action === "cancel") {
    previews.delete(g.id);
    return i.editReply("Setup cancelled.");
  }
  return locked("setup", async () => {
    const p = await plan(g);
    if (!action || action === "details") {
      if (!action)
        previews.set(g.id, { key: p.key, until: Date.now() + 600000 });
      if (action || p.errors.length)
        return i.editReply({
          components: p.errors.length
            ? [row(btn("reset:preview", "Full rebuild…", 4))]
            : [],
          content: p.errors.length
            ? "Setup blocked. Resolve these items and run /setupserver again."
            : "Review the proposed changes.",
          files: [{ attachment: Buffer.from(p.details), name: "preview.txt" }],
        });
      return i.editReply({
        ...card(
          "Server Setup • Preview",
          p.missing.length +
            " new roles • " +
            p.newRooms.filter((e) => e.parent).length +
            " new channels • " +
            p.newRooms.filter((e) => !e.parent).length +
            " new categories\n" +
            p.changes.length +
            " existing channels to restrict. Existing role and user grants can still allow access. No deletions. Review the attachment before confirming.",
          [
            row(
              btn("setup:confirm:" + p.key, "Confirm Setup", 3),
              btn("setup:cancel", "Cancel", 4),
              btn("setup:details", "View Details"),
              btn("reset:preview", "Full rebuild…", 4),
            ),
          ],
        ),
        files: [{ attachment: Buffer.from(p.details), name: "preview.txt" }],
      });
    }
    const prev = previews.get(g.id);
    check(
      action === "confirm" &&
        prev?.key === key &&
        prev.until > Date.now() &&
        key === p.key &&
        !p.errors.length,
      "Preview expired or server changed. Run /setupserver again.",
    );
    previews.delete(g.id);
    await i.editReply("Setup running. Discord may take a few minutes.");
    await provision(g, p);
    return i.editReply(
      "Setup complete. Check the channels using View Server As Role. Assign team roles manually.",
    );
  });
}
export async function provision(g, p) {
  for (const n of p.missing) {
    const r = await g.roles.create({
      ...roleStyle(n),
      permissions: rolePermissions(n),
      reason: "KongRage setup",
    });
    set("id:" + n, r.id);
  }
  if (p.missing.length === roles.length)
    await g.roles.setPositions(
      roles.map((n, j) => ({ role: id(n), position: roles.length - j })),
    );
  for (const e of p.newRooms) {
    const c = await g.channels.create({
      name: e.label,
      topic: topics[e.name],
      type: e.type,
      parent: e.parent ? id(e.parent) : undefined,
      permissionOverwrites: perms(g, e),
      reason: "KongRage setup",
    });
    set("id:" + e.name, c.id);
  }
  for (const { c, keepOpen } of p.changes) {
    if (keepOpen)
      await c.permissionOverwrites.edit(
        id("Verified"),
        { ViewChannel: true },
        { type: O.Role },
      );
    await c.permissionOverwrites.edit(
      id("Unverified"),
      { ViewChannel: false },
      { type: O.Role },
    );
    await c.permissionOverwrites.edit(
      g.id,
      { ViewChannel: false },
      { type: O.Role },
    );
  }
  for (const [n, build] of Object.entries(panels)) {
    const c = channel(g, n),
      k = "panel:" + n;
    if (
      get(k) &&
      (await c.messages.fetch(get(k)).catch((e) => {
        if (e.code !== 10008) throw e;
      }))
    )
      continue;
    set(k, (await c.send(build())).id);
  }
}
