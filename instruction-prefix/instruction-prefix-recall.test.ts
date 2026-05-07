/**
 * Instruction Prefix Recall Benchmark (Publishable Edition)
 *
 * Tests whether "search_query: " prefix on query embeddings improves
 * retrieval quality compared to no prefix, using a 120-document corpus
 * across 12 SEO topic clusters with 120 ground-truth queries.
 *
 * Metrics reported:
 *   - Recall@1, @3, @5, @10
 *   - MRR (Mean Reciprocal Rank)
 *   - Per-query rank of expected document
 *   - Breakdown by difficulty (easy/medium/hard)
 *
 * Based on Hornet.dev research showing >33% improvement on 100M docs.
 * Cost: ~$0.15-0.20 per run (360 embeddings at 1536 dim).
 *
 * Run:
 *   npx vitest run tests/benchmarks/instruction-prefix-recall.test.ts
 *
 * Prerequisites:
 *   - VITE_OPENAI_API_KEY or OPENAI_API_KEY in .env.local
 */

import { describe, it, expect } from 'vitest';
import { config } from 'dotenv';
import { writeFileSync } from 'fs';
import { CORPUS, QUERIES } from './instruction-prefix-corpus';
import type { BenchmarkQuery } from './instruction-prefix-corpus';

// Load .env.local (where VITE_OPENAI_API_KEY lives)
config({ path: '.env.local' });
config({ path: '.env' });

// ============================================================================
// COSINE SIMILARITY
// ============================================================================

function cosineSimilarity(a: number[], b: number[]): number {
  if (a.length !== b.length || a.length === 0) return 0;
  let dot = 0, normA = 0, normB = 0;
  for (let i = 0; i < a.length; i++) {
    dot += a[i] * b[i];
    normA += a[i] * a[i];
    normB += b[i] * b[i];
  }
  const denom = Math.sqrt(normA) * Math.sqrt(normB);
  return denom === 0 ? 0 : dot / denom;
}

// ============================================================================
// EMBEDDING GENERATION (direct OpenAI, no auth needed)
// ============================================================================

const OPENAI_API_KEY = process.env.VITE_OPENAI_API_KEY || process.env.OPENAI_API_KEY;
const MODEL = 'text-embedding-3-small';
const DIMS = 1536;

async function getEmbedding(text: string, usePrefix: boolean): Promise<number[]> {
  if (!OPENAI_API_KEY) {
    throw new Error('Missing OpenAI API key. Set VITE_OPENAI_API_KEY or OPENAI_API_KEY in .env.local');
  }

  const input = usePrefix ? `search_query: ${text}` : text;

  const res = await fetch('https://api.openai.com/v1/embeddings', {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${OPENAI_API_KEY}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ input, model: MODEL, dimensions: DIMS }),
  });

  if (!res.ok) {
    const err = await res.text();
    throw new Error(`OpenAI embedding failed (${res.status}): ${err}`);
  }

  const data = await res.json() as { data: { embedding: number[] }[] };
  return data.data[0]?.embedding || [];
}

// Batch embeddings with rate limit safety (10 concurrent)
async function batchEmbeddings(texts: string[], usePrefix: boolean): Promise<number[][]> {
  const results: number[][] = [];
  const batchSize = 10;
  for (let i = 0; i < texts.length; i += batchSize) {
    const batch = texts.slice(i, i + batchSize);
    const embeddings = await Promise.all(batch.map(t => getEmbedding(t, usePrefix)));
    results.push(...embeddings);
  }
  return results;
}

// ============================================================================
// METRICS COMPUTATION
// ============================================================================

interface RankResult {
  queryId: string;
  query: string;
  expectedDocId: string;
  group: string;
  difficulty: string;
  rank: number; // 1-indexed rank of expected doc (Infinity if not found)
  top3: string[];
  top3Scores: number[];
  expectedScore: number;
}

function computeRanks(
  queries: BenchmarkQuery[],
  queryEmbeddings: number[][],
  docEmbeddings: Map<string, number[]>,
): RankResult[] {
  return queries.map((q, i) => {
    const qEmb = queryEmbeddings[i];
    const ranked = CORPUS
      .map(doc => ({
        id: doc.id,
        similarity: cosineSimilarity(qEmb, docEmbeddings.get(doc.id)!),
      }))
      .sort((a, b) => b.similarity - a.similarity);

    const rank = ranked.findIndex(r => r.id === q.expectedDocId) + 1;
    const expectedScore = ranked.find(r => r.id === q.expectedDocId)?.similarity ?? 0;

    return {
      queryId: q.id,
      query: q.query,
      expectedDocId: q.expectedDocId,
      group: q.group,
      difficulty: q.difficulty,
      rank: rank || Infinity,
      top3: ranked.slice(0, 3).map(r => r.id),
      top3Scores: ranked.slice(0, 3).map(r => r.similarity),
      expectedScore,
    };
  });
}

