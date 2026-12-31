import { Api } from "teleproto";
import { CONFIG } from "./config.js";
import { glitchFrame, runGlitchAnimation } from "./glitch.js";

let lastBio = "";

function formatCountdown(ms) {
  const totalMinutes = Math.ceil(ms / 60000);
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;

  return {
    short: hours > 0 ? `| ${hours}h ${minutes}m` : `| ${minutes}m`,
    bio:
      hours > 0
        ? `${hours}h left until 2027 🎉`
        : `Less than 1h until 2027! 🎆`,
  };
}

async function updateProfile(client, lastName, about) {
  const payload = { lastName: lastName.slice(0, 64) };
  if (about !== lastBio) {
    payload.about = about.slice(0, 70);
    lastBio = about;
  }

  await client.invoke(new Api.account.UpdateProfile(payload));
  console.log(
    `[${new Date().toLocaleTimeString()}] Name: "${lastName}" | Bio: "${about}"`,
  );
}

async function sendMidnightBroadcast(client) {
  const tasks = CONFIG.broadcastTargets.map(async (chat) => {
    try {
      const sentMsg = await client.sendMessage(chat, {
        message: glitchFrame(CONFIG.newYearMessage, new Set(), 1),
        parseMode: "markdown",
      });
      console.log(`Started Zalgo broadcast for ${chat}`);
      await runGlitchAnimation(sentMsg, CONFIG.newYearMessage);
      console.log(`Finished Zalgo broadcast for ${chat}`);
    } catch (err) {
      console.error(`Failed to send to ${chat}:`, err.message);
    }
  });

  await Promise.allSettled(tasks);
}

export function startCountdown(client) {
  async function tick() {
    const remaining = CONFIG.targetDate.getTime() - Date.now();

    if (remaining <= 0) {
      await sendMidnightBroadcast(client);
      await updateProfile(client, CONFIG.originalLastName, CONFIG.midnightBio);
      console.log(
        "Midnight reached! Zalgo broadcast complete and profile restored.",
      );
      process.exit(0);
    }

    const { short, bio } = formatCountdown(remaining);
    await updateProfile(client, short, bio);

    const msUntilNextMinute = 60000 - (Date.now() % 60000);
    setTimeout(tick, Math.min(msUntilNextMinute, remaining));
  }

  tick().catch(console.error);
}
