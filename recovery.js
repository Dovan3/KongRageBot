import { createHash } from "node:crypto";
import { roles, panels, get, saveMissingMappings } from "./core.js";
import { entries } from "./setup.js";
import { roleLabel } from "./style.js";

// Pin the verified pre-migration guild and key-to-ID mapping. Never grant
// staff access merely because a role happens to have the expected name.
const original =
  "1ee5aede8e31a4e04d594605d509d84a81f0bd9ed6f05e748b4b19500616d46b";
export function fingerprint(guildId, pairs) {
  return createHash("sha256")
    .update(JSON.stringify([guildId, [...pairs].sort()]))
    .digest("hex");
}

export async function recoverMappings(g, expected = original) {
  // Only the original layout is covered by the pinned fingerprint.
  const originalEntries = entries.filter(e => e.name !== "Comp VC 2");
  const keys = [...roles, ...originalEntries.map((e) => e.name)];
  if (
    keys.every((k) => get("id:" + k)) &&
    Object.keys(panels).every((k) => get("panel:" + k))
  )
    return "Existing server mappings loaded.";
  if (get("guild") && get("guild") !== g.id)
    return "Database belongs to another server.";
  const pairs = [];
  const rooms = new Map();
  for (const name of roles) {
    const matches = g.roles.cache.filter(
      (r) => !r.managed && r.name === roleLabel(name),
    );
    if (matches.size !== 1)
      return (
        "No unique migration match for role " + name + ". No changes made."
      );
    pairs.push([name, matches.first().id]);
  }
  for (const e of originalEntries) {
    const matches = g.channels.cache.filter(
      (c) => c.type === e.type && (c.name === e.label || c.name === e.previousLabel),
    );
    if (matches.size !== 1)
      return (
        "No unique migration match for channel " + e.name + ". No changes made."
      );
    rooms.set(e.name, matches.first());
    pairs.push([e.name, matches.first().id]);
  }
  if (
    fingerprint(g.id, pairs) !== expected ||
    pairs.some(([k, v]) => get("id:" + k) && get("id:" + k) !== v)
  )
    return "Migration IDs differ. No changes made. Restore the matching database backup.";
  const rows = pairs.map(([k, v]) => ["id:" + k, v]);
  for (const [name, build] of Object.entries(panels)) {
    if (get("panel:" + name)) continue;
    try {
      const messages = await rooms
        .get(name)
        .messages.fetch({ after: "0", limit: 100, cache: false });
      const panel = messages.find(
        (m) =>
          m.author.id === g.client.user.id &&
          m.embeds[0]?.title === build().embeds[0].title,
      );
      if (panel) rows.push(["panel:" + name, panel.id]);
    } catch (error) {
      console.warn("Could not read panel", name, error.code);
    }
  }
  saveMissingMappings(rows);
  return (
    "Verified " +
    pairs.length +
    " role/channel mappings and " +
    Object.keys(panels).filter((k) => get("panel:" + k)).length +
    " panels. No Discord objects changed."
  );
}
