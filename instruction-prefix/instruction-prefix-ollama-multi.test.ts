/**
 * Instruction Prefix Benchmark: Multiple Ollama Models
 *
 * Tests 4 open-source models via Ollama to compare prefix effect:
 *   - bge-m3 (BAAI, instruction-trained, multilingual)
 *   - qwen3-embedding (Alibaba, instruction-trained, multilingual)
 *   - mxbai-embed-large (Mixedbread, instruction-trained)
 *   - snowflake-arctic-embed2 (Snowflake, instruction-trained)
 *
 * Each model tested with and without instruction prefix.
 * Prefix format varies per model family.
 *
 * Run:
 *   npx vitest run tests/benchmarks/instruction-prefix-ollama-multi.test.ts
 */

import { describe, it, expect } from 'vitest';
import { writeFileSync } from 'fs';
import { CORPUS, QUERIES } from './instruction-prefix-corpus';
import type { BenchmarkQuery } from './instruction-prefix-corpus';

const OLLAMA_URL = 'http://localhost:11434/api/embed';

// ============================================================================
// MODEL CONFIGS
// ============================================================================

interface ModelConfig {
  name: string;
  ollamaModel: string;
  dims: number;
  queryPrefix: string;
  docPrefix: string;
  origin: string;
}

const MODELS: ModelConfig[] = [
  {
    name: 'BGE-M3',
    ollamaModel: 'bge-m3',
    dims: 1024,
    queryPrefix: 'Represent this sentence for searching relevant passages: ',
    docPrefix: '',
    origin: 'BAAI (Beijing Academy of AI)',
  },
  {
    name: 'Qwen3-Embedding',
    ollamaModel: 'qwen3-embedding',
    dims: 4096,
    queryPrefix: 'search_query: ',
    docPrefix: 'search_document: ',
    origin: 'Alibaba (China)',
  },
  {
    name: 'mxbai-embed-large',
    ollamaModel: 'mxbai-embed-large',
    dims: 1024,
    queryPrefix: 'Represent this sentence for searching relevant passages: ',
    docPrefix: '',
    origin: 'Mixedbread (Germany)',
  },
  {
    name: 'Snowflake Arctic Embed 2',
    ollamaModel: 'snowflake-arctic-embed2',
    dims: 1024,
    queryPrefix: 'Represent this sentence for searching relevant passages: ',
    docPrefix: '',
    origin: 'Snowflake (US)',
  },
];

// ============================================================================
// OLLAMA EMBEDDING
// ============================================================================

async function getOllamaEmbeddings(model: string, texts: string[]): Promise<number[][]> {
  const res = await fetch(OLLAMA_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ model, input: texts }),
  });
  if (!res.ok) {
    const err = await res.text();
    throw new Error(`Ollama ${model} failed (${res.status}): ${err.slice(0, 200)}`);
  }
  const data = await res.json() as { embeddings: number[][] };
  return data.embeddings;
}

