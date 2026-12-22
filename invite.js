import { createInterface } from "node:readline/promises";
const input = createInterface({ input: process.stdin, output: process.stdout });
const app = (
  await input.question("Application ID (numbers only, never your token): ")
).trim();
input.close();
if (!/^\d{17,20}$/.test(app)) {
  console.error("Invalid Application ID.");
  process.exitCode = 1;
} else
  console.log(
    "Open this link to invite your bot:\nhttps://discord.com/oauth2/authorize?client_id=" +
      app +
      "&scope=bot%20applications.commands&permissions=1501517966966&integration_type=0",
  );
