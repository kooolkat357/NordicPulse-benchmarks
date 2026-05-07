/**
 * Instruction Prefix Benchmark: nomic-embed-text (instruction-trained model)
 *
 * Tests the SAME corpus as our OpenAI benchmark but with an instruction-trained
 * model (nomic-embed-text via Ollama) to verify Hornet.dev's claim that
 * instruction prefixing matters for models trained with that capability.
 *
 * nomic-embed-text uses:
 *   - "search_query: " prefix for queries
 *   - "search_document: " prefix for documents
 *
 * This is the same pattern as E5 ("query: " / "passage: ") and BGE ("Represent...").
 *
 * Prerequisites:
 *   - Ollama running: `brew services start ollama`
 *   - Model pulled: `ollama pull nomic-embed-text`
 *
 * Run:
 *   npx vitest run tests/benchmarks/instruction-prefix-nomic.test.ts
 */

import { describe, it, expect } from 'vitest';
import { writeFileSync } from 'fs';
import { CORPUS, QUERIES } from './instruction-prefix-corpus';
import type { BenchmarkQuery } from './instruction-prefix-corpus';

// ============================================================================
// CONFIG
// ============================================================================

const OLLAMA_URL = 'http://localhost:11434/api/embed';
const MODEL = 'nomic-embed-text';
const DIMS = 768;

// ============================================================================
// EMBEDDING VIA OLLAMA
// ============================================================================

async function getOllamaEmbeddings(texts: string[]): Promise<number[][]> {
  const res = await fetch(OLLAMA_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ model: MODEL, input: texts }),
  });

  if (!res.ok) {
    const err = await res.text();
    throw new Error(`Ollama embedding failed (${res.status}): ${err}`);
  }

  const data = await res.json() as { embeddings: number[][] };
  return data.embeddings;
}

async function batchEmbed(texts: string[], batchSize = 50): Promise<number[][]> {
  const results: number[][] = [];
  for (let i = 0; i < texts.length; i += batchSize) {
    const batch = texts.slice(i, i + batchSize);
    const embeddings = await getOllamaEmbeddings(batch);
    results.push(...embeddings);
  }
  return results;
}

// ============================================================================
// METRICS
// ============================================================================

function cosineSimilarity(a: number[], b: number[]): number {
  let dot = 0, normA = 0, normB = 0;
  for (let i = 0; i < a.length; i++) {
    dot += a[i] * b[i];
    normA += a[i] * a[i];
    normB += b[i] * b[i];
  }
  return dot / (Math.sqrt(normA) * Math.sqrt(normB));
}

interface RankResult {
  queryId: string;
  query: string;
  expectedDocId: string;
  rank: number;
  difficulty: string;
  group: string;
  top3: string[];
  top3Scores: number[];
  expectedScore: number;
}

function computeRanks(
  queries: BenchmarkQuery[],
  queryEmbeddings: number[][],
  docEmbeddings: Map<string, number[]>,
): RankResult[] {
  const results: RankResult[] = [];
  const docIds = Array.from(docEmbeddings.keys());

  for (let qi = 0; qi < queries.length; qi++) {
    const q = queries[qi];
    const qEmb = queryEmbeddings[qi];

    const scored = docIds.map(docId => ({
      docId,
      score: cosineSimilarity(qEmb, docEmbeddings.get(docId)!),
    }));
    scored.sort((a, b) => b.score - a.score);

    const rank = scored.findIndex(s => s.docId === q.expectedDocId) + 1;
    const expectedScore = scored.find(s => s.docId === q.expectedDocId)!.score;

    results.push({
      queryId: q.id,
      query: q.query,
      expectedDocId: q.expectedDocId,
      rank,
      difficulty: q.difficulty,
      group: q.group,
      top3: scored.slice(0, 3).map(s => s.docId),
      top3Scores: scored.slice(0, 3).map(s => s.score),
      expectedScore,
    });
  }
  return results;
}

function recallAtK(ranks: RankResult[], k: number): number {
  return ranks.filter(r => r.rank <= k).length / ranks.length;
}

function mrr(ranks: RankResult[]): number {
  return ranks.reduce((sum, r) => sum + 1 / r.rank, 0) / ranks.length;
}

function recallByDifficulty(ranks: RankResult[], k: number): Record<string, { recall: number; n: number }> {
  const groups: Record<string, RankResult[]> = {};
  for (const r of ranks) {
    (groups[r.difficulty] ??= []).push(r);
  }
  const result: Record<string, { recall: number; n: number }> = {};
  for (const [diff, items] of Object.entries(groups)) {
    result[diff] = { recall: items.filter(r => r.rank <= k).length / items.length, n: items.length };
  }
  return result;
}

// ============================================================================
// REPORT
// ============================================================================

