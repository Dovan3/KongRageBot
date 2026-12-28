import { roleLabel } from "./style.js";
import { types, self, applicationType } from "./core.js";
const sections = {
  Moderation: [
    "ban user reason|Ban a member",
    "kick user reason|Remove a member",
    "timeout user minutes reason|Temporarily restrict a member",
    "untimeout user|Remove a timeout",
    "warn user reason|Issue a warning",
    "warnings user|List member warnings",
    "clearwarnings user|Clear member warnings",
    "purge count|Delete up to 100 recent messages",
    "slowmode seconds|Set chat cooldown in seconds",
    "unban userid|Revoke a server ban",
    "nickname user text|Change a member nickname",
    "case caseid|Look up a moderation case",
    "cases user|Find recent moderation cases",
    "note user reason|Add a private staff note",
    "softban user reason|Remove a member and one day of messages",
  ],
  Tickets: [
    "ticket category|Open a private ticket",
    "claim|Take responsibility for a ticket",
    "close|Close this ticket",
    "reopen|Reopen this ticket",
    "transcript|Download ticket text",
    "rate stars|Rate support after closure",
    "tickets|Show your open tickets",
    "ticketinfo|Show current ticket details",
  ],
  Administration: [
    "setupserver|Preview the server setup",
    "resetserver|Preview a permanent rebuild with owner confirmation",
    "lock|Lock this community chat",
    "unlock|Restore chat permissions",
    "announce text|Publish a server announcement",
    "update text|Publish a game update",
    "roadmap text|Publish a roadmap item",
    "panel panel|Restore or refresh a bot panel",
    "givebadge user badge|Assign a community badge",
    "removebadge user badge|Remove a community badge",
    "audit|Check for missing setup items",
  ],
  Levels: [
    "level|Show your level, total XP and progress towards the next level",
    "rank ?user|Show level and XP",
    "leaderboard|Show top players by XP",
    "setxp user amount|Set member XP",
    "addxp user amount|Award member XP",
    "levels|List level rewards",
    "synclevel|Refresh your rank role",
  ],
  Bananas: [
    "daily|Collect 100 bananas every day",
    "balance ?user|Show a banana balance",
    "shop|Browse cosmetic rewards",
    "buy item|Purchase a profile decoration",
    "inventory|List your decorations",
    "equip item|Wear a profile decoration",
    "richest|Show top banana balances",
    "gift user amount|Send bananas to another player",
  ],
  Community: [
    "poll text|Start a yes or no vote",
    "suggest text|Post a suggestion",
    "lfg text|Find players",
    "bug text|Post a public bug report",
    "art text|Start a fan art post",
    "roles|Choose region and notification roles",
    "roll|Roll a die for fun",
    "coinflip|Flip a coin for fun",
    "choose first second|Pick one of two options",
    "profile ?user|View a player profile",
  ],
  Security: [
    "automod mode|Toggle automatic spam protection",
    "antispam count|Set messages allowed per spam window",
    "verify|Show the rules acceptance button",
    "security|View current protection settings",
    "report|Open a private player report",
    "staffreport|Contact management privately",
  ],
  Applications: [
    "apply|Apply for a staff position",
    "accept userid|Approve a pending application",
    "deny userid|Decline a pending application",
    "applications|List pending applications",
    "application|Show your latest application status",
  ],
  Events: [
    "event text|Create an event with a date and time in its description",
    "schedule|Show upcoming events",
    "join eventid|Join an event",
    "leave eventid|Leave an event",
    "cancelevent eventid|Cancel an event",
  ],
  Information: [
    "help|Browse commands by category",
    "userinfo ?user|Inspect a member",
    "serverinfo|View server statistics",
    "ping|Show gateway latency",
    "avatar ?user|Show a member avatar",
    "botinfo|Show bot statistics",
    "rules|Read community rules",
  ],
};
export const shop = {
  "Crimson Fang": 250,
  "Shadow Crown": 500,
  "Inferno Kong": 1000,
  VIP: 1500,
};
const choices = {
  category: [...types, applicationType],
  mode: ["on", "off"],
  item: Object.keys(shop),
  badge: [
    "Game Tester",
    "Bug Hunter",
    "Content Creator",
    "Partner",
    "VIP",
    "OG Member",
    "Artist",
  ],
  panel: [
    "welcome",
    "rules",
    "verify",
    "roles",
    "applications",
    "create-ticket",
  ],
};
const commands = [];
for (const [section, specs] of Object.entries(sections))
  for (const spec of specs) {
    const [s, description] = spec.split("|"),
      [name, ...args] = s.split(" ");
    let access =
      { Moderation: "mod", Administration: "admin" }[section] || "member";
    if (
      [
        "automod",
        "antispam",
        "setxp",
        "addxp",
        "clearwarnings",
        "ban",
        "softban",
        "unban",
      ].includes(name)
    )
      access = "admin";
    if (["accept", "deny", "applications"].includes(name)) access = "apply";
    if (["event", "cancelevent"].includes(name)) access = "event";
    if (["setupserver", "resetserver", "audit"].includes(name))
      access = "owner";
    if (["verify", "rules", "help"].includes(name)) access = "public";
    commands.push({
      name,
      description,
      section,
      access,
      options: args.map((a) => {
        const n = a.replace("?", ""),
          max = {
            minutes: 40320,
            seconds: 21600,
            count: name === "purge" ? 100 : 30,
            stars: 5,
            amount: 10000000,
            caseid: 2147483647,
            eventid: 2147483647,
          }[n];
        return {
          name: n,
          description: n === "userid" ? "Discord user ID" : n,
          required: !a.startsWith("?"),
          type: n === "user" ? 6 : max ? 4 : 3,
          ...(max
            ? {
                min_value:
                  n === "seconds" || name === "setxp"
                    ? 0
                    : name === "antispam"
                      ? 3
                      : 1,
                max_value: max,
              }
            : n === "user"
              ? {}
              : {
                  max_length:
                    n === "userid" ? 20 : name === "nickname" ? 32 : 450,
                }),
          ...(choices[n]
            ? {
                choices: choices[n].map((value) => ({
                  name: n === "badge" ? roleLabel(value) : value,
                  value,
                })),
              }
            : {}),
        };
      }),
    });
  }
export { commands };
export const payload = commands.map(({ section, access, ...c }) => c);
export function help() {
  return Object.keys(sections)
    .map(
      (s) =>
        "**" +
        s +
        "**\n" +
        commands
          .filter((c) => c.section === s)
          .map((c) => "/" + c.name)
          .join(" "),
    )
    .join("\n\n");
}
