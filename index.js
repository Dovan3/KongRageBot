import { createServer } from "node:net";
import { roleLabel } from "./style.js";
import { reset, rebuilding } from "./reset.js";
import {
  Client,
  GatewayIntentBits as I,
  Events,
  Partials,
  MessageFlags,
} from "discord.js";
import { existsSync } from "node:fs";
import { randomInt } from "node:crypto";
import {
  check,
  PublicError,
  can,
  channel,
  id,
  has,
  get,
  set,
  all,
  config,
  card,
  panels,
  locked,
  self,
} from "./core.js";
import { setup, plan, upgradeVoiceRooms } from "./setup.js";
import { commands, payload, help } from "./commands.js";
import { players, toggle, onMessage, sync } from "./players.js";
import {
  moderation,
  admin,
  applicationModal,
  needsApplicationForm,
  application,
  events,
} from "./staff.js";
import {
  openTicket,
  ticketAction,
  cleanup,
  upgradeTicketMenu,
  organizeTickets,
  syncModeratorAccess,
} from "./tickets.js";
import { announceMember } from "./welcome.js";
import { applicationType } from "./core.js";
import { recoverMappings } from "./recovery.js";
if (existsSync(".env")) process.loadEnvFile(".env");
const { GUILD_ID, DISCORD_TOKEN } = process.env;
if (!/^\d{17,20}$/.test(GUILD_ID) || !DISCORD_TOKEN) {
  console.error("Set DISCORD_TOKEN and GUILD_ID in .env first.");
  process.exit(1);
}
if (get("guild") && get("guild") !== GUILD_ID) {
  console.error("Use a separate folder and database for each server.");
  process.exit(1);
}
if (process.platform === "win32") {
  const instance = createServer((socket) => socket.end());
  await new Promise((resolve) => {
    instance.once("error", (e) => {
      console.error(
        e.code === "EADDRINUSE" ? "KongRage is already running." : e.message,
      );
      process.exit(1);
    });
    instance.listen("\\\\.\\pipe\\kongrage-" + GUILD_ID, resolve);
  });
  instance.unref();
}
const client = new Client({
  partials: [Partials.GuildMember],
  intents: [I.Guilds, I.GuildMembers, I.GuildMessages, I.MessageContent],
  allowedMentions: { parse: [], repliedUser: false },
});
const fail = (e) =>
  console.error(
    "Discord error:",
    e.name,
    e.code || "",
    String(e.message).replaceAll(DISCORD_TOKEN, "[hidden]").slice(0, 350),
  );
