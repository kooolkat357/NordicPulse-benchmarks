/**
 * Instruction Prefix Benchmark: Mistral mistral-embed
 *
 * Mistral's embedding model does NOT have explicit input_type parameter.
 * We test text prefix "search_query: " / "search_document: " (like nomic/E5)
 * to see if Mistral has built-in asymmetric matching or benefits from prefix.
 *
 * Run:
 *   npx vitest run tests/benchmarks/instruction-prefix-mistral.test.ts
 */

import { describe, it, expect } from 'vitest';
import { config } from 'dotenv';
import { writeFileSync } from 'fs';
import { CORPUS, QUERIES } from './instruction-prefix-corpus';
import type { BenchmarkQuery } from './instruction-prefix-corpus';

config({ path: '.env.local' });

const MISTRAL_API_KEY = process.env.MISTRAL_API_KEY;
const MODEL = 'mistral-embed';
const DIMS = 1024;

// ============================================================================
// MISTRAL EMBEDDING API
// ============================================================================

async function getMistralEmbeddings(texts: string[]): Promise<number[][]> {
  if (!MISTRAL_API_KEY) throw new Error('Missing MISTRAL_API_KEY');

  for (let attempt = 0; attempt < 5; attempt++) {
    const res = await fetch('https://api.mistral.ai/v1/embeddings', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${MISTRAL_API_KEY}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ model: MODEL, input: texts }),
    });

    if (res.ok) {
      const data = await res.json() as { data: { embedding: number[]; index: number }[] };
      return data.data.sort((a, b) => a.index - b.index).map(d => d.embedding);
    }

    if (res.status === 429) {
      const wait = Math.min(2000 * Math.pow(2, attempt), 30000);
      console.log(`  Mistral rate limited, waiting ${(wait / 1000).toFixed(1)}s (attempt ${attempt + 1}/5)...`);
      await new Promise(r => setTimeout(r, wait));
      continue;
    }

    const err = await res.text();
    throw new Error(`Mistral embedding failed (${res.status}): ${err.slice(0, 300)}`);
  }
  throw new Error('Mistral rate limit: max retries exceeded');
}

