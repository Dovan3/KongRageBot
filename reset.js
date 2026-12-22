import { ChannelType as T, PermissionFlagsBits as P } from "discord.js";
import { randomUUID, createHash } from "node:crypto";
import {
  all,
  set,
  get,
  id,
  channel,
  check,
  card,
  btn,
  row,
  roles,
  locked,
} from "./core.js";
import { entries, plan, provision } from "./setup.js";

const pending = new Map();
export const rebuilding = new Set();
const reason = "KongRage • owner-confirmed full rebuild";
export async function inspectReset(g) {
  const setup = await plan(g);
  const me = await g.members.fetchMe();
  const errors = setup.errors.filter((e) =>
    /^(Missing bot permission|Enable Community|Remove Administrator)/.test(e),
  );
  if (!me.permissions.has(P.ManageGuild))
    errors.push("Manage Server is required to move Community settings.");
  const rooms = [...g.channels.cache.values()].filter((c) => !c.isThread());
  const removable = [],
    kept = [];
  for (const r of g.roles.cache.values()) {
    if (r.id === g.id || r.managed || !r.editable) kept.push(r);
    else removable.push(r);
  }
  for (const c of rooms)
    if (!c.manageable)
      errors.push("Cannot manage #" + c.name + " • check bot access.");
  if (
    rooms.length + entries.length > 500 ||
    g.roles.cache.size + roles.length > 250
  )
    errors.push(
      "Not enough room to create the replacement before deleting old items.",
    );
  const describe = (x) => x.id + "  " + x.name;
  const details = [
    ...errors,
    "DELETE channels and categories, including their threads, posts, messages and active tickets:",
    ...rooms.map(describe).sort(),
    "DELETE roles and their assignments:",
    ...removable.map(describe).sort(),
    "KEEP protected or higher roles:",
    ...kept.map(describe).sort(),
    "KEEP members, bot database, saved transcripts and server identity. Reassign staff and verify again.",
    "MOVE Community rules and updates to the new rules and mod-logs channels.",
    "CREATE 40 roles and:",
    ...entries.map((e) => e.label),
  ].join("\n");
  return {
    rooms,
    removable,
    kept,
    errors,
    details,
    hash: createHash("sha256").update(details).digest("hex"),
  };
}
function verify(i, key) {
  const state = pending.get(i.guild.id);
  check(
    state &&
      state.user === i.user.id &&
      state.key === key &&
      state.until > Date.now() &&
      i.channelId === state.channel,
    "Preview expired. Run /resetserver again.",
  );
  return state;
}
export async function reset(i, action = "preview", key) {
  const g = i.guild;
  check(i.user.id === g.ownerId);
  return locked("setup", async () => {
    if (action === "cancel") {
      verify(i, key);
      pending.delete(g.id);
      return i.editReply("Rebuild cancelled.");
    }
    if (action === "preview") {
      const p = await inspectReset(g);
      if (p.errors.length)
        return i.editReply({
          content:
            "Rebuild blocked. Resolve the listed permissions or capacity issues first.",
          files: [{ attachment: Buffer.from(p.details), name: "blocked.txt" }],
        });
      const token = randomUUID();
      pending.set(g.id, {
        user: i.user.id,
        channel: i.channelId,
        hash: p.hash,
        key: token,

        until: Date.now() + 60000,
      });
      return i.editReply({
        ...card(
          "⚠️  Permanent rebuild • " + g.name,
          "**" +
            p.rooms.length +
            " channels and categories** and **" +
            p.removable.length +
            " roles** will be deleted, including all messages, forum posts, ticket channels and role assignments in the list. There is no undo.\n\nMembers and " +
            p.kept.length +
            " protected roles stay. Everyone must verify again. Reassign staff manually.\n\nCheck the deletion list. The red button starts the rebuild immediately and expires in 60 seconds.",
          [
            row(
              btn("reset:execute:" + token, "Delete & Rebuild", 4),
              btn("reset:cancel:" + token, "Cancel"),
            ),
          ],
        ),
        files: [
          { attachment: Buffer.from(p.details), name: "deletion-list.txt" },
        ],
      });
    }
    check(action === "execute" && i.isButton());
    const prev = verify(i, key);
    pending.delete(g.id);
    const fresh = await g.fetch();
    check(fresh.ownerId === i.user.id);
    const p = await inspectReset(g);
    check(
      !p.errors.length && p.hash === prev.hash,
      "Server changed. Run /resetserver again.",
    );
    await i.editReply(
      "Building replacement first. Check the new staff chat for the final report. This channel may disappear.",
    );
    rebuilding.add(g.id);
    try {
      const saved = [
        ...all("id:").map(([k, v]) => ["id:" + k, v]),
        ...all("panel:").map(([k, v]) => ["panel:" + k, v]),
      ];
      for (const [k] of saved) set(k, undefined);
      try {
        await provision(g, { missing: roles, newRooms: entries, changes: [] });
        check((await g.fetch()).ownerId === i.user.id);
        await g.edit({
          rulesChannel: id("rules"),
          publicUpdatesChannel: id("mod-logs"),
          reason,
        });
      } catch (e) {
        for (const prefix of ["id:", "panel:"])
          for (const [k] of all(prefix)) set(prefix + k, undefined);
        for (const [k, v] of saved) set(k, v);
        await i
          .editReply(
            "Rebuild interrupted before deletion. Check for partially created rooms or roles before retrying.",
          )
          .catch(() => {});
        throw e;
      }
      const failed = [];
      const priority = (c) =>
        c.id === i.channelId ? 2 : c.type === T.GuildCategory ? 1 : 0;
      for (const c of p.rooms.sort((a, b) => priority(a) - priority(b))) {
        try {
          await c.delete(reason);
          const ticket = get("ticket:" + c.id);
          if (ticket && !ticket.closed) set("ticket:" + c.id, undefined);
          set("lock:" + c.id, undefined);
        } catch (e) {
          failed.push("Channel " + c.id + " • " + e.code);
        }
      }
      for (const r of p.removable) {
        try {
          if (!r.editable || r.managed) throw { code: "protected" };
          await r.delete(reason);
        } catch (e) {
          failed.push("Role " + r.id + " • " + e.code);
        }
      }
      const result = failed.length
        ? "Rebuilt with exceptions. Review the attached IDs."
        : "Rebuild complete • 40 roles, 26 channels, 7 categories.";
      await channel(g, "staff-chat").send({
        content: result + " Reassign team roles and check verification.",
        files: failed.length
          ? [
              {
                attachment: Buffer.from(failed.join("\n")),
                name: "exceptions.txt",
              },
            ]
          : [],
      });
      console.log(result, failed);
    } finally {
      rebuilding.delete(g.id);
    }
  });
}
