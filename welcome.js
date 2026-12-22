import { escapeMarkdown } from "discord.js";
import { channel, config } from "./core.js";

export async function announceMember(member, joined) {
  const welcome = channel(member.guild, "welcome");
  if (!welcome) return;
  const count = member.guild.memberCount;
  const username = member.user.username;
  // Keep the username readable even after Discord stops resolving the mention.
  const who = username
    ? "**@" + escapeMarkdown(username) + "**"
    : "<@" + member.id + ">";
  await welcome.send({
    allowedMentions: { parse: [] },
    embeds: [
      {
        color: joined ? 0x37d69c : config.color,
        author: {
          name: joined ? "🦍  Member joined" : "👋  Member left",
          icon_url: member.user.displayAvatarURL({ size: 128 }),
        },
        description: who + (joined ? " joined " : " left ") + config.name + ".",
        footer: {
          text:
            "👥  " +
            count.toLocaleString("en-US") +
            (count === 1 ? " member" : " members") +
            " now",
        },
        timestamp: new Date().toISOString(),
      },
    ],
  });
}
