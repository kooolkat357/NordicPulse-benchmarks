/**
 * Instruction Prefix Benchmark: Qwen3-Embedding (Alibaba, China)
 *
 * Run isolated because the 4096-dim model needs more memory.
 *
 * Run:
 *   npx vitest run tests/benchmarks/instruction-prefix-qwen3.test.ts
 */

import { describe, it, expect } from 'vitest';
import { writeFileSync } from 'fs';
import { CORPUS, QUERIES } from './instruction-prefix-corpus';
import type { BenchmarkQuery } from './instruction-prefix-corpus';

const OLLAMA_URL = 'http://localhost:11434/api/embed';
const MODEL = 'qwen3-embedding';
const DIMS = 4096;
const Q_PREFIX = 'search_query: ';
const D_PREFIX = 'search_document: ';

async function getEmbeddings(texts: string[]): Promise<number[][]> {
  const res = await fetch(OLLAMA_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ model: MODEL, input: texts }),
  });
  if (!res.ok) throw new Error(`Ollama failed (${res.status}): ${(await res.text()).slice(0, 200)}`);
  return (await res.json() as { embeddings: number[][] }).embeddings;
}

async function batchEmbed(texts: string[]): Promise<number[][]> {
  const results: number[][] = [];
  for (let i = 0; i < texts.length; i += 3) {
    const batch = texts.slice(i, i + 3);
    results.push(...await getEmbeddings(batch));
    if (i + 3 < texts.length) await new Promise(r => setTimeout(r, 500));
  }
  return results;
}

function cosineSimilarity(a: number[], b: number[]): number {
  let dot = 0, nA = 0, nB = 0;
  for (let i = 0; i < a.length; i++) { dot += a[i] * b[i]; nA += a[i] * a[i]; nB += b[i] * b[i]; }
  return dot / (Math.sqrt(nA) * Math.sqrt(nB));
}

interface RankResult { queryId: string; rank: number; difficulty: string; }

function computeRanks(qEmbs: number[][], docMap: Map<string, number[]>): RankResult[] {
  const docIds = Array.from(docMap.keys());
  return QUERIES.map((q, qi) => {
    const scored = docIds.map(id => ({ id, s: cosineSimilarity(qEmbs[qi], docMap.get(id)!) }));
    scored.sort((a, b) => b.s - a.s);
    return { queryId: q.id, rank: scored.findIndex(s => s.id === q.expectedDocId) + 1, difficulty: q.difficulty };
  });
}

function recallAtK(r: RankResult[], k: number) { return r.filter(x => x.rank <= k).length / r.length; }
function mrr(r: RankResult[]) { return r.reduce((s, x) => s + 1 / x.rank, 0) / r.length; }

describe('Qwen3-Embedding Benchmark (isolated)', () => {
  let withRanks: RankResult[];
  let noRanks: RankResult[];

  it('should run full benchmark WITH prefix', async () => {
    const docEmbs = await batchEmbed(CORPUS.map(d => `${D_PREFIX}${d.content}`));
    const docMap = new Map<string, number[]>();
    CORPUS.forEach((d, i) => docMap.set(d.id, docEmbs[i]));

    const qEmbs = await batchEmbed(QUERIES.map(q => `${Q_PREFIX}${q.query}`));
    withRanks = computeRanks(qEmbs, docMap);
    expect(withRanks.length).toBe(120);
  }, 600_000);

  it('should run full benchmark WITHOUT prefix', async () => {
    const docEmbs = await batchEmbed(CORPUS.map(d => d.content));
    const docMap = new Map<string, number[]>();
    CORPUS.forEach((d, i) => docMap.set(d.id, docEmbs[i]));

    const qEmbs = await batchEmbed(QUERIES.map(q => q.query));
    noRanks = computeRanks(qEmbs, docMap);
    expect(noRanks.length).toBe(120);
  }, 600_000);

  it('should output results', () => {
    const rW3 = recallAtK(withRanks, 3), rN3 = recallAtK(noRanks, 3);
    const rW1 = recallAtK(withRanks, 1), rN1 = recallAtK(noRanks, 1);
    const mW = mrr(withRanks), mN = mrr(noRanks);
    const wins = withRanks.filter((r, i) => r.rank < noRanks[i].rank).length;
    const loses = withRanks.filter((r, i) => r.rank > noRanks[i].rank).length;
    const tied = withRanks.filter((r, i) => r.rank === noRanks[i].rank).length;

    const report = [
      '=' .repeat(72),
      'INSTRUCTION PREFIX BENCHMARK: Qwen3-Embedding (Alibaba, China)',
      `Date: ${new Date().toISOString().split('T')[0]}`,
      `Model: ${MODEL} (${DIMS} dimensions, local Ollama)`,
      `Corpus: ${CORPUS.length} docs, ${QUERIES.length} queries`,
      `WITH: "${Q_PREFIX}" on queries + "${D_PREFIX}" on docs`,
      `WITHOUT: no prefix`,
      '='.repeat(72),
      '',
      `Recall@1: WITH=${(rW1*100).toFixed(1)}%  WITHOUT=${(rN1*100).toFixed(1)}%  Δ=${((rW1-rN1)*100).toFixed(1)}pp`,
      `Recall@3: WITH=${(rW3*100).toFixed(1)}%  WITHOUT=${(rN3*100).toFixed(1)}%  Δ=${((rW3-rN3)*100).toFixed(1)}pp`,
      `MRR:      WITH=${mW.toFixed(4)}   WITHOUT=${mN.toFixed(4)}   Δ=${((mW-mN)/mN*100).toFixed(1)}%`,
      `Mean rank: WITH=${(withRanks.reduce((s,r)=>s+r.rank,0)/120).toFixed(2)} WITHOUT=${(noRanks.reduce((s,r)=>s+r.rank,0)/120).toFixed(2)}`,
      `Wins/Loses/Tied: ${wins}/${loses}/${tied}`,
      '',
      '='.repeat(72),
    ].join('\n');

    writeFileSync('tests/benchmarks/instruction-prefix-qwen3-results.txt', report);
    console.log(`\n  Qwen3: R@3 WITH=${(rW3*100).toFixed(1)}% WITHOUT=${(rN3*100).toFixed(1)}% | W/L/T=${wins}/${loses}/${tied}`);
  });
});
