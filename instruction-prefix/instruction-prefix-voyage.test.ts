/**
 * Instruction Prefix Benchmark: Voyage AI voyage-3 (Anthropic-partnered)
 *
 * Voyage uses `input_type`:
 *   - "query" for queries
 *   - "document" for documents
 *
 * Run:
 *   npx vitest run tests/benchmarks/instruction-prefix-voyage.test.ts
 */

import { describe, it, expect } from 'vitest';
import { config } from 'dotenv';
import { writeFileSync } from 'fs';
import { CORPUS, QUERIES } from './instruction-prefix-corpus';
import type { BenchmarkQuery } from './instruction-prefix-corpus';

config({ path: '.env.local' });

const VOYAGE_API_KEY = process.env.VOYAGEAI_API;
const MODEL = 'voyage-3';
const DIMS = 1024;

type VoyageInputType = 'query' | 'document';

async function getVoyageEmbeddings(texts: string[], inputType: VoyageInputType): Promise<number[][]> {
  if (!VOYAGE_API_KEY) throw new Error('Missing VOYAGEAI_API');

  for (let attempt = 0; attempt < 5; attempt++) {
    const res = await fetch('https://api.voyageai.com/v1/embeddings', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${VOYAGE_API_KEY}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ model: MODEL, input: texts, input_type: inputType }),
    });

    if (res.ok) {
      const data = await res.json() as { data: { embedding: number[]; index: number }[] };
      return data.data.sort((a, b) => a.index - b.index).map(d => d.embedding);
    }

    if (res.status === 429) {
      const wait = Math.min(2000 * Math.pow(2, attempt), 30000);
      console.log(`  Voyage rate limited, waiting ${(wait / 1000).toFixed(1)}s (attempt ${attempt + 1}/5)...`);
      await new Promise(r => setTimeout(r, wait));
      continue;
    }

    const err = await res.text();
    throw new Error(`Voyage embedding failed (${res.status}): ${err.slice(0, 300)}`);
  }
  throw new Error('Voyage rate limit: max retries exceeded');
}

async function batchEmbed(texts: string[], inputType: VoyageInputType, batchSize = 8): Promise<number[][]> {
  const results: number[][] = [];
  for (let i = 0; i < texts.length; i += batchSize) {
    const batch = texts.slice(i, i + batchSize);
    results.push(...await getVoyageEmbeddings(batch, inputType));
    if (i + batchSize < texts.length) {
      // 3 RPM limit on free tier — wait 22s between requests
      await new Promise(r => setTimeout(r, 22000));
    }
  }
  return results;
}

function cosineSimilarity(a: number[], b: number[]): number {
  let dot = 0, nA = 0, nB = 0;
  for (let i = 0; i < a.length; i++) { dot += a[i] * b[i]; nA += a[i] * a[i]; nB += b[i] * b[i]; }
  return dot / (Math.sqrt(nA) * Math.sqrt(nB));
}

interface RankResult {
  queryId: string; query: string; expectedDocId: string;
  rank: number; difficulty: string; group: string;
}

function computeRanks(qEmbs: number[][], docMap: Map<string, number[]>): RankResult[] {
  const docIds = Array.from(docMap.keys());
  return QUERIES.map((q, qi) => {
    const scored = docIds.map(id => ({ docId: id, score: cosineSimilarity(qEmbs[qi], docMap.get(id)!) }));
    scored.sort((a, b) => b.score - a.score);
    return {
      queryId: q.id, query: q.query, expectedDocId: q.expectedDocId,
      rank: scored.findIndex(s => s.docId === q.expectedDocId) + 1,
      difficulty: q.difficulty, group: q.group,
    };
  });
}

