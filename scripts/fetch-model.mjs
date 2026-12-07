// Runs during the build: downloads the pinned search model into .cache/models so it ships with the function.
import { cpSync } from "node:fs";
import path from "node:path";
import { embedQuery, MODEL, MODEL_REVISION } from "../dist/embed.js";

await embedQuery("warm up");

// transformers.js looks for these under the unpinned path even when a revision is given, which fails
// once downloads are switched off. Put the pinned copies there.
const dir = path.join(".cache/models", MODEL);
for (const file of ["tokenizer_config.json", "tokenizer.json", "config.json"]) {
  cpSync(path.join(dir, MODEL_REVISION, file), path.join(dir, file));
}
console.log("Search model ready.");