async function batchEmbed(model: string, texts: string[], batchSize = 10): Promise<number[][]> {
  const results: number[][] = [];
  for (let i = 0; i < texts.length; i += batchSize) {
    const batch = texts.slice(i, i + batchSize);
    const embeddings = await getOllamaEmbeddings(model, batch);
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
  queryId: string; query: string; expectedDocId: string;
  rank: number; difficulty: string; group: string;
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
    return { queryId: q.id, query: q.query, expectedDocId: q.expectedDocId, rank, difficulty: q.difficulty, group: q.group };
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
// RUN ONE MODEL
// ============================================================================

interface ModelResult {
  config: ModelConfig;
  withPrefixRanks: RankResult[];
  noPrefixRanks: RankResult[];
}

async function benchmarkModel(cfg: ModelConfig): Promise<ModelResult> {
  console.log(`\n  Benchmarking ${cfg.name} (${cfg.ollamaModel})...`);

  // Embed docs WITH prefix
  const docTextsWithPrefix = CORPUS.map(d => cfg.docPrefix ? `${cfg.docPrefix}${d.content}` : d.content);
  const docEmbsWithPrefix = await batchEmbed(cfg.ollamaModel, docTextsWithPrefix);
  const docMapWith = new Map<string, number[]>();
  CORPUS.forEach((d, i) => docMapWith.set(d.id, docEmbsWithPrefix[i]));

  // Embed docs WITHOUT prefix
  const docTextsNoPrefix = CORPUS.map(d => d.content);
  const docEmbsNoPrefix = await batchEmbed(cfg.ollamaModel, docTextsNoPrefix);
  const docMapNo = new Map<string, number[]>();
  CORPUS.forEach((d, i) => docMapNo.set(d.id, docEmbsNoPrefix[i]));

  // Queries WITH prefix
  const qWithPrefix = QUERIES.map(q => `${cfg.queryPrefix}${q.query}`);
  const qEmbsWith = await batchEmbed(cfg.ollamaModel, qWithPrefix);
  const withPrefixRanks = computeRanks(QUERIES, qEmbsWith, docMapWith);

  // Queries WITHOUT prefix
  const qNoPrefix = QUERIES.map(q => q.query);
  const qEmbsNo = await batchEmbed(cfg.ollamaModel, qNoPrefix);
  const noPrefixRanks = computeRanks(QUERIES, qEmbsNo, docMapNo);

  const rW = recallAtK(withPrefixRanks, 3);
  const rN = recallAtK(noPrefixRanks, 3);
  const wins = withPrefixRanks.filter((r, i) => r.rank < noPrefixRanks[i].rank).length;
  const loses = withPrefixRanks.filter((r, i) => r.rank > noPrefixRanks[i].rank).length;
  const tied = withPrefixRanks.filter((r, i) => r.rank === noPrefixRanks[i].rank).length;
  console.log(`  ${cfg.name}: Recall@3 WITH=${(rW * 100).toFixed(1)}% WITHOUT=${(rN * 100).toFixed(1)}% (Δ=${((rW - rN) * 100).toFixed(1)}pp) | wins=${wins} loses=${loses} tied=${tied}`);

  return { config: cfg, withPrefixRanks, noPrefixRanks };
}

// ============================================================================
// REPORT
// ============================================================================

function generateCombinedReport(results: ModelResult[]): string {
  const lines: string[] = [];
  const hr = '='.repeat(80);
  const sr = '-'.repeat(80);

  lines.push(hr);
  lines.push('MULTI-MODEL INSTRUCTION PREFIX BENCHMARK (Open-Source via Ollama)');
  lines.push(`Date: ${new Date().toISOString().split('T')[0]}`);
  lines.push(`Corpus: ${CORPUS.length} Norwegian SEO docs, ${QUERIES.length} queries`);
  lines.push(hr);
  lines.push('');

  // Summary table
  lines.push('SUMMARY TABLE');
  lines.push(sr);
  lines.push(`${'Model'.padEnd(28)} ${'Dims'.padStart(5)} ${'R@1 WITH'.padStart(9)} ${'R@1 NO'.padStart(8)} ${'R@3 WITH'.padStart(9)} ${'R@3 NO'.padStart(8)} ${'MRR Δ'.padStart(8)} ${'W/L/T'.padStart(12)}`);
  lines.push(sr);

  for (const r of results) {
    const rW1 = recallAtK(r.withPrefixRanks, 1);
    const rN1 = recallAtK(r.noPrefixRanks, 1);
    const rW3 = recallAtK(r.withPrefixRanks, 3);
    const rN3 = recallAtK(r.noPrefixRanks, 3);
    const mW = mrr(r.withPrefixRanks);
    const mN = mrr(r.noPrefixRanks);
    const mrrDelta = mN > 0 ? ((mW - mN) / mN * 100).toFixed(1) : '0';
    const wins = r.withPrefixRanks.filter((rr, i) => rr.rank < r.noPrefixRanks[i].rank).length;
    const loses = r.withPrefixRanks.filter((rr, i) => rr.rank > r.noPrefixRanks[i].rank).length;
    const tied = r.withPrefixRanks.filter((rr, i) => rr.rank === r.noPrefixRanks[i].rank).length;

    lines.push(
      `${r.config.name.padEnd(28)} ${String(r.config.dims).padStart(5)} ` +
      `${(rW1 * 100).toFixed(1)}%`.padStart(9) + `${(rN1 * 100).toFixed(1)}%`.padStart(8) +
      `${(rW3 * 100).toFixed(1)}%`.padStart(9) + `${(rN3 * 100).toFixed(1)}%`.padStart(8) +
      `${mW - mN >= 0 ? '+' : ''}${mrrDelta}%`.padStart(8) +
      `${wins}/${loses}/${tied}`.padStart(12)
    );
  }
  lines.push(sr);
  lines.push('');

  // Per-model detail
  for (const r of results) {
    lines.push(`${r.config.name} (${r.config.origin})`);
    lines.push(sr);
    lines.push(`  Query prefix: "${r.config.queryPrefix}"`);
    lines.push(`  Doc prefix: "${r.config.docPrefix || '(none)'}"`);

    lines.push('  Recall@3 by difficulty:');
    for (const d of ['easy', 'medium', 'hard']) {
      const wp = recallByDifficulty(r.withPrefixRanks, 3)[d];
      const np = recallByDifficulty(r.noPrefixRanks, 3)[d];
      if (wp && np) {
        lines.push(`    ${d.padEnd(8)} WITH: ${(wp.recall * 100).toFixed(0)}% (${Math.round(wp.recall * wp.n)}/${wp.n})  WITHOUT: ${(np.recall * 100).toFixed(0)}% (${Math.round(np.recall * np.n)}/${np.n})`);
      }
    }

    const mrW = r.withPrefixRanks.reduce((s, rr) => s + rr.rank, 0) / r.withPrefixRanks.length;
    const mrN = r.noPrefixRanks.reduce((s, rr) => s + rr.rank, 0) / r.noPrefixRanks.length;
    lines.push(`  Mean rank: WITH=${mrW.toFixed(2)} WITHOUT=${mrN.toFixed(2)}`);
    lines.push('');
  }

  lines.push(hr);
  return lines.join('\n');
}

// ============================================================================
// TEST SUITE
// ============================================================================

describe('Multi-Model Open-Source Instruction Prefix Benchmark', () => {
  const allResults: ModelResult[] = [];

  for (const cfg of MODELS) {
    it(`should benchmark ${cfg.name}`, async () => {
      const result = await benchmarkModel(cfg);
      allResults.push(result);

      expect(result.withPrefixRanks.length).toBe(QUERIES.length);
      expect(result.noPrefixRanks.length).toBe(QUERIES.length);
    }, 600_000); // 10 min per model max
  }

  it('should generate combined report', () => {
    expect(allResults.length).toBeGreaterThanOrEqual(2);

    const report = generateCombinedReport(allResults);
    writeFileSync('tests/benchmarks/instruction-prefix-ollama-multi-results.txt', report);

    // Verify all models produced valid results
    for (const r of allResults) {
      const recall = recallAtK(r.withPrefixRanks, 10);
      expect(recall).toBeGreaterThan(0.3); // Sanity: at least 30% recall@10
    }
  });
});
