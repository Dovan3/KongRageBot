import {
  PermissionFlagsBits as P,
  PermissionsBitField as Bits,
} from "discord.js";

const moderation = [
  P.KickMembers,
  P.ModerateMembers,
  P.ManageMessages,
  P.ManageThreads,
  P.ManageNicknames,
  P.MoveMembers,
  P.MuteMembers,
];
// Preserve the two occupied role IDs. Neither bypasses private channel overrides.
export function rolePermissions(name) {
  if (name === "Head Administrator")
    return Bits.resolve([
      ...moderation,
      P.BanMembers,
      P.ManageChannels,
      P.ManageRoles,
    ]);
  if (name === "Moderator") return Bits.resolve(moderation);
  if (name === "Verified")
    return Bits.resolve([
      P.SendMessages,
      P.ReadMessageHistory,
      P.Connect,
      P.Speak,
      P.UseApplicationCommands,
      P.AddReactions,
    ]);
  return 0n;
}
