import { createClient } from "./src/client.js";
import { registerGlitchCommand } from "./src/glitch.js";
import { registerAutoReply } from "./src/autoReply.js";
import { startCountdown } from "./src/countdown.js";

const client = await createClient();

registerGlitchCommand(client);
registerAutoReply(client);
startCountdown(client);