function recallAtK(r: RankResult[], k: number) { return r.filter(x => x.rank <= k).length / r.length; }
function mrr(r: RankResult[]) { return r.reduce((s, x) => s + 1 / x.rank, 0) / r.length; }
function recallByDifficulty(ranks: RankResult[], k: number) {
  const g: Record<string, RankResult[]> = {};
  for (const r of ranks) (g[r.difficulty] ??= []).push(r);
  const out: Record<string, { recall: number; n: number }> = {};
  for (const [d, items] of Object.entries(g))
    out[d] = { recall: items.filter(r => r.rank <= k).length / items.length, n: items.length };
  return out;
}

function generateReport(withRanks: RankResult[], noRanks: RankResult[]): string {
  const lines: string[] = [];
  const hr = '='.repeat(72);
  const sr = '-'.repeat(72);

  lines.push(hr);
  lines.push('INSTRUCTION PREFIX BENCHMARK: Voyage AI voyage-3');
  lines.push(`Date: ${new Date().toISOString().split('T')[0]}`);
  lines.push(`Model: ${MODEL} (${DIMS} dimensions, Anthropic-partnered)`);
  lines.push(`Corpus: ${CORPUS.length} docs, ${QUERIES.length} queries`);
  lines.push(`WITH: input_type=query (queries) + document (docs)`);
  lines.push(`WITHOUT: input_type=document (both)`);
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
  const wins = withRanks.filter((r, i) => r.rank < noRanks[i].rank).length;
  const loses = withRanks.filter((r, i) => r.rank > noRanks[i].rank).length;
  const tied = withRanks.filter((r, i) => r.rank === noRanks[i].rank).length;
  lines.push('ADDITIONAL METRICS');
  lines.push(sr);
  lines.push(`  Mean rank (WITH):    ${mrW.toFixed(2)}`);
  lines.push(`  Mean rank (WITHOUT): ${mrN.toFixed(2)}`);
  lines.push(`  Prefix wins:  ${wins}/${QUERIES.length}`);
  lines.push(`  Prefix loses: ${loses}/${QUERIES.length}`);
  lines.push(`  Tied:         ${tied}/${QUERIES.length}`);
  lines.push('');
  lines.push(hr);
  return lines.join('\n');
}

describe(`Voyage AI Instruction Prefix Benchmark (${CORPUS.length} docs, ${QUERIES.length} queries)`, () => {
  const docEmbs = new Map<string, number[]>();
  let withRanks: RankResult[];
  let noRanks: RankResult[];

  it('should embed docs with document input_type', async () => {
    const texts = CORPUS.map(d => d.content);
    const embs = await batchEmbed(texts, 'document');
    for (let i = 0; i < CORPUS.length; i++) {
      expect(embs[i].length).toBe(DIMS);
      docEmbs.set(CORPUS[i].id, embs[i]);
    }
    expect(docEmbs.size).toBe(120);
  }, 600_000);

  it('should compute ranks WITH query input_type', async () => {
    const qEmbs = await batchEmbed(QUERIES.map(q => q.query), 'query');
    withRanks = computeRanks(qEmbs, docEmbs);
    expect(withRanks.length).toBe(QUERIES.length);
  }, 600_000);

  it('should compute ranks WITHOUT (queries as document)', async () => {
    const qEmbs = await batchEmbed(QUERIES.map(q => q.query), 'document');
    noRanks = computeRanks(qEmbs, docEmbs);
    expect(noRanks.length).toBe(QUERIES.length);
  }, 600_000);

  it('should generate report', () => {
    const report = generateReport(withRanks, noRanks);
    writeFileSync('tests/benchmarks/instruction-prefix-voyage-results.txt', report);

    const rW = recallAtK(withRanks, 3), rN = recallAtK(noRanks, 3);
    console.log(`\n  Voyage Recall@3: WITH=${(rW * 100).toFixed(1)}% WITHOUT=${(rN * 100).toFixed(1)}% (Δ=${((rW - rN) * 100).toFixed(1)}pp)`);
    expect(rW).toBeGreaterThanOrEqual(rN * 0.9);
  });
});
