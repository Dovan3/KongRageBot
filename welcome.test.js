import test from "node:test";
import assert from "node:assert/strict";
import { set } from "./core.js";
import { announceMember } from "./welcome.js";

test("welcome posts the username and exact post-event count for joins and leaves", async () => {
  const posts = [];
  const cache = new Map([
    ["welcome-id", { send: (message) => posts.push(message) }],
  ]);
  set("id:welcome", "welcome-id");
  const member = {
    guild: { channels: { cache }, memberCount: 2 },
    user: {
      username: "RagePlayer",
      displayAvatarURL: () => "https://example.com/avatar.png",
    },
  };
  await announceMember(member, true);
  member.guild.memberCount = 1;
  await announceMember(member, false);
  assert.match(posts[0].embeds[0].description, /@RagePlayer.* joined /);
  assert.match(posts[0].embeds[0].footer.text, /2 members now/);
  assert.match(posts[1].embeds[0].description, /@RagePlayer.* left /);
  assert.match(posts[1].embeds[0].footer.text, /1 member now/);
  assert.deepEqual(posts[1].allowedMentions.parse, []);
  cache.clear();
  await announceMember(member, true);
  assert.equal(posts.length, 2);
});
