import { PermissionFlagsBits as P } from "discord.js";
import {
  get,
  set,
  all,
  check,
  id,
  has,
  staff,
  channel,
  panels,
  log,
  card,
  config,
  locked,
} from "./core.js";
import { toggle } from "./players.js";
const format = ([k, c]) =>
  "#" +
  k +
  " • " +
  c.action +
  " • <@" +
  c.target +
  "> by <@" +
  c.by +
  "> • " +
  c.reason;
export async function moderation(i, n, o, target) {
  const g = i.guild,
    c = i.channel,
    u = i.user.id;
  if (n === "case") {
    const data = get("case:" + o.caseid);
    return data ? format([o.caseid, data]) : "Unknown case.";
  }
  if (n === "warnings" || n === "cases")
    return (
      all("case:")
        .filter(
          ([, v]) =>
            v.target === target.id &&
            (n === "cases" || (v.action === "warn" && !v.cleared)),
        )
        .sort((a, b) => b[0] - a[0])
        .slice(0, 10)
        .map(format)
        .join("\n")
        .slice(0, 1900) || "No matching cases."
    );
  if (["slowmode", "purge", "lock", "unlock"].includes(n))
    check(
      ["general", "media", "clips", "memes", "looking-for-group"].some(
        (k) => id(k) === c.id,
      ),
      "Use this in a community text channel.",
    );
  if (n === "purge") {
    const deleted = await c.bulkDelete(o.count, true);
    o.reason = deleted.size + " recent messages removed";
  } else if (n === "slowmode") await c.setRateLimitPerUser(o.seconds);
  else if (n === "lock" || n === "unlock") {
    const key = "lock:" + c.id,
      r = id("Verified");
    if (n === "lock") {
      check(!get(key), "Already locked.");
      const old = c.permissionOverwrites.cache.get(r);
      set(key, {
        value: old?.allow.has(P.SendMessages)
          ? true
          : old?.deny.has(P.SendMessages)
            ? false
            : null,
      });
      await c.permissionOverwrites.edit(r, { SendMessages: false });
    } else {
      check(get(key), "No saved lock.");
      await c.permissionOverwrites.edit(r, { SendMessages: get(key).value });
      set(key, undefined);
    }
  } else if (n === "unban") {
    check(/^\d{17,20}$/.test(o.userid), "Invalid user ID.");
    await g.members.unban(o.userid, "By " + u);
  } else {
    const m = await g.members.fetch(target.id);
    const position = (m) => staff.findIndex((k) => has(m, k));
    check(
      m.id !== u &&
        !m.user.bot &&
        m.id !== g.ownerId &&
        (u === g.ownerId ||
          (!m.permissions.has(P.Administrator) &&
            i.member.roles.highest.comparePositionTo(m.roles.highest) > 0 &&
            (position(m) < 0 || position(i.member) < position(m)))),
      "You cannot moderate this member.",
    );
    const reason = u + ": " + o.reason;
    if (n === "warn")
      await m.send("Warning in " + g.name + ": " + o.reason).catch(() => {
        o.reason += " (DM unavailable)";
      });
    if (n === "clearwarnings")
      for (const [k, v] of all("case:"))
        if (v.target === target.id && v.action === "warn")
          set("case:" + k, { ...v, cleared: true });
    if (n === "kick") await m.kick(reason);
    if (n === "ban" || n === "softban") {
      await m.ban({
        reason,
        deleteMessageSeconds: n === "softban" ? 86400 : 0,
      });
      if (n === "softban") await g.members.unban(m.id, "Softban completed");
    }
    if (n === "timeout" || n === "untimeout")
      await m.timeout(n === "timeout" ? o.minutes * 60000 : null, reason);
    if (n === "nickname") await m.setNickname(o.text);
  }
  const k = set("caseCount", get("caseCount", 0) + 1),
    v = set("case:" + k, {
      action: n,
      target: o.userid || o.user || c.id,
      by: u,
      reason: o.reason || o.text || String(o.minutes || o.seconds || "—"),
      time: Date.now(),
    });
  await log(g, format([k, v]));
  return "Saved case #" + k;
}
export async function admin(i, n, o, target) {
  const g = i.guild;
  if (n === "automod") set("automod", o.mode === "on");
  if (n === "antispam") set("limit", o.count);
  if (["security", "automod", "antispam"].includes(n))
    return (
      "AutoMod: " +
      (get("automod", true) ? "on" : "off") +
      " • " +
      get("limit", config.spamMessages) +
      " messages per " +
      config.spamSeconds +
      " seconds. Excess messages are removed with a 60-second timeout when permitted."
    );
  if (n === "givebadge" || n === "removebadge")
    await toggle(await g.members.fetch(target.id), o.badge, n === "givebadge");
  if (["announce", "update", "roadmap"].includes(n)) {
    const dest = {
      announce: "announcements",
      update: "game-updates",
      roadmap: "roadmap",
    }[n];
    await channel(g, dest).send(card(dest.toUpperCase(), o.text));
  }
  if (n === "panel") {
    const c = channel(g, o.panel),
      key = "panel:" + o.panel,
      old =
        get(key) &&
        (await c.messages.fetch(get(key)).catch((e) => {
          if (e.code !== 10008) throw e;
        }));
    if (old) await old.edit(panels[o.panel]());
    else set(key, (await c.send(panels[o.panel]())).id);
  }
  await log(g, n + " by " + i.user.id + " • " + target.id);
  return "Done.";
}
import { applicationType } from "./core.js";
import { createTicket } from "./tickets.js";
export function needsApplicationForm(i) {
  const app = get("app:" + i.user.id);
  return app?.status !== "Pending" ||
    Boolean(app.ticketId && !i.guild.channels.cache.has(app.ticketId));
}