async function batchEmbed(texts: string[], batchSize = 50): Promise<number[][]> {
  const results: number[][] = [];
  for (let i = 0; i < texts.length; i += batchSize) {
    const batch = texts.slice(i, i + batchSize);
    const embeddings = await getMistralEmbeddings(batch);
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
  queryId: string; query: string; expectedDocId: string;
  rank: number; difficulty: string; group: string;
  top3: string[]; top3Scores: number[]; expectedScore: number;
}

function computeRanks(
  queries: BenchmarkQuery[], queryEmbeddings: number[][], docEmbeddings: Map<string, number[]>,
): RankResult[] {
  const docIds = Array.from(docEmbeddings.keys());
  return queries.map((q, qi) => {
    const qEmb = queryEmbeddings[qi];
    const scored = docIds.map(id => ({ docId: id, score: cosineSimilarity(qEmb, docEmbeddings.get(id)!) }));
    scored.sort((a, b) => b.score - a.score);
    const rank = scored.findIndex(s => s.docId === q.expectedDocId) + 1;
    return {
      queryId: q.id, query: q.query, expectedDocId: q.expectedDocId,
      rank, difficulty: q.difficulty, group: q.group,
      top3: scored.slice(0, 3).map(s => s.docId),
      top3Scores: scored.slice(0, 3).map(s => s.score),
      expectedScore: scored.find(s => s.docId === q.expectedDocId)!.score,
    };
  });
}

function recallAtK(ranks: RankResult[], k: number): number {
  return ranks.filter(r => r.rank <= k).length / ranks.length;
}
function mrr(ranks: RankResult[]): number {
  return ranks.reduce((s, r) => s + 1 / r.rank, 0) / ranks.length;
}
function recallByDifficulty(ranks: RankResult[], k: number) {
  const g: Record<string, RankResult[]> = {};
  for (const r of ranks) (g[r.difficulty] ??= []).push(r);
  const out: Record<string, { recall: number; n: number }> = {};
  for (const [d, items] of Object.entries(g))
    out[d] = { recall: items.filter(r => r.rank <= k).length / items.length, n: items.length };
  return out;
}

// ============================================================================
// REPORT
// ============================================================================

function generateReport(withRanks: RankResult[], noRanks: RankResult[]): string {
  const lines: string[] = [];
  const hr = '='.repeat(72);
  const sr = '-'.repeat(72);

  lines.push(hr);
  lines.push('INSTRUCTION PREFIX BENCHMARK: Mistral mistral-embed');
  lines.push(`Date: ${new Date().toISOString().split('T')[0]}`);
  lines.push(`Model: ${MODEL} (${DIMS} dimensions)`);
  lines.push(`Corpus: ${CORPUS.length} docs, ${QUERIES.length} queries`);
  lines.push(`WITH: "search_query: " prefix on queries + "search_document: " on docs`);
  lines.push(`WITHOUT: no prefix on either`);
  lines.push(hr);
  lines.push('');

  lines.push('SUMMARY');
  lines.push(sr);
  lines.push(`${'Metric'.padEnd(24)} ${'WITH prefix'.padStart(14)} ${'WITHOUT prefix'.padStart(16)} ${'Delta'.padStart(10)}`);
  lines.push(sr);

  for (const k of [1, 3, 5, 10]) {
    const wp = recallAtK(withRanks, k), np = recallAtK(noRanks, k);
    const pct = np > 0 ? (((wp - np) / np) * 100).toFixed(1) : '0';
    lines.push(`Recall@${k}`.padEnd(24) + `${(wp * 100).toFixed(1)}%`.padStart(14) + `${(np * 100).toFixed(1)}%`.padStart(16) + `${wp - np >= 0 ? '+' : ''}${pct}%`.padStart(10));
  }
  const mW = mrr(withRanks), mN = mrr(noRanks);
  lines.push('MRR'.padEnd(24) + `${mW.toFixed(4)}`.padStart(14) + `${mN.toFixed(4)}`.padStart(16) + `${mW - mN >= 0 ? '+' : ''}${mN > 0 ? (((mW - mN) / mN) * 100).toFixed(1) : '0'}%`.padStart(10));
  lines.push(sr);
  lines.push('');

  lines.push('RECALL@3 BY DIFFICULTY');
  lines.push(sr);
  for (const d of ['easy', 'medium', 'hard']) {
    const wp = recallByDifficulty(withRanks, 3)[d], np = recallByDifficulty(noRanks, 3)[d];
    if (wp && np) lines.push(`  ${d.padEnd(10)} WITH: ${(wp.recall * 100).toFixed(0)}% (${Math.round(wp.recall * wp.n)}/${wp.n})  WITHOUT: ${(np.recall * 100).toFixed(0)}% (${Math.round(np.recall * np.n)}/${np.n})`);
  }
  lines.push('');

  const mrW = withRanks.reduce((s, r) => s + r.rank, 0) / withRanks.length;
  const mrN = noRanks.reduce((s, r) => s + r.rank, 0) / noRanks.length;
  lines.push('ADDITIONAL METRICS');
  lines.push(sr);
  lines.push(`  Mean rank (WITH):    ${mrW.toFixed(2)}`);
  lines.push(`  Mean rank (WITHOUT): ${mrN.toFixed(2)}`);
  lines.push(`  Prefix wins:  ${withRanks.filter((r, i) => r.rank < noRanks[i].rank).length}/${QUERIES.length}`);
  lines.push(`  Prefix loses: ${withRanks.filter((r, i) => r.rank > noRanks[i].rank).length}/${QUERIES.length}`);
  lines.push(`  Tied:         ${withRanks.filter((r, i) => r.rank === noRanks[i].rank).length}/${QUERIES.length}`);
  lines.push('');
  lines.push(hr);
  return lines.join('\n');
}

// ============================================================================
// TEST SUITE
// ============================================================================

describe(`Mistral Instruction Prefix Benchmark (${CORPUS.length} docs, ${QUERIES.length} queries)`, () => {
  const docEmbsWithPrefix = new Map<string, number[]>();
  const docEmbsNoPrefix = new Map<string, number[]>();
  let withRanks: RankResult[];
  let noRanks: RankResult[];

  it('should embed docs WITH "search_document: " prefix', async () => {
    const texts = CORPUS.map(d => `search_document: ${d.content}`);
    const embs = await batchEmbed(texts);
    for (let i = 0; i < CORPUS.length; i++) {
      expect(embs[i].length).toBe(DIMS);
      docEmbsWithPrefix.set(CORPUS[i].id, embs[i]);
    }
    expect(docEmbsWithPrefix.size).toBe(120);
  }, 120_000);

  it('should embed docs WITHOUT prefix', async () => {
    const texts = CORPUS.map(d => d.content);
    const embs = await batchEmbed(texts);
    for (let i = 0; i < CORPUS.length; i++) {
      expect(embs[i].length).toBe(DIMS);
      docEmbsNoPrefix.set(CORPUS[i].id, embs[i]);
    }
    expect(docEmbsNoPrefix.size).toBe(120);
  }, 120_000);

  it('should compute ranks WITH prefix', async () => {
    const qTexts = QUERIES.map(q => `search_query: ${q.query}`);
    const qEmbs = await batchEmbed(qTexts);
    withRanks = computeRanks(QUERIES, qEmbs, docEmbsWithPrefix);
    expect(withRanks.length).toBe(QUERIES.length);
  }, 120_000);

  it('should compute ranks WITHOUT prefix', async () => {
    const qTexts = QUERIES.map(q => q.query);
    const qEmbs = await batchEmbed(qTexts);
    noRanks = computeRanks(QUERIES, qEmbs, docEmbsNoPrefix);
    expect(noRanks.length).toBe(QUERIES.length);
  }, 120_000);

  it('should generate report', () => {
    const report = generateReport(withRanks, noRanks);
    writeFileSync('tests/benchmarks/instruction-prefix-mistral-results.txt', report);

    const rW = recallAtK(withRanks, 3), rN = recallAtK(noRanks, 3);
    console.log(`\n  Mistral Recall@3: WITH=${(rW * 100).toFixed(1)}% WITHOUT=${(rN * 100).toFixed(1)}% (Δ=${((rW - rN) * 100).toFixed(1)}pp)`);
    expect(rW).toBeGreaterThanOrEqual(rN * 0.9);
  });
});