function recallAtK(ranks: RankResult[], k: number): number {
  const hits = ranks.filter(r => r.rank <= k).length;
  return hits / ranks.length;
}

function mrr(ranks: RankResult[]): number {
  const sum = ranks.reduce((acc, r) => acc + (r.rank <= 120 ? 1 / r.rank : 0), 0);
  return sum / ranks.length;
}

function recallByDifficulty(ranks: RankResult[], k: number): Record<string, { recall: number; n: number }> {
  const groups: Record<string, RankResult[]> = {};
  for (const r of ranks) {
    (groups[r.difficulty] ??= []).push(r);
  }
  const result: Record<string, { recall: number; n: number }> = {};
  for (const [diff, items] of Object.entries(groups)) {
    result[diff] = { recall: recallAtK(items, k), n: items.length };
  }
  return result;
}

// ============================================================================
// REPORT GENERATION
// ============================================================================

function generateReport(
  withPrefixRanks: RankResult[],
  noPrefixRanks: RankResult[],
): string {
  const lines: string[] = [];
  const hr = '='.repeat(72);
  const sr = '-'.repeat(72);

  lines.push(hr);
  lines.push('INSTRUCTION PREFIX RECALL BENCHMARK');
  lines.push(`Date: ${new Date().toISOString().split('T')[0]}`);
  lines.push(`Model: ${MODEL} (${DIMS} dimensions)`);
  lines.push(`Corpus: ${CORPUS.length} documents, 12 topic groups`);
  lines.push(`Queries: ${QUERIES.length} with ground truth`);
  lines.push(`Prefix: "search_query: " (Hornet.dev asymmetric instruction prefix)`);
  lines.push(hr);
  lines.push('');

  // Summary table
  lines.push('SUMMARY');
  lines.push(sr);
  lines.push(`${'Metric'.padEnd(24)} ${'WITH prefix'.padStart(14)} ${'WITHOUT prefix'.padStart(16)} ${'Delta'.padStart(10)}`);
  lines.push(sr);

  for (const k of [1, 3, 5, 10]) {
    const wp = recallAtK(withPrefixRanks, k);
    const np = recallAtK(noPrefixRanks, k);
    const delta = wp - np;
    const pct = np > 0 ? ((delta / np) * 100).toFixed(1) : (wp > 0 ? '+inf' : '0');
    lines.push(
      `Recall@${k}`.padEnd(24) +
      `${(wp * 100).toFixed(1)}%`.padStart(14) +
      `${(np * 100).toFixed(1)}%`.padStart(16) +
      `${delta >= 0 ? '+' : ''}${pct}%`.padStart(10)
    );
  }

  const mrrWith = mrr(withPrefixRanks);
  const mrrNo = mrr(noPrefixRanks);
  const mrrDelta = mrrWith - mrrNo;
  const mrrPct = mrrNo > 0 ? ((mrrDelta / mrrNo) * 100).toFixed(1) : '0';
  lines.push(
    'MRR'.padEnd(24) +
    `${mrrWith.toFixed(4)}`.padStart(14) +
    `${mrrNo.toFixed(4)}`.padStart(16) +
    `${mrrDelta >= 0 ? '+' : ''}${mrrPct}%`.padStart(10)
  );
  lines.push(sr);
  lines.push('');

  // Difficulty breakdown
  lines.push('RECALL@3 BY DIFFICULTY');
  lines.push(sr);
  for (const diff of ['easy', 'medium', 'hard']) {
    const wp = recallByDifficulty(withPrefixRanks, 3)[diff];
    const np = recallByDifficulty(noPrefixRanks, 3)[diff];
    if (wp && np) {
      lines.push(
        `  ${diff.padEnd(10)} WITH: ${(wp.recall * 100).toFixed(0)}% (${Math.round(wp.recall * wp.n)}/${wp.n})  WITHOUT: ${(np.recall * 100).toFixed(0)}% (${Math.round(np.recall * np.n)}/${np.n})`
      );
    }
  }
  lines.push('');

  // Per-query detail
  lines.push('PER-QUERY DETAIL');
  lines.push(sr);
  lines.push(`${'ID'.padEnd(5)} ${'Difficulty'.padEnd(10)} ${'WITH rank'.padStart(10)} ${'NO rank'.padStart(10)} ${'Winner'.padStart(8)}  Query`);
  lines.push(sr);

  for (let i = 0; i < QUERIES.length; i++) {
    const wp = withPrefixRanks[i];
    const np = noPrefixRanks[i];
    const winner = wp.rank < np.rank ? 'PREFIX' : wp.rank > np.rank ? 'NONE' : 'TIE';
    lines.push(
      `${wp.queryId.padEnd(5)} ${wp.difficulty.padEnd(10)} ${String(wp.rank).padStart(10)} ${String(np.rank).padStart(10)} ${winner.padStart(8)}  ${wp.query.slice(0, 55)}`
    );
  }
  lines.push('');

  // Top-3 details for both variants
  for (const [label, ranks] of [['WITH PREFIX', withPrefixRanks], ['WITHOUT PREFIX', noPrefixRanks]] as const) {
    lines.push(`TOP-3 RETRIEVAL: ${label}`);
    lines.push(sr);
    for (const r of ranks) {
      const status = r.rank <= 3 ? 'HIT' : `MISS(rank=${r.rank})`;
      const scores = r.top3.map((id, j) => `${id}(${r.top3Scores[j].toFixed(4)})`).join(', ');
      lines.push(`  ${status.padEnd(16)} ${r.queryId} → [${scores}] expected=${r.expectedDocId}(${r.expectedScore.toFixed(4)})`);
    }
    lines.push('');
  }

  // Mean rank
  const meanRankWith = withPrefixRanks.reduce((s, r) => s + r.rank, 0) / withPrefixRanks.length;
  const meanRankNo = noPrefixRanks.reduce((s, r) => s + r.rank, 0) / noPrefixRanks.length;
  lines.push('ADDITIONAL METRICS');
  lines.push(sr);
  lines.push(`  Mean rank of expected doc (WITH prefix):    ${meanRankWith.toFixed(2)}`);
  lines.push(`  Mean rank of expected doc (WITHOUT prefix): ${meanRankNo.toFixed(2)}`);
  lines.push(`  Queries where prefix wins:  ${withPrefixRanks.filter((r, i) => r.rank < noPrefixRanks[i].rank).length}/${QUERIES.length}`);
  lines.push(`  Queries where prefix loses: ${withPrefixRanks.filter((r, i) => r.rank > noPrefixRanks[i].rank).length}/${QUERIES.length}`);
  lines.push(`  Queries tied:               ${withPrefixRanks.filter((r, i) => r.rank === noPrefixRanks[i].rank).length}/${QUERIES.length}`);
  lines.push('');
  lines.push(hr);

  return lines.join('\n');
}