async function applicationRoomExists(g, ticketId) {
  if (g.channels.cache.has(ticketId)) return true;
  try {
    return Boolean(await g.channels.fetch(ticketId));
  } catch (error) {
    // Missing access or a temporary Discord outage must not create duplicates.
    if (error.code === 10003) return false;
    throw error;
  }
}

export function applicationModal(i) {
  return i.showModal({
    custom_id: "submit",
    title: "Staff Application",
    components: [
      {
        type: 1,
        components: [
          {
            type: 4,
            custom_id: "answer",
            style: 2,
            label: "How would you help? No personal details.",
            min_length: 20,
            max_length: 800,
            required: true,
          },
        ],
      },
    ],
  });
}
export async function application(i, n, o) {
  const u = o.userid || i.user.id,
    key = "app:" + u;
  return locked(key, async () => {
    const current = get(key);
    if (
      n === "submit" ||
      (n === "application" && current?.status === "Pending")
    ) {
      const pending = current?.status === "Pending";
      if (pending && current.ticketId) {
        if (await applicationRoomExists(i.guild, current.ticketId))
          return "Pending • Your application ticket: <#" + current.ticketId + ">";
        if (n === "application")
          return "Your previous ticket was deleted. Use /apply to submit a new application.";
      }
      const answer = pending && !current.ticketId
        ? current.answer
        : i.fields.getTextInputValue("answer");
      const ticket = await createTicket(i, applicationType, answer);
      set(key, { status: "Pending", answer, ticketId: ticket.id });
      return "Pending • Your private application ticket: <#" + ticket.id + ">";
    }
    if (n === "application") return current?.status || "No application yet.";
    if (n === "applications") {
      const data = all("app:")
        .filter(([, a]) => a.status === "Pending")
        .map(
          ([k, a]) =>
            k +
            (a.ticketId
              ? " • https://discord.com/channels/" +
                i.guild.id +
                "/" +
                a.ticketId
              : "") +
            "\n" +
            a.answer,
        )
        .join("\n\n");
      return data
        ? {
            files: [
              { attachment: Buffer.from(data), name: "applications.txt" },
            ],
          }
        : "No pending applications.";
    }
    check(
      current?.status === "Pending",
      "No pending application for that user ID.",
    );
    const status = n === "accept" ? "Accepted" : "Declined";
    set(key, { status });
    if (current.ticketId) {
      const ticket = get("ticket:" + current.ticketId);
      const room = i.guild.channels.cache.get(current.ticketId);
      if (
        room &&
        ticket?.type === applicationType &&
        ticket.user === u &&
        !ticket.closed
      )
        await room
          .send("Application status: **" + status + "**")
          .catch(() => {});
    }
    await i.client.users
      .send(u, "Your staff application for " + i.guild.name + ": " + status)
      .catch(() => {});
    return status + ". Staff roles are assigned manually.";
  });
}
export async function events(i, n, o) {
  const u = i.user.id,
    k = "event:" + o.eventid,
    e = get(k);
  if (n === "event") {
    const num = set("eventCount", get("eventCount", 0) + 1);
    await channel(i.guild, "announcements").send(
      card("Event #" + num, o.text + "\nUse /join " + num + " to sign up."),
    );
    set("event:" + num, { text: o.text, users: [] });
    return "Published event #" + num;
  }
  if (n === "schedule")
    return (
      all("event:")
        .map(
          ([j, v]) =>
            "#" + j + " • " + v.text + " • " + v.users.length + " players",
        )
        .join("\n")
        .slice(0, 1950) || "No upcoming events."
    );
  check(e, "Event not found.");
  if (n === "cancelevent") {
    set(k, undefined);
    await channel(i.guild, "announcements").send(
      "Event #" + o.eventid + " cancelled.",
    );
    return "Event cancelled.";
  }
  e.users = e.users.filter((x) => x !== u);
  if (n === "join") e.users.push(u);
  set(k, e);
  return n === "join" ? "Joined event." : "Left event.";
}
