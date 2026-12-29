import { shortLabel } from "./style.js";
import { DatabaseSync } from "node:sqlite";
import { mkdirSync } from "node:fs";
import config from "./config.json" with { type: "json" };
export { config };
mkdirSync("database", { recursive: true });
const db = new DatabaseSync(
  process.env.NODE_TEST_CONTEXT ? ":memory:" : "database/kongrage.sqlite",
);
db.exec("CREATE TABLE IF NOT EXISTS data(k TEXT PRIMARY KEY,v TEXT NOT NULL)");
const read = db.prepare("SELECT v FROM data WHERE k=?"),
  write = db.prepare("INSERT OR REPLACE INTO data VALUES(?,?)"),
  list = db.prepare("SELECT k,v FROM data WHERE k GLOB ?");
export const get = (k, d) => JSON.parse(read.get(k)?.v ?? "null") ?? d;
export function set(k, v) {
  if (v === undefined) db.prepare("DELETE FROM data WHERE k=?").run(k);
  else write.run(k, JSON.stringify(v));
  return v;
}
export const all = (p) =>
  list.all(p + "*").map((r) => [r.k.slice(p.length), JSON.parse(r.v)]);
export function saveMissingMappings(rows) {
  db.exec("BEGIN IMMEDIATE");
  try {
    for (const [k, v] of rows) {
      if (get(k) && get(k) !== v)
        throw new Error("Existing mapping changed during recovery");
      set(k, v);
    }
    db.exec("COMMIT");
  } catch (error) {
    db.exec("ROLLBACK");
    throw error;
  }
}
export class PublicError extends Error {}
export function check(ok, msg = "You do not have access to this action.") {
  if (!ok) throw new PublicError(msg);
}
const busy = new Set();
export async function locked(key, fn) {
  check(!busy.has(key), "Already working on this. Try again shortly.");
  busy.add(key);
  try {
    return await fn();
  } finally {
    busy.delete(key);
  }
}
export const id = (n) => get("id:" + n),
  channel = (g, n) => g.channels.cache.get(id(n)),
  has = (m, n) => !!id(n) && m.roles.cache.has(id(n));
export const roles =
  "Owner|Co-Owner|Lead Developer|Developer|Management|Head Administrator|Moderator|Support Team|Application Manager|Event Manager|Game Tester|Bug Hunter|Content Creator|Partner|VIP|Server Booster|OG Member|Artist|Supreme Kong|Apex Predator|Shadow Gorilla|Silverback|Bloodfang|Rage Beast|Jungle Hunter|Wild Monkey|Baby Gorilla|Europe|North America|Asia & Oceania|Announcement Ping|Event Ping|Update Ping|Verified|Unverified|Bots".split(
    "|",
  );
export const levels = [1, 5, 10, 20, 30, 40, 50, 75, 100],
  ranks = roles
    .slice(roles.indexOf("Supreme Kong"), roles.indexOf("Europe"))
    .reverse(),
  self = roles.slice(roles.indexOf("Europe"), roles.indexOf("Verified"));
export const management = ["Owner", "Co-Owner", "Management"],
  admins = ["Head Administrator"],
  moderatorRoles = ["Moderator"],
  mods = [...admins, ...moderatorRoles],
  staff = roles.slice(0, roles.indexOf("Game Tester"));
export const groups = {
  owner: [],
  admin: admins,
  mod: mods,
  apply: [...admins, "Application Manager"],
  event: [...admins, "Event Manager"],
  member: ["Verified", ...staff],
};
export const can = (m, key) =>
  m.id === m.guild.ownerId || groups[key]?.some((n) => has(m, n));
export const card = (title, description, components = []) => ({
  embeds: [
    {
      title,
      description,
      color: config.color,
      footer: { text: config.name + " • Enter the jungle. Unleash your rage." },
    },
  ],
  components,
});
export const row = (...components) => ({ type: 1, components }),
  btn = (custom_id, label, style = 2) => ({ type: 2, custom_id, label, style }),
  menu = (custom_id, labels, placeholder) =>
    row({
      type: 3,
      custom_id,
      placeholder,
      options: labels.map((label, j) => ({
        label: shortLabel(label),
        value: label,
        emoji: {
          name: (custom_id === "ticket"
            ? ["📩", "🚨", "🐛", "⚖️", "🤝", "🔒", "📋"]
            : ["🇪🇺", "🌎", "🌏", "📢", "🎉", "🔔"])[j],
        },
      })),
    });
export const applicationType = "Staff Application";
export const types = [
  "General Support",
  "Player Report",
  "Bug Report",
  "Ban Appeal",
  "Partnership",
  "Staff Report",
];
export const panels = {
  welcome: () =>
    card(
      "🦍  " + config.name.toUpperCase() + "  /  WELCOME",
      "**Your first run starts here.**\n\n📜  Read <#" +
        id("rules") +
        ">\n✅  Unlock the jungle in <#" +
        id("verify") +
        ">\n🎭  Pick your roles in <#" +
        id("roles") +
        ">\n🎙️  Catch live events in <#" +
        id("KongRage Live") +
        ">",
    ),
  rules: () =>
    card(
      "📜  COMMUNITY  /  Rules",
      "1. Respect other players. No harassment, hate or threats.\n2. Keep content safe for all ages. Protect personal information.\n3. No spam, scams or unsolicited advertising.\n4. Play fair. No cheating or griefing.\n5. Keep reports private and follow staff instructions.",
    ),
  verify: () =>
    card(
      "🔐  ACCESS  /  Enter the Jungle",
      "Read the server rules. Click below to accept them and unlock community channels.",
      [row(btn("verify", "✅ Accept Rules & Verify", 3))],
    ),
  roles: () =>
    card(
      "🎭  PROFILE  /  Choose your roles",
      "Select a region or notification to add or remove it.",
      [menu("roles", self, "Toggle a role")],
    ),
  "create-ticket": () =>
    card(
      "🎫  SUPPORT  /  Private tickets",
      "Select a category for a private ticket. Ban appeals are for game bans. Moderators can access all tickets including staff applications, except Staff Reports. Staff Reports go to management. Server owners and Discord administrators can access private channels. Closed tickets are retained for " +
        config.retentionHours +
        " hours, then the channel and saved transcript are deleted. Authorized staff can delete both sooner.",
      [menu("ticket", [...types, applicationType], "Select a category")],
    ),
  applications: () =>
    card(
      "🛡️  STAFF  /  Join the team",
      "Tell us how you would help the community. Do not include personal details.",
      [row(btn("apply", "Apply for Staff", 4))],
    ),
};
export async function log(g, text, name = "mod-logs") {
  const c = channel(g, name);
  if (c)
    await c
      .send({ content: text.slice(0, 1950), allowedMentions: { parse: [] } })
      .catch((e) => console.error("Log failed", e.code));
}
export const day = 86400000;
