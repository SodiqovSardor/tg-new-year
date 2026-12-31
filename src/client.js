import { TelegramClient } from "teleproto";
import { StringSession } from "teleproto/sessions";
import readline from "readline";

export async function createClient() {
  const rl = readline.createInterface({
    input: process.stdin,
    output: process.stdout,
  });
  const ask = (q) => new Promise((res) => rl.question(q, res));

  const apiId = Number(process.env.API_ID);
  const apiHash = process.env.API_HASH;
  const session = new StringSession(process.env.SESSION_STRING || "");

  const client = new TelegramClient(session, apiId, apiHash, {
    connectionRetries: 5,
  });

  await client.start({
    phoneNumber: () => ask("Phone number: "),
    password: () => ask("2FA Password (if set): "),
    phoneCode: () => ask("Login code: "),
    onError: (err) => console.error(err),
  });

  console.log("Logged in!");
  if (!process.env.SESSION_STRING) {
    console.log("SESSION_STRING=" + client.session.save());
  }

  rl.close();
  return client;
}