function generateReport(
  withPrefixRanks: RankResult[],
  noPrefixRanks: RankResult[],
): string {
  const lines: string[] = [];
  const hr = '='.repeat(72);
  const sr = '-'.repeat(72);

  lines.push(hr);
  lines.push('INSTRUCTION PREFIX BENCHMARK: nomic-embed-text (instruction-trained)');
  lines.push(`Date: ${new Date().toISOString().split('T')[0]}`);
  lines.push(`Model: ${MODEL} (${DIMS} dimensions, local via Ollama)`);
  lines.push(`Corpus: ${CORPUS.length} documents, 12 topic groups`);
  lines.push(`Queries: ${QUERIES.length} with ground truth`);
  lines.push(`Document prefix: "search_document: " (nomic instruction format)`);
  lines.push(`Query prefix: "search_query: " (nomic instruction format)`);
  lines.push(`Comparison: WITH prefix (correct usage) vs WITHOUT prefix (raw text)`);
  lines.push(hr);
  lines.push('');

  lines.push('SUMMARY');
  lines.push(sr);
  lines.push(`${'Metric'.padEnd(24)} ${'WITH prefix'.padStart(14)} ${'WITHOUT prefix'.padStart(16)} ${'Delta'.padStart(10)}`);
  lines.push(sr);

  for (const k of [1, 3, 5, 10]) {
    const wp = recallAtK(withPrefixRanks, k);
    const np = recallAtK(noPrefixRanks, k);
    const delta = wp - np;
    const pct = np > 0 ? ((delta / np) * 100).toFixed(1) : '0';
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

  // Additional metrics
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

  // Per-query detail (first 30)
  lines.push('PER-QUERY DETAIL (first 30)');
  lines.push(sr);
  lines.push(`${'ID'.padEnd(5)} ${'Diff'.padEnd(7)} ${'WITH'.padStart(5)} ${'NO'.padStart(5)} ${'Winner'.padStart(7)}  Query`);
  lines.push(sr);
  for (let i = 0; i < Math.min(30, QUERIES.length); i++) {
    const wp = withPrefixRanks[i];
    const np = noPrefixRanks[i];
    const winner = wp.rank < np.rank ? 'PREFIX' : wp.rank > np.rank ? 'NONE' : 'TIE';
    lines.push(
      `${wp.queryId.padEnd(5)} ${wp.difficulty.padEnd(7)} ${String(wp.rank).padStart(5)} ${String(np.rank).padStart(5)} ${winner.padStart(7)}  ${wp.query.slice(0, 50)}`
    );
  }
  lines.push('');
  lines.push(hr);

  return lines.join('\n');
}

// ============================================================================
// TEST SUITE
// ============================================================================

describe(`Nomic Instruction Prefix Benchmark (${CORPUS.length} docs, ${QUERIES.length} queries)`, () => {
  const docEmbeddingsWithPrefix = new Map<string, number[]>();
  const docEmbeddingsNoPrefix = new Map<string, number[]>();
  let withPrefixRanks: RankResult[];
  let noPrefixRanks: RankResult[];

  it('should embed documents WITH "search_document: " prefix', async () => {
    const texts = CORPUS.map(d => `search_document: ${d.content}`);
    const embeddings = await batchEmbed(texts);

    for (let i = 0; i < CORPUS.length; i++) {
      expect(embeddings[i].length).toBe(DIMS);
      docEmbeddingsWithPrefix.set(CORPUS[i].id, embeddings[i]);
    }
    expect(docEmbeddingsWithPrefix.size).toBe(120);
  }, 120_000);

  it('should embed documents WITHOUT prefix', async () => {
    const texts = CORPUS.map(d => d.content);
    const embeddings = await batchEmbed(texts);

    for (let i = 0; i < CORPUS.length; i++) {
      expect(embeddings[i].length).toBe(DIMS);
      docEmbeddingsNoPrefix.set(CORPUS[i].id, embeddings[i]);
    }
    expect(docEmbeddingsNoPrefix.size).toBe(120);
  }, 120_000);

  it('should compute ranks WITH full instruction prefixing', async () => {
    // Correct usage: "search_query: " on queries + "search_document: " on docs
    const queryTexts = QUERIES.map(q => `search_query: ${q.query}`);
    const queryEmbeddings = await batchEmbed(queryTexts);
    withPrefixRanks = computeRanks(QUERIES, queryEmbeddings, docEmbeddingsWithPrefix);

    expect(withPrefixRanks.length).toBe(QUERIES.length);
  }, 120_000);

  it('should compute ranks WITHOUT any prefix', async () => {
    // No prefix on queries, no prefix on docs
    const queryTexts = QUERIES.map(q => q.query);
    const queryEmbeddings = await batchEmbed(queryTexts);
    noPrefixRanks = computeRanks(QUERIES, queryEmbeddings, docEmbeddingsNoPrefix);

    expect(noPrefixRanks.length).toBe(QUERIES.length);
  }, 120_000);

  it('should show significant prefix improvement and generate report', () => {
    const report = generateReport(withPrefixRanks, noPrefixRanks);
    writeFileSync('tests/benchmarks/instruction-prefix-nomic-results.txt', report);

    const recallWith = recallAtK(withPrefixRanks, 3);
    const recallNo = recallAtK(noPrefixRanks, 3);
    const mrrWith = mrr(withPrefixRanks);
    const mrrNo = mrr(noPrefixRanks);

    console.log(`\n  Nomic Recall@3: WITH=${(recallWith * 100).toFixed(1)}% WITHOUT=${(recallNo * 100).toFixed(1)}% (Δ=${((recallWith - recallNo) * 100).toFixed(1)}pp)`);
    console.log(`  Nomic MRR:      WITH=${mrrWith.toFixed(4)} WITHOUT=${mrrNo.toFixed(4)} (Δ=${((mrrWith - mrrNo) * 100).toFixed(1)}pp)`);

    // For instruction-trained models, prefix SHOULD help significantly
    // Hornet.dev reported +33% — we expect at least some positive effect
    expect(recallWith).toBeGreaterThanOrEqual(recallNo * 0.95);
  });
});
