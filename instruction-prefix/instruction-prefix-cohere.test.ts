/**
 * Instruction Prefix Benchmark: Cohere embed-v4.0
 *
 * Cohere is instruction-trained and uses explicit `input_type`:
 *   - "search_query" for queries
 *   - "search_document" for documents
 *
 * We compare correct input_type usage vs no distinction (both as "search_document").
 *
 * Run:
 *   npx vitest run tests/benchmarks/instruction-prefix-cohere.test.ts
 */

import { describe, it, expect } from 'vitest';
import { config } from 'dotenv';
import { writeFileSync } from 'fs';
import { CORPUS, QUERIES } from './instruction-prefix-corpus';
import type { BenchmarkQuery } from './instruction-prefix-corpus';

config({ path: '.env.local' });

const COHERE_API_KEY = process.env.COHERE_API_KEY;
const MODEL = 'embed-v4.0';
const DIMS = 1536;

// ============================================================================
// COHERE EMBEDDING API
// ============================================================================

type CohereInputType = 'search_query' | 'search_document';

async function getCohereEmbeddings(
  texts: string[],
  inputType: CohereInputType,
): Promise<number[][]> {
  if (!COHERE_API_KEY) throw new Error('Missing COHERE_API_KEY');

  for (let attempt = 0; attempt < 5; attempt++) {
    const res = await fetch('https://api.cohere.com/v2/embed', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${COHERE_API_KEY}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        texts,
        model: MODEL,
        input_type: inputType,
        embedding_types: ['float'],
      }),
    });

    if (res.ok) {
      const data = await res.json() as { embeddings: { float: number[][] } };
      return data.embeddings.float;
    }

    if (res.status === 429) {
      const wait = Math.min(2000 * Math.pow(2, attempt), 30000);
      console.log(`  Cohere rate limited, waiting ${(wait / 1000).toFixed(1)}s (attempt ${attempt + 1}/5)...`);
      await new Promise(r => setTimeout(r, wait));
      continue;
    }

    const err = await res.text();
    throw new Error(`Cohere embedding failed (${res.status}): ${err.slice(0, 300)}`);
  }
  throw new Error('Cohere rate limit: max retries exceeded');
}

async function batchEmbed(
  texts: string[],
  inputType: CohereInputType,
  batchSize = 48,
): Promise<number[][]> {
  const results: number[][] = [];
  for (let i = 0; i < texts.length; i += batchSize) {
    const batch = texts.slice(i, i + batchSize);
    const embeddings = await getCohereEmbeddings(batch, inputType);
    results.push(...embeddings);
    if (i + batchSize < texts.length) {
      await new Promise(r => setTimeout(r, 500));
    }
  }
  return results;
}

// ============================================================================
// METRICS (same as other benchmarks)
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
  lines.push('INSTRUCTION PREFIX BENCHMARK: Cohere embed-v4.0');
  lines.push(`Date: ${new Date().toISOString().split('T')[0]}`);
  lines.push(`Model: ${MODEL} (${DIMS} dimensions)`);
  lines.push(`Corpus: ${CORPUS.length} docs, ${QUERIES.length} queries`);
  lines.push(`WITH: input_type=search_query (queries) + search_document (docs)`);
  lines.push(`WITHOUT: input_type=search_document (both)`);
  lines.push(hr);
  lines.push('');

  lines.push('SUMMARY');
  lines.push(sr);
  lines.push(`${'Metric'.padEnd(24)} ${'WITH type'.padStart(14)} ${'WITHOUT type'.padStart(16)} ${'Delta'.padStart(10)}`);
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

describe(`Cohere Instruction Prefix Benchmark (${CORPUS.length} docs, ${QUERIES.length} queries)`, () => {
  const docEmbsWith = new Map<string, number[]>();
  const docEmbsNo = new Map<string, number[]>();
  let withRanks: RankResult[];
  let noRanks: RankResult[];

  it('should embed docs with search_document input_type', async () => {
    const texts = CORPUS.map(d => d.content);
    const embs = await batchEmbed(texts, 'search_document');
    for (let i = 0; i < CORPUS.length; i++) {
      expect(embs[i].length).toBe(DIMS);
      docEmbsWith.set(CORPUS[i].id, embs[i]);
      docEmbsNo.set(CORPUS[i].id, embs[i]); // docs always use search_document
    }
    expect(docEmbsWith.size).toBe(120);
  }, 120_000);

  it('should compute ranks WITH search_query input_type', async () => {
    const qTexts = QUERIES.map(q => q.query);
    const qEmbs = await batchEmbed(qTexts, 'search_query');
    withRanks = computeRanks(QUERIES, qEmbs, docEmbsWith);
    expect(withRanks.length).toBe(QUERIES.length);
  }, 120_000);

  it('should compute ranks WITHOUT (queries as search_document)', async () => {
    const qTexts = QUERIES.map(q => q.query);
    const qEmbs = await batchEmbed(qTexts, 'search_document');
    noRanks = computeRanks(QUERIES, qEmbs, docEmbsNo);
    expect(noRanks.length).toBe(QUERIES.length);
  }, 120_000);

  it('should generate report', () => {
    const report = generateReport(withRanks, noRanks);
    writeFileSync('tests/benchmarks/instruction-prefix-cohere-results.txt', report);

    const rW = recallAtK(withRanks, 3), rN = recallAtK(noRanks, 3);
    console.log(`\n  Cohere Recall@3: WITH=${(rW * 100).toFixed(1)}% WITHOUT=${(rN * 100).toFixed(1)}% (Δ=${((rW - rN) * 100).toFixed(1)}pp)`);
    expect(rW).toBeGreaterThanOrEqual(rN * 0.9);
  });
});
