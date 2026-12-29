import test from "node:test";
import assert from "node:assert/strict";
import { Collection } from "discord.js";
import { all, set, get, roles, panels } from "./core.js";
import { entries } from "./setup.js";
import { roleLabel } from "./style.js";
import { recoverMappings, fingerprint } from "./recovery.js";

test("migration fails closed for altered IDs, duplicated roles and mismatched guilds, and preserves player data", async () => {
  const g = {
    id: "guild",
    client: { user: { id: "bot" } },
    roles: { cache: new Collection() },
    channels: { cache: new Collection() },
  };
  const pairs = [];
  for (const n of roles) {
    const id = "r" + pairs.length;
    g.roles.cache.set(id, { id, name: roleLabel(n) });
    pairs.push([n, id]);
  }
  for (const e of entries) {
    if (e.name === "Comp VC 2") continue;
    const id = "c" + pairs.length;
    g.channels.cache.set(id, {
      id,
      name: e.label,
      type: e.type,
      messages: {
        fetch: async () => [
          {
            id: "fake",
            author: { id: "other" },
            embeds: panels[e.name]().embeds,
          },
          {
            id: "panel-" + id,
            author: { id: "bot" },
            embeds: panels[e.name]().embeds,
          },
        ],
      },
    });
    pairs.push([e.name, id]);
  }
  const pin = fingerprint(g.id, pairs);
  set("player:u", { xp: 175 });
  await recoverMappings(g, fingerprint("other", pairs));
  assert.equal(all("id:").length, 0);
  const owner = g.roles.cache.first();
  g.roles.cache.set("copy", { ...owner, id: "copy" });
  await recoverMappings(g, pin);
  assert.equal(all("id:").length, 0);
  g.roles.cache.delete("copy");
  const original = owner.id;
  owner.id = "other";
  await recoverMappings(g, pin);
  assert.equal(all("id:").length, 0);
  owner.id = original;
  set("id:Owner", "different");
  await recoverMappings(g, pin);
  assert.equal(get("id:Owner"), "different");
  set("id:Owner", undefined);
  await recoverMappings(g, pin);
  assert.equal(all("id:").length, 69);
  assert.equal(all("panel:").length, 6);
  assert.ok(get("panel:verify").startsWith("panel-"));
  assert.equal(get("player:u").xp, 175);
  assert.match(await recoverMappings(g, pin), /Existing/);
});
