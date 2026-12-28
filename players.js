import { roleLabel } from "./style.js";
import { rolePermissions } from "./permissions.js";
import {
  get,
  set,
  all,
  id,
  ranks,
  levels,
  config,
  has,
  check,
  day,
  locked,
  channel,
  log,
  can,
  card,
} from "./core.js";
import { shop } from "./commands.js";
export const player = (u) =>
  get("player:" + u, { xp: 0, coins: 0, items: [], daily: 0 });
const save = (u, p) => set("player:" + u, p);
// Each promotion costs 50 times the destination level, starting at level 2.
export const xpAt = (l) => 25 * (l - 1) * (l + 2);
export const level = (xp) =>
  Math.min(100, Math.floor((Math.sqrt(9 + (4 * xp) / 25) - 1) / 2));
export function progress(xp) {
  const l = level(xp);
  if (l === 100) return "🏆 Maximum level reached";
  const earned = xp - xpAt(l);
  const cost = xpAt(l + 1) - xpAt(l);
  const filled = Math.floor((10 * earned) / cost);
  return (
    "Level " +
    l +
    " → " +
    (l + 1) +
    "\n" +
    "🟥".repeat(filled) +
    "⬛".repeat(10 - filled) +
    "\n" +
    earned +
    " / " +
    cost +
    " XP • " +
    (cost - earned) +
    " XP to go"
  );
}
export const rank = (x) => ranks[levels.findLastIndex((l) => l <= level(x))];
export async function sync(m) {
  return locked("level:" + m.id, async () => {
    const current = rank(player(m.id).xp);
    for (const n of ranks)
      if (has(m, n) && n !== current) await m.roles.remove(id(n));
    if (!has(m, current)) await toggle(m, current, true);
  });
}
export async function toggle(m, n, add) {
  const r = m.guild.roles.cache.get(id(n));
  check(
    r?.editable &&
      (r.permissions.bitfield &
        ~(n === "Verified" ? rolePermissions(n) : 0n)) ===
        0n,
    "Role unavailable or has unexpected permissions. Ask the owner to check it.",
  );
  if (add) await m.roles.add(r);
  else await m.roles.remove(r);
}
export function collect(p, now) {
  check(
    now - p.daily >= day,
    "Daily reward already claimed. Try again <t:" +
      Math.ceil((p.daily + day) / 1000) +
      ":R>.",
  );
  p.coins += 100;
  p.daily = now;
}
export function transfer(p, q, amount) {
  check(
    Number.isSafeInteger(amount) && amount > 0 && p.coins >= amount,
    "Insufficient bananas.",
  );
  p.coins -= amount;
  q.coins += amount;
}
export async function players(i, n, o, target) {
  const u = i.user.id,
    p = player(u),
    q = player(target.id),
    item = o.item;
  if (n === "levels")
    return (
      levels
        .map((l, j) => "Level " + l + " • " + roleLabel(ranks[j]))
        .join("\n") +
      "\nEarn " +
      config.xpPerMessage +
      " XP per message. Level 2 costs 100 XP. Each following level costs 50 XP more."
    );
  if (n === "level" || n === "rank" || n === "profile")
    return card(
      target.username + " • " + roleLabel(rank(q.xp)),
      "Level " +
        level(q.xp) +
        " • " +
        q.xp +
        " total XP • " +
        q.coins +
        " 🍌\n" +
        progress(q.xp) +
        (q.equipped ? "\n" + q.equipped : ""),
    );
  if (n === "leaderboard" || n === "richest") {
    const key = n === "richest" ? "coins" : "xp";
    return (
      all("player:")
        .sort((a, b) => b[1][key] - a[1][key])
        .slice(0, 10)
        .map(([k, v], j) => j + 1 + ". <@" + k + "> • " + v[key])
        .join("\n") || "No players yet."
    );
  }
  if (n === "setxp" || n === "addxp" || n === "synclevel") {
    check(!target.bot);
    const m = await i.guild.members.fetch(target.id);
    if (n !== "synclevel") {
      const current = player(target.id);
      current.xp = o.amount + (n === "addxp" ? current.xp : 0);
      save(target.id, current);
      await log(
        i.guild,
        n + " by " + u + " for " + target.id + ": " + current.xp,
      );
    }
    await sync(m);
    return "Level role synchronized.";
  }
  if (n === "balance") return target.username + " • " + q.coins + " 🍌";
  if (n === "shop")
    return (
      "Cosmetics only • no cash value\n" +
      Object.entries(shop)
        .map(([k, v]) => k + " • " + v + " 🍌")
        .join("\n")
    );
  if (n === "inventory")
    return p.items.join(", ") || "Your inventory is empty.";
  if (n === "daily") collect(p, Date.now());
  if (n === "gift") {
    check(target.id !== u && !target.bot, "Choose another player.");
    transfer(p, q, o.amount);
    save(target.id, q);
  }
  if (n === "buy" && item === "VIP") {
    check(!has(i.member, "VIP"), "You already have VIP.");
  }
  if (n === "buy") {
    check(
      !p.items.includes(item) && p.coins >= shop[item],
      "Already owned or insufficient bananas.",
    );
    p.coins -= shop[item];
    p.items.push(item);
  }
  if (n === "equip") {
    check(p.items.includes(item), "Buy this item first.");
    p.equipped = item;
  }
  save(u, p);
  if (["buy", "equip"].includes(n) && item === "VIP")
    await toggle(i.member, "VIP", true);
  return "Saved • " + p.coins + " 🍌";
}
const recent = new Map();
export async function onMessage(m) {
  if (m.author.bot || !m.member || m.system || m.webhookId) return;
  const now = Date.now(),
    u = m.author.id;
  if (
    get("automod", true) &&
    !get("ticket:" + m.channelId) &&
    !can(m.member, "mod") &&
    !m.member.permissions.has("Administrator")
  ) {
    const times = (recent.get(u) || []).filter(
      (t) => now - t < config.spamSeconds * 1000,
    );
    times.push(now);
    recent.set(u, times);
    if (times.length > get("limit", config.spamMessages)) {
      if (m.deletable) await m.delete();
      if (times.length === get("limit", config.spamMessages) + 1) {
        if (m.member.moderatable)
          await m.member.timeout(60000, "Spam protection");
        await log(m.guild, "Spam threshold reached by " + u);
      }
      return;
    }
  }
  const p = player(u);
  p.xp += config.xpPerMessage;
  save(u, p);
  if (has(m.member, "Verified") && !has(m.member, rank(p.xp)))
    await sync(m.member);
}
