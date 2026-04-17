/**
 * Retrieval scoring — Park et al. 2023, §4
 *
 * Each memory is scored as the weighted sum of three normalised components:
 *
 *   score = αR · recency + αI · importance + αV · relevance
 *
 * where αR = αI = αV = 1 (equal weights, as in the paper).
 *
 * recency   – exponential decay over wall-clock time (half-life = 1 hour)
 * importance – raw importance field already normalised to [0,1]
 * relevance  – cosine similarity of TF-IDF vectors between memory and query
 */

import type { Memory } from "@/types/agent";

// ── Recency ───────────────────────────────────────────────────────────

/** Half-life in milliseconds (1 hour, matching the paper's intent). */
const HALF_LIFE_MS = 60 * 60 * 1000;

/**
 * Exponential decay: score = 0.99^(hours_elapsed)
 * Paper uses base 0.99 with time in hours.
 */
function recencyScore(memory: Memory, nowMs: number): number {
  const hoursElapsed = (nowMs - memory.lastAccessed) / HALF_LIFE_MS;
  return Math.pow(0.99, hoursElapsed);
}

// ── TF-IDF relevance ─────────────────────────────────────────────────

function tokenize(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .split(/\s+/)
    .filter((t) => t.length > 1);
}

function termFreq(tokens: string[]): Map<string, number> {
  const tf = new Map<string, number>();
  for (const t of tokens) tf.set(t, (tf.get(t) ?? 0) + 1);
  const total = tokens.length || 1;
  tf.forEach((count, term) => tf.set(term, count / total));
  return tf;
}

/**
 * Build inverse document frequency from a corpus of documents.
 * Returns map: term → idf score.
 */
function buildIdf(docs: string[][]): Map<string, number> {
  const df = new Map<string, number>();
  for (const doc of docs) {
    const seen = new Set(doc);
    seen.forEach((term) => df.set(term, (df.get(term) ?? 0) + 1));
  }
  const idf = new Map<string, number>();
  const N = docs.length || 1;
  df.forEach((count, term) => idf.set(term, Math.log(N / count)));
  return idf;
}

function tfidfVector(tf: Map<string, number>, idf: Map<string, number>): Map<string, number> {
  const vec = new Map<string, number>();
  tf.forEach((tfVal, term) => {
    const idfVal = idf.get(term) ?? 0;
    vec.set(term, tfVal * idfVal);
  });
  return vec;
}

function cosineSimilarity(a: Map<string, number>, b: Map<string, number>): number {
  let dot = 0;
  let normA = 0;
  let normB = 0;

  a.forEach((val, term) => {
    dot += val * (b.get(term) ?? 0);
    normA += val * val;
  });
  b.forEach((val) => (normB += val * val));

  const denom = Math.sqrt(normA) * Math.sqrt(normB);
  return denom === 0 ? 0 : dot / denom;
}

// ── Normalisation helper ─────────────────────────────────────────────

function normalise(values: number[]): number[] {
  const min = Math.min(...values);
  const max = Math.max(...values);
  const range = max - min;
  if (range === 0) return values.map(() => 1);
  return values.map((v) => (v - min) / range);
}

// ── Public API ───────────────────────────────────────────────────────

export interface ScoredMemory {
  memory: Memory;
  score: number;
  recency: number;
  importance: number;
  relevance: number;
}

/**
 * Score and rank memories against a query string.
 *
 * @param memories  All memories to rank
 * @param query     Natural-language query (e.g. agent's current context)
 * @param topK      Maximum memories to return (default 20)
 * @param nowMs     Current time in ms (injectable for testing)
 */
export function retrieveMemories(
  memories: Memory[],
  query: string,
  topK = 20,
  nowMs = Date.now()
): ScoredMemory[] {
  if (memories.length === 0) return [];

  // Build TF-IDF corpus from all memories + the query
  const queryTokens = tokenize(query);
  const corpusDocs = memories.map((m) => tokenize(m.content)).concat([queryTokens]);
  const idf = buildIdf(corpusDocs);

  const queryTf = termFreq(queryTokens);
  const queryVec = tfidfVector(queryTf, idf);

  // Compute raw scores per dimension
  const rawRecency = memories.map((m) => recencyScore(m, nowMs));
  const rawImportance = memories.map((m) => m.importance / 10); // already 1-10
  const rawRelevance = memories.map((m) => {
    const memTokens = tokenize(m.content);
    const memTf = termFreq(memTokens);
    const memVec = tfidfVector(memTf, idf);
    return cosineSimilarity(memVec, queryVec);
  });

  // Normalise each dimension independently across the candidate set
  const normRecency = normalise(rawRecency);
  const normImportance = normalise(rawImportance);
  const normRelevance = normalise(rawRelevance);

  // Combine with equal weights (α=1 each, as per the paper)
  const scored: ScoredMemory[] = memories.map((memory, i) => ({
    memory,
    score: normRecency[i] + normImportance[i] + normRelevance[i],
    recency: normRecency[i],
    importance: normImportance[i],
    relevance: normRelevance[i],
  }));

  // Sort descending by score, return top-K
  return scored
    .sort((a, b) => b.score - a.score)
    .slice(0, topK);
}

/**
 * Convenience: return just the Memory objects in ranked order.
 */
export function retrieveTopMemories(
  memories: Memory[],
  query: string,
  topK = 20
): Memory[] {
  return retrieveMemories(memories, query, topK).map((s) => s.memory);
}

/**
 * Update lastAccessed on a set of memories (call after retrieveTopMemories).
 * Returns new Memory array with updated timestamps.
 */
export function touchMemories(memories: Memory[], retrieved: Memory[]): Memory[] {
  const retrievedIds = new Set(retrieved.map((m) => m.id));
  const now = Date.now();
  return memories.map((m) =>
    retrievedIds.has(m.id) ? { ...m, lastAccessed: now } : m
  );
}
