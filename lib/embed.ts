import { env, pipeline, type FeatureExtractionPipeline } from '@huggingface/transformers';

// Free, local embeddings: all-MiniLM-L6-v2 (384 dimensions) run by transformers.js, the same model in the
// nightly job (listings) and in the server (queries). The ~23 MB model downloads from Hugging Face on first use.
export const MODEL = 'Xenova/all-MiniLM-L6-v2';
env.cacheDir = process.env.EMBED_CACHE_DIR ?? '/tmp/transformers-cache'; // serverless: only /tmp is writable

let extractor: Promise<FeatureExtractionPipeline> | null = null;

export async function embed(texts: string[]): Promise<number[][]> {
  extractor ??= pipeline('feature-extraction', MODEL, { dtype: 'q8' }).catch((e) => { extractor = null; throw e; }); // retry next time
  const out = await (await extractor)(texts, { pooling: 'mean', normalize: true });
  return out.tolist() as number[][];
}

export const toVector = (v: number[]) => `[${v.join(',')}]`;
