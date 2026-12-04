// Turns text into vectors with a small open-source model that runs on this machine:
// no account, no key and no bill. The first run downloads it (about 34 MB) and caches it.
import { pipeline, env, type FeatureExtractionPipeline } from "@huggingface/transformers";

export const MODEL = "Xenova/bge-small-en-v1.5"; // MIT licence, 384 numbers per text
export const MODEL_REVISION = "ea104dacec62c0de699686887e3f920caeb4f3e3"; // pinned, so results stay the same
export const DIMENSIONS = 384;
// bge models search better when the question (not the passage) carries this instruction
const QUERY_PREFIX = "Represent this sentence for searching relevant passages: ";

env.cacheDir = ".cache/models";

let extractor: Promise<FeatureExtractionPipeline> | undefined;
function model() {
  extractor ??= pipeline("feature-extraction", MODEL, { revision: MODEL_REVISION, dtype: "q8" });
  return extractor;
}

async function embed(texts: string[]): Promise<number[][]> {
  const out = await (await model())(texts, { pooling: "cls", normalize: true });
  const rows = out.tolist() as number[][];
  for (const r of rows) if (r.length !== DIMENSIONS) throw new Error(`Expected ${DIMENSIONS} numbers, got ${r.length}`);
  return rows;
}

export const embedPassages = (texts: string[]) => embed(texts);
export const embedQuery = async (question: string) => (await embed([QUERY_PREFIX + question]))[0];