// ============================================================================
// TEST SUITE
// ============================================================================

describe(`Instruction Prefix Recall Benchmark (${CORPUS.length} docs, ${QUERIES.length} queries)`, () => {
  const docEmbeddings = new Map<string, number[]>();
  let withPrefixRanks: RankResult[];
  let noPrefixRanks: RankResult[];

  it('should generate embeddings for 120 documents', async () => {
    const texts = CORPUS.map(d => d.content);
    const embeddings = await batchEmbeddings(texts, false);

    for (let i = 0; i < CORPUS.length; i++) {
      expect(embeddings[i].length).toBe(DIMS);
      docEmbeddings.set(CORPUS[i].id, embeddings[i]);
    }

    expect(docEmbeddings.size).toBe(120);
  }, 120_000);

  it('should compute ranks WITH instruction prefix', async () => {
    const queryTexts = QUERIES.map(q => q.query);
    const queryEmbeddings = await batchEmbeddings(queryTexts, true);
    withPrefixRanks = computeRanks(QUERIES, queryEmbeddings, docEmbeddings);

    expect(withPrefixRanks.length).toBe(QUERIES.length);
  }, 120_000);

  it('should compute ranks WITHOUT instruction prefix', async () => {
    const queryTexts = QUERIES.map(q => q.query);
    const queryEmbeddings = await batchEmbeddings(queryTexts, false);
    noPrefixRanks = computeRanks(QUERIES, queryEmbeddings, docEmbeddings);

    expect(noPrefixRanks.length).toBe(QUERIES.length);
  }, 120_000);

  it('should generate publishable report and verify prefix does not degrade recall', () => {
    const report = generateReport(withPrefixRanks, noPrefixRanks);
    writeFileSync('tests/benchmarks/instruction-prefix-results.txt', report);

    const recallWith = recallAtK(withPrefixRanks, 3);
    const recallNo = recallAtK(noPrefixRanks, 3);
    const mrrWith = mrr(withPrefixRanks);
    const mrrNo = mrr(noPrefixRanks);

    // Assert prefix does not degrade retrieval
    expect(recallWith).toBeGreaterThanOrEqual(recallNo * 0.9); // Allow 10% tolerance
    expect(mrrWith).toBeGreaterThanOrEqual(mrrNo * 0.9);
  });
});
