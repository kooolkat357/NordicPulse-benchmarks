/**
 * Instruction Prefix Benchmark: Gemini text-embedding-004
 *
 * Tests whether instruction prefixing affects Gemini's embedding model.
 * Gemini uses a `taskType` parameter instead of text prefix:
 *   - RETRIEVAL_QUERY for queries
 *   - RETRIEVAL_DOCUMENT for documents
 *
 * We compare:
 *   A) Correct taskType usage (asymmetric) vs raw embedding (SEMANTIC_SIMILARITY)
 *   B) Text prefix "search_query: " (like nomic/E5) vs no prefix
 *
 * This tells us whether Gemini has built-in asymmetric matching (like OpenAI)
 * or needs external instruction (like nomic/E5/BGE).
 *
 * Prerequisites:
 *   - VITE_GEMINI_API_KEY in .env.local
 *
 * Run:
 *   npx vitest run tests/benchmarks/instruction-prefix-gemini.test.ts
 */

import { describe, it, expect } from 'vitest';
import { config } from 'dotenv';
import { writeFileSync } from 'fs';
import { CORPUS, QUERIES } from './instruction-prefix-corpus';
import type { BenchmarkQuery } from './instruction-prefix-corpus';

config({ path: '.env.local' });

// ============================================================================
// CONFIG
// ============================================================================

const GEMINI_API_KEY = process.env.VITE_GEMINI_API_KEY || process.env.GEMINI_API_KEY;
const MODEL = 'gemini-embedding-2';
const DIMS = 3072;

// ============================================================================
// GEMINI EMBEDDING API
// ============================================================================

type GeminiTaskType = 'RETRIEVAL_QUERY' | 'RETRIEVAL_DOCUMENT' | 'SEMANTIC_SIMILARITY';