client.on("error", fail);
client.once(Events.ClientReady, async () => {
  try {
    const g = client.guilds.cache.get(GUILD_ID);
    check(g, "Invite the bot to your server and check GUILD_ID.");
    set("guild", g.id);
    console.log(await recoverMappings(g));
    await upgradeVoiceRooms(g).catch(fail);
    await g.commands.set(payload);
    await upgradeTicketMenu(g).catch(fail);
    console.log(
      config.name + " online • " + commands.length + " commands • " + g.name,
    );
    await cleanup(g);
    await syncModeratorAccess(g).catch(fail);
    await organizeTickets(g).catch(fail);
    setInterval(() => cleanup(g).catch(fail), 60_000).unref();
  } catch (e) {
    fail(e);
    client.destroy();
    process.exitCode = 1;
  }
});
client.on(Events.GuildMemberAdd, (m) => {
  if (rebuilding.has(m.guild.id) || m.guild.id !== GUILD_ID) return;
  announceMember(m, true).catch(fail);
  if (!id("Unverified")) return;
  toggle(m, m.user.bot ? "Bots" : "Unverified", true).catch(fail);
});
client.on(Events.GuildMemberRemove, (m) => {
  if (rebuilding.has(m.guild.id) || m.guild.id !== GUILD_ID) return;
  announceMember(m, false).catch(fail);
});
client.on(Events.MessageCreate, (m) => {
  if (m.guildId === GUILD_ID && !rebuilding.has(m.guildId))
    onMessage(m).catch(fail);
});
async function community(i, n, o, target) {
  const g = i.guild;
  if (n === "roles" || n === "rules" || n === "verify") return panels[n]();
  if (n === "help") return card("Command Guide", help());
  if (n === "ping") return "Gateway: " + i.client.ws.ping + " ms";
  if (n === "botinfo")
    return (
      config.name +
      " • " +
      commands.length +
      " commands • online for " +
      Math.floor(i.client.uptime / 60000) +
      " minutes"
    );
  if (n === "serverinfo")
    return card(
      g.name,
      g.memberCount +
        " members • " +
        g.channels.cache.size +
        " channels including categories • " +
        g.roles.cache.size +
        " roles",
    );
  if (n === "avatar") return target.displayAvatarURL({ size: 1024 });
  if (n === "userinfo") {
    const m = await g.members.fetch(target.id);
    return card(
      target.username,
      "ID: " +
        target.id +
        "\nJoined <t:" +
        Math.floor(m.joinedTimestamp / 1000) +
        ":D>",
    );
  }
  if (n === "roll") return "🎲 " + randomInt(1, 7);
  if (n === "coinflip") return randomInt(2) ? "Heads" : "Tails";
  if (n === "choose") return randomInt(2) ? o.first : o.second;
  check(
    i.member.permissionsIn(channel(g, "general")).has("SendMessages") &&
      !i.member.isCommunicationDisabled(),
    "Posting is restricted.",
  );
  const key = "post:" + i.user.id;
  check(
    Date.now() - get(key, 0) > 30000,
    "Please wait 30 seconds between public posts.",
  );
  set(key, Date.now());
  const dest = channel(
    g,
    {
      poll: "general",
      suggest: "suggestions",
      bug: "bug-reports",
      art: "fan-art",
      lfg: "looking-for-group",
    }[n],
  );
  check(i.member.permissionsIn(dest).has("SendMessages"));
  const msg = { content: "<@" + i.user.id + "> • " + o.text };
  if (n === "poll") {
    const m = await dest.send(msg);
    await m.react("👍");
    await m.react("👎");
  } else if (n === "lfg") await dest.send(msg);
  else
    await dest.threads.create({
      name: o.text.trim().slice(0, 90) || "Community post",
      message: msg,
    });
  return "Posted in <#" + dest.id + ">.";
}
async function handle(i) {
  if (!i.inCachedGuild() || i.guildId !== GUILD_ID) return;
  const [n, v, key] = i.isChatInputCommand()
    ? [i.commandName]
    : i.customId.split(":");
  const cmd = commands.find((c) => c.name === n);
  const o = Object.fromEntries(
    (i.options?.data || []).map((x) => [x.name, x.value]),
  );
  const target = i.options?.getUser("user") || i.user;
  check(
    !rebuilding.has(i.guildId),
    "Server rebuild in progress. Try again later.",
  );

  if (
    n === "apply" ||
    (n === "ticket" && (o.category ?? i.values?.[0]) === applicationType)
  ) {
    check(can(i.member, "member"));
    if (!needsApplicationForm(i)) {
      await i.deferReply({ flags: MessageFlags.Ephemeral });
      return i.editReply(await application(i, "application", {}));
    }
    return applicationModal(i);
  }
  await i.deferReply({ flags: MessageFlags.Ephemeral });
  if (n === "resetserver" || n === "reset") return reset(i, v, key);
  if (n === "setupserver" || n === "setup") return setup(i, v, key);
  if (n === "audit") {
    check(can(i.member, "owner"));
    return i.editReply({
      files: [
        {
          attachment: Buffer.from((await plan(i.guild)).details),
          name: "audit.txt",
        },
      ],
    });
  }
  if (n === "verify" && i.isButton()) {
    check(
      id("Verified") && i.channelId === id("verify"),
      "Accept the rules in the official verification channel.",
    );
    return locked("verify:" + i.user.id, async () => {
      await toggle(i.member, "Verified", true);
      if (has(i.member, "Unverified"))
        await i.member.roles.remove(id("Unverified"));
      await sync(i.member);
      return i.editReply("Verified! Welcome to " + config.name + ".");
    });
  }
  if (n === "verify")
    return i.editReply(
      id("verify")
        ? "Accept the rules in <#" + id("verify") + ">."
        : "Setup is pending.",
    );
  check(cmd?.access === "public" || can(i.member, cmd?.access || "member"));
  if (n === "roles" && i.isStringSelectMenu()) {
    const name = i.values[0];
    check(self.includes(name));
    const add = !has(i.member, name);
    await toggle(i.member, name, add);
    return i.editReply(roleLabel(name) + (add ? " added." : " removed."));
  }
  if (["ticket", "report", "staffreport"].includes(n))
    return openTicket(
      i,
      o.category ||
        i.values?.[0] ||
        (n === "report" ? "Player Report" : "Staff Report"),
    );
  if (n === "deleteTicket" && i.isButton()) return ticketAction(i, n, v);
  if (["claim", "close", "reopen", "transcript", "rate"].includes(n))
    return ticketAction(i, n, v || o.stars);
  let result;
  if (n === "tickets")
    result =
      all("ticket:")
        .filter(([, t]) => t.user === i.user.id && !t.closed)
        .map(([k]) => "<#" + k + ">")
        .join("\n") || "No open tickets.";
  else if (n === "ticketinfo") {
    const t = get("ticket:" + i.channelId);
    check(t, "Use this in a ticket.");
    result =
      t.type +
      " • " +
      (t.closed ? "Closed" : "Open") +
      " • " +
      (t.agent ? "<@" + t.agent + ">" : "Unclaimed");
  } else if (n === "submit" || cmd.section === "Applications")
    result = await application(i, n, o);
  else if (cmd.section === "Events") result = await events(i, n, o);
  else if (["Levels", "Bananas"].includes(cmd.section))
    result = await players(i, n, o, target);
  else if (cmd.section === "Moderation" || ["lock", "unlock"].includes(n))
    result = await moderation(i, n, o, target);
  else if (cmd.section === "Administration" || cmd.section === "Security")
    result = await admin(i, n, o, target);
  else result = await community(i, n, o, target);
  return i.editReply(result);
}
client.on(Events.InteractionCreate, (i) => {
  if (
    !i.isChatInputCommand() &&
    !i.isButton() &&
    !i.isStringSelectMenu() &&
    !i.isModalSubmit()
  )
    return;
  handle(i).catch(async (e) => {
    if (!(e instanceof PublicError)) fail(e);
    const content =
      e instanceof PublicError
        ? e.message
        : "Action failed. Check setup, bot permissions and role order. Error: " +
          (e.code || "local");
    await (
      i.deferred || i.replied
        ? i.editReply({ content })
        : i.reply({ content, flags: 64 })
    ).catch(fail);
  });
});
client.login(DISCORD_TOKEN).catch((e) => {
  fail(e);
  client.destroy();
  process.exitCode = 1;
});
