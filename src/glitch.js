import { NewMessage } from "teleproto/events";
import { CONFIG } from "./config.js";

const sleep = (ms) => new Promise((res) => setTimeout(res, ms));
const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];

const ZALGO_UP = [
  "\u030d",
  "\u030e",
  "\u0304",
  "\u0305",
  "\u033f",
  "\u0311",
  "\u0306",
  "\u0310",
  "\u0352",
  "\u0357",
  "\u0351",
  "\u0307",
  "\u0308",
  "\u030a",
  "\u0342",
  "\u0313",
  "\u0314",
  "\u0301",
  "\u0300",
  "\u0303",
  "\u030b",
  "\u030f",
  "\u0312",
  "\u0346",
];
const ZALGO_DOWN = [
  "\u0316",
  "\u0317",
  "\u0318",
  "\u0319",
  "\u031c",
  "\u031d",
  "\u031e",
  "\u031f",
  "\u0320",
  "\u0324",
  "\u0325",
  "\u0326",
  "\u0329",
  "\u032a",
  "\u032b",
  "\u032c",
  "\u032d",
  "\u032e",
  "\u032f",
  "\u0330",
  "\u0331",
  "\u0332",
  "\u0333",
  "\u0339",
];

// Narrow ASCII chars so it stays cleanly on 1 row
const BASE_GLITCH =
  "abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789@#$%&*?!";

function zalgoify(char, intensity = 1) {
  let out = char;
  for (let i = 0; i < intensity; i++) out += pick(ZALGO_UP);
  for (let i = 0; i < intensity; i++) out += pick(ZALGO_DOWN);
  return out;
}

export function glitchFrame(finalText, revealedIndices, intensity = 1) {
  let out = "";
  for (let i = 0; i < finalText.length; i++) {
    if (finalText[i] === " " || revealedIndices.has(i)) {
      out += finalText[i];
    } else {
      out += zalgoify(pick(BASE_GLITCH), intensity);
    }
  }
  return `\`${out}\``;
}

export async function runGlitchAnimation(
  msg,
  finalText,
  delayMs = CONFIG.glitchDelayMs,
) {
  const unrevealed = [];
  for (let i = 0; i < finalText.length; i++) {
    if (finalText[i] !== " ") unrevealed.push(i);
  }
  for (let i = unrevealed.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [unrevealed[i], unrevealed[j]] = [unrevealed[j], unrevealed[i]];
  }

  const revealed = new Set();

  try {
    // Phase 1: All-letter rapid scramble
    for (let i = 0; i < CONFIG.scrambleFrames; i++) {
      await msg.edit({
        text: glitchFrame(finalText, revealed, 1),
        parseMode: "markdown",
      });
      await sleep(delayMs);
    }

    // Phase 2: Lock in 1 letter at a time while the rest keep scrambling
    for (let cursor = 0; cursor < unrevealed.length; cursor++) {
      revealed.add(unrevealed[cursor]);

      await msg.edit({
        text: glitchFrame(finalText, revealed, 1),
        parseMode: "markdown",
      });
      await sleep(delayMs);
    }

    // Phase 3: Final clean lock-in
    await msg.edit({
      text: `**${finalText}** 🎆`,
      parseMode: "markdown",
    });
  } catch (err) {
    console.error("Glitch edit error:", err.message);
  }
}

export function registerGlitchCommand(client) {
  client.addEventHandler(async (event) => {
    const msg = event.message;
    if (!msg || !msg.out) return;

    const text = (msg.text || "").trim().toLowerCase();
    if (text !== ".hack" && text !== ".2027") return;

    await runGlitchAnimation(msg, CONFIG.newYearMessage);
  }, new NewMessage({}));

  console.log("Zalgo glitch ready! Send .hack or .2027 in any chat to test.");
}