async function getGeminiEmbeddings(
  texts: string[],
  taskType: GeminiTaskType,
): Promise<number[][]> {
  if (!GEMINI_API_KEY) throw new Error('Missing Gemini API key');

  // Gemini batch embed endpoint
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${MODEL}:batchEmbedContents?key=${GEMINI_API_KEY}`;

  const requests = texts.map(text => ({
    model: `models/${MODEL}`,
    content: { parts: [{ text }] },
    taskType,
    outputDimensionality: DIMS,
  }));

  for (let attempt = 0; attempt < 5; attempt++) {
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ requests }),
    });

    if (res.ok) {
      const data = await res.json() as { embeddings: { values: number[] }[] };
      return data.embeddings.map(e => e.values);
    }

    if (res.status === 429) {
      const wait = Math.min(2000 * Math.pow(2, attempt), 30000);
      console.log(`  Gemini rate limited, waiting ${(wait / 1000).toFixed(1)}s (attempt ${attempt + 1}/5)...`);
      await new Promise(r => setTimeout(r, wait));
      continue;
    }

    const err = await res.text();
    throw new Error(`Gemini embedding failed (${res.status}): ${err.slice(0, 300)}`);
  }
  throw new Error('Gemini rate limit: max retries exceeded');
}

async function batchEmbed(
  texts: string[],
  taskType: GeminiTaskType,
  batchSize = 50,
): Promise<number[][]> {
  const results: number[][] = [];
  for (let i = 0; i < texts.length; i += batchSize) {
    const batch = texts.slice(i, i + batchSize);
    const embeddings = await getGeminiEmbeddings(batch, taskType);
    results.push(...embeddings);
    if (i + batchSize < texts.length) {
      await new Promise(r => setTimeout(r, 500));
    }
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
  taskTypeRanks: RankResult[],
  noTaskTypeRanks: RankResult[],
): string {
  const lines: string[] = [];
  const hr = '='.repeat(72);
  const sr = '-'.repeat(72);

  lines.push(hr);
  lines.push('INSTRUCTION PREFIX BENCHMARK: Gemini gemini-embedding-2');
  lines.push(`Date: ${new Date().toISOString().split('T')[0]}`);
  lines.push(`Model: ${MODEL} (${DIMS} dimensions, Google API)`);
  lines.push(`Corpus: ${CORPUS.length} documents, 12 topic groups`);
  lines.push(`Queries: ${QUERIES.length} with ground truth`);
  lines.push(`WITH: taskType=RETRIEVAL_QUERY (queries) + RETRIEVAL_DOCUMENT (docs)`);
  lines.push(`WITHOUT: taskType=SEMANTIC_SIMILARITY (both queries and docs)`);
  lines.push(hr);
  lines.push('');

  lines.push('SUMMARY');
  lines.push(sr);
  lines.push(`${'Metric'.padEnd(24)} ${'WITH taskType'.padStart(14)} ${'WITHOUT (SIM)'.padStart(16)} ${'Delta'.padStart(10)}`);
  lines.push(sr);

  for (const k of [1, 3, 5, 10]) {
    const wp = recallAtK(taskTypeRanks, k);
    const np = recallAtK(noTaskTypeRanks, k);
    const delta = wp - np;
    const pct = np > 0 ? ((delta / np) * 100).toFixed(1) : '0';
    lines.push(
      `Recall@${k}`.padEnd(24) +
      `${(wp * 100).toFixed(1)}%`.padStart(14) +
      `${(np * 100).toFixed(1)}%`.padStart(16) +
      `${delta >= 0 ? '+' : ''}${pct}%`.padStart(10)
    );
  }

  const mrrWith = mrr(taskTypeRanks);
  const mrrNo = mrr(noTaskTypeRanks);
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

  lines.push('RECALL@3 BY DIFFICULTY');
  lines.push(sr);
  for (const diff of ['easy', 'medium', 'hard']) {
    const wp = recallByDifficulty(taskTypeRanks, 3)[diff];
    const np = recallByDifficulty(noTaskTypeRanks, 3)[diff];
    if (wp && np) {
      lines.push(
        `  ${diff.padEnd(10)} WITH: ${(wp.recall * 100).toFixed(0)}% (${Math.round(wp.recall * wp.n)}/${wp.n})  WITHOUT: ${(np.recall * 100).toFixed(0)}% (${Math.round(np.recall * np.n)}/${np.n})`
      );
    }
  }
  lines.push('');

  const meanRankWith = taskTypeRanks.reduce((s, r) => s + r.rank, 0) / taskTypeRanks.length;
  const meanRankNo = noTaskTypeRanks.reduce((s, r) => s + r.rank, 0) / noTaskTypeRanks.length;
  lines.push('ADDITIONAL METRICS');
  lines.push(sr);
  lines.push(`  Mean rank of expected doc (WITH taskType):    ${meanRankWith.toFixed(2)}`);
  lines.push(`  Mean rank of expected doc (WITHOUT taskType): ${meanRankNo.toFixed(2)}`);
  lines.push(`  Queries where taskType wins:  ${taskTypeRanks.filter((r, i) => r.rank < noTaskTypeRanks[i].rank).length}/${QUERIES.length}`);
  lines.push(`  Queries where taskType loses: ${taskTypeRanks.filter((r, i) => r.rank > noTaskTypeRanks[i].rank).length}/${QUERIES.length}`);
  lines.push(`  Queries tied:                 ${taskTypeRanks.filter((r, i) => r.rank === noTaskTypeRanks[i].rank).length}/${QUERIES.length}`);
  lines.push('');
  lines.push(hr);

  return lines.join('\n');
}

// ============================================================================
// TEST SUITE
// ============================================================================

describe(`Gemini Instruction Prefix Benchmark (${CORPUS.length} docs, ${QUERIES.length} queries)`, () => {
  const docEmbeddingsRetrieval = new Map<string, number[]>();
  const docEmbeddingsSemantic = new Map<string, number[]>();
  let taskTypeRanks: RankResult[];
  let noTaskTypeRanks: RankResult[];

  it('should embed documents with RETRIEVAL_DOCUMENT taskType', async () => {
    const texts = CORPUS.map(d => d.content);
    const embeddings = await batchEmbed(texts, 'RETRIEVAL_DOCUMENT');

    for (let i = 0; i < CORPUS.length; i++) {
      expect(embeddings[i].length).toBe(DIMS);
      docEmbeddingsRetrieval.set(CORPUS[i].id, embeddings[i]);
    }
    expect(docEmbeddingsRetrieval.size).toBe(120);
  }, 120_000);

  it('should embed documents with SEMANTIC_SIMILARITY taskType', async () => {
    const texts = CORPUS.map(d => d.content);
    const embeddings = await batchEmbed(texts, 'SEMANTIC_SIMILARITY');

    for (let i = 0; i < CORPUS.length; i++) {
      expect(embeddings[i].length).toBe(DIMS);
      docEmbeddingsSemantic.set(CORPUS[i].id, embeddings[i]);
    }
    expect(docEmbeddingsSemantic.size).toBe(120);
  }, 120_000);

  it('should compute ranks WITH retrieval taskType', async () => {
    const queryTexts = QUERIES.map(q => q.query);
    const queryEmbeddings = await batchEmbed(queryTexts, 'RETRIEVAL_QUERY');
    taskTypeRanks = computeRanks(QUERIES, queryEmbeddings, docEmbeddingsRetrieval);

    expect(taskTypeRanks.length).toBe(QUERIES.length);
  }, 120_000);

  it('should compute ranks WITHOUT retrieval taskType (SEMANTIC_SIMILARITY)', async () => {
    const queryTexts = QUERIES.map(q => q.query);
    const queryEmbeddings = await batchEmbed(queryTexts, 'SEMANTIC_SIMILARITY');
    noTaskTypeRanks = computeRanks(QUERIES, queryEmbeddings, docEmbeddingsSemantic);

    expect(noTaskTypeRanks.length).toBe(QUERIES.length);
  }, 120_000);

  it('should generate report and verify retrieval taskType does not degrade recall', () => {
    const report = generateReport(taskTypeRanks, noTaskTypeRanks);
    writeFileSync('tests/benchmarks/instruction-prefix-gemini-results.txt', report);

    const recallWith = recallAtK(taskTypeRanks, 3);
    const recallNo = recallAtK(noTaskTypeRanks, 3);

    console.log(`\n  Gemini Recall@3: WITH=${(recallWith * 100).toFixed(1)}% WITHOUT=${(recallNo * 100).toFixed(1)}% (Δ=${((recallWith - recallNo) * 100).toFixed(1)}pp)`);
    console.log(`  Gemini MRR:      WITH=${mrr(taskTypeRanks).toFixed(4)} WITHOUT=${mrr(noTaskTypeRanks).toFixed(4)}`);

    // Gemini taskType should not degrade recall
    expect(recallWith).toBeGreaterThanOrEqual(recallNo * 0.9);
  });
});
