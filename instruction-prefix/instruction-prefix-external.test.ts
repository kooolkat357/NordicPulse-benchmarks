/**
 * Instruction Prefix Benchmark: External Academic Datasets
 *
 * Tests "search_query: " prefix effect on two established retrieval benchmarks:
 *
 * 1. NorQuAD Retrieval (Norwegian, 1048 docs, 1024 queries)
 *    - Source: Ivanova et al., 2023 (NoDaLiDa)
 *    - Norwegian Wikipedia question-answering pairs
 *    - HuggingFace: mteb/norquad_retrieval
 *
 * 2. SciFact (English, 5183 docs, 300 queries)
 *    - Source: Wadden et al., 2020 (EMNLP)
 *    - Scientific claim verification against paper abstracts
 *    - HuggingFace: mteb/scifact
 *
 * Both datasets have human-annotated relevance judgments, making results
 * independently verifiable and citable in publications.
 *
 * Cost: ~$1.50-2.00 per run (all embeddings combined)
 * Time: ~3-5 minutes
 *
 * Run:
 *   npx vitest run tests/benchmarks/instruction-prefix-external.test.ts
 *
 * Prerequisites:
 *   - VITE_OPENAI_API_KEY or OPENAI_API_KEY in .env.local
 *   - Internet access (downloads datasets from HuggingFace on first run)
 */

import { describe, it, expect, beforeAll } from 'vitest';
import { config } from 'dotenv';
import { writeFileSync, readFileSync, existsSync, mkdirSync } from 'fs';
import { join } from 'path';

config({ path: '.env.local' });
config({ path: '.env' });

// ============================================================================
// CONFIG
// ============================================================================

const OPENAI_API_KEY = process.env.VITE_OPENAI_API_KEY || process.env.OPENAI_API_KEY;
const MODEL = 'text-embedding-3-small';
const DIMS = 1536;
const CACHE_DIR = join(__dirname, '.cache');

// Limit queries to keep costs reasonable while maintaining statistical power
const MAX_QUERIES_NORQUAD = 200; // Of 1024 available
const MAX_QUERIES_SCIFACT = 200; // Of 300 available

// ============================================================================
// EMBEDDING HELPERS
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

async function getEmbeddingBatch(texts: string[]): Promise<number[][]> {
  if (!OPENAI_API_KEY) throw new Error('Missing OpenAI API key');

  for (let attempt = 0; attempt < 5; attempt++) {
    const res = await fetch('https://api.openai.com/v1/embeddings', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${OPENAI_API_KEY}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ input: texts, model: MODEL, dimensions: DIMS }),
    });

    if (res.ok) {
      const data = await res.json() as { data: { embedding: number[]; index: number }[] };
      return data.data.sort((a, b) => a.index - b.index).map(d => d.embedding);
    }

    if (res.status === 429) {
      // Parse retry-after from error or use exponential backoff
      const wait = Math.min(2000 * Math.pow(2, attempt), 30000);
      console.log(`  OpenAI rate limited, waiting ${(wait / 1000).toFixed(1)}s (attempt ${attempt + 1}/5)...`);
      await new Promise(r => setTimeout(r, wait));
      continue;
    }

    const err = await res.text();
    throw new Error(`OpenAI embedding failed (${res.status}): ${err}`);
  }

  throw new Error('OpenAI rate limit: max retries exceeded');
}

async function batchEmbed(texts: string[], batchSize = 50): Promise<number[][]> {
  const results: number[][] = [];
  for (let i = 0; i < texts.length; i += batchSize) {
    const batch = texts.slice(i, i + batchSize);
    const embeddings = await getEmbeddingBatch(batch);
    results.push(...embeddings);
    if (i + batchSize < texts.length) {
      // Delay between batches to stay under TPM limit
      // 50 texts × ~500 tokens avg = ~25K tokens/batch, need ~2s gap for 1M TPM
      await new Promise(r => setTimeout(r, 1500));
    }
  }
  return results;
}

// ============================================================================
// DATASET LOADING (HuggingFace API, cached locally)
// ============================================================================

interface RetrievalDataset {
  name: string;
  language: string;
  documents: Map<string, string>;  // doc_id → text
  queries: Map<string, string>;    // query_id → text
  qrels: Map<string, Map<string, number>>;  // query_id → { doc_id → relevance }
}

async function fetchHuggingFaceDataset(
  repoId: string,
  config_name: string,
  split: string,
  maxRows = 10000,
): Promise<any[]> {
  const cacheFile = join(CACHE_DIR, `${repoId.replace('/', '_')}_${config_name}_${split}.json`);

  if (existsSync(cacheFile)) {
    return JSON.parse(readFileSync(cacheFile, 'utf-8'));
  }

  if (!existsSync(CACHE_DIR)) mkdirSync(CACHE_DIR, { recursive: true });

  // HuggingFace API paginates at 100 rows max per request
  const allRows: any[] = [];
  const pageSize = 100;
  let offset = 0;

  while (offset < maxRows) {
    const url = `https://datasets-server.huggingface.co/rows?dataset=${encodeURIComponent(repoId)}&config=${config_name}&split=${split}&offset=${offset}&length=${pageSize}`;

    let res: Response | null = null;
    for (let attempt = 0; attempt < 3; attempt++) {
      res = await fetch(url);
      if (res.ok) break;
      if (res.status === 429) {
        // Rate limited — back off
        const wait = 2000 * (attempt + 1);
        console.log(`  Rate limited, waiting ${wait}ms (attempt ${attempt + 1}/3)...`);
        await new Promise(r => setTimeout(r, wait));
        continue;
      }
      break;
    }

    if (!res || !res.ok) {
      const body = res ? await res.text() : 'no response';
      throw new Error(`HuggingFace API failed for ${repoId}/${config_name}/${split} offset=${offset}: ${res?.status} ${body.slice(0, 200)}`);
    }

    const data = await res.json() as { rows: { row: any }[]; num_rows_total: number };
    const rows = data.rows.map(r => r.row);
    allRows.push(...rows);

    // Stop if we've fetched all rows or less than a full page
    if (rows.length < pageSize || allRows.length >= data.num_rows_total) break;
    offset += pageSize;

    // Delay between pages to avoid HuggingFace rate limiting (429)
    await new Promise(r => setTimeout(r, 500));
  }

  writeFileSync(cacheFile, JSON.stringify(allRows));
  return allRows;
}

async function loadNorQuAD(): Promise<RetrievalDataset> {
  // mteb/NorQuadRetrieval has configs: corpus, queries, qrels
  // Each config has splits: train, val, test
  const [corpusRows, queryRows, qrelRows] = await Promise.all([
    fetchHuggingFaceDataset('mteb/NorQuadRetrieval', 'corpus', 'test'),
    fetchHuggingFaceDataset('mteb/NorQuadRetrieval', 'queries', 'test'),
    fetchHuggingFaceDataset('mteb/NorQuadRetrieval', 'qrels', 'test'),
  ]);

  const documents = new Map<string, string>();
  for (const row of corpusRows) {
    const id = row._id ?? row.id;
    const text = [row.title, row.text].filter(Boolean).join('. ');
    if (id && text) documents.set(String(id), text);
  }

  const queries = new Map<string, string>();
  for (const row of queryRows) {
    const id = row._id ?? row.id;
    const text = row.text || '';
    if (id && text) queries.set(String(id), text);
  }

  const qrels = new Map<string, Map<string, number>>();
  for (const row of qrelRows) {
    const qid = String(row['query-id'] ?? '');
    const did = String(row['corpus-id'] ?? '');
    const rel = Number(row.score ?? 1);
    if (!qid || !did) continue;
    if (!qrels.has(qid)) qrels.set(qid, new Map());
    qrels.get(qid)!.set(did, rel);
  }

  return { name: 'NorQuAD', language: 'nb', documents, queries, qrels };
}

async function loadSciFact(): Promise<RetrievalDataset> {
  // mteb/scifact has configs: corpus (split=corpus), queries (split=queries), default (split=test for qrels)
  // Load sequentially to avoid rate limiting (corpus alone needs 52 paginated requests)
  const corpusRows = await fetchHuggingFaceDataset('mteb/scifact', 'corpus', 'corpus');
  const queryRows = await fetchHuggingFaceDataset('mteb/scifact', 'queries', 'queries');
  const qrelRows = await fetchHuggingFaceDataset('mteb/scifact', 'default', 'test');

  const documents = new Map<string, string>();
  for (const row of corpusRows) {
    const id = row._id ?? row.id;
    const text = [row.title, row.text].filter(Boolean).join('. ');
    if (id && text) documents.set(String(id), text);
  }

  const queries = new Map<string, string>();
  for (const row of queryRows) {
    const id = row._id ?? row.id;
    const text = row.text || '';
    if (id && text) queries.set(String(id), text);
  }

  const qrels = new Map<string, Map<string, number>>();
  for (const row of qrelRows) {
    const qid = String(row['query-id'] ?? '');
    const did = String(row['corpus-id'] ?? '');
    const rel = Number(row.score ?? 1);
    if (!qid || !did) continue;
    if (!qrels.has(qid)) qrels.set(qid, new Map());
    qrels.get(qid)!.set(did, rel);
  }

  return { name: 'SciFact', language: 'en', documents, queries, qrels };
}

// ============================================================================
// METRICS
// ============================================================================

interface QueryResult {
  queryId: string;
  rankOfBestRelevant: number; // 1-indexed, Infinity if not found
}

function evaluateRetrieval(
  queryIds: string[],
  queryEmbeddings: number[][],
  docIds: string[],
  docEmbeddings: number[][],
  qrels: Map<string, Map<string, number>>,
): QueryResult[] {
  return queryIds.map((qid, qi) => {
    const qEmb = queryEmbeddings[qi];
    const relevantDocs = qrels.get(qid);
    if (!relevantDocs || relevantDocs.size === 0) {
      return { queryId: qid, rankOfBestRelevant: Infinity };
    }

    // Rank all docs by similarity
    const ranked = docIds
      .map((did, di) => ({ id: did, sim: cosineSimilarity(qEmb, docEmbeddings[di]) }))
      .sort((a, b) => b.sim - a.sim);

    // Find rank of highest-ranked relevant document
    let bestRank = Infinity;
    for (let r = 0; r < ranked.length; r++) {
      if (relevantDocs.has(ranked[r].id) && (relevantDocs.get(ranked[r].id) ?? 0) > 0) {
        bestRank = r + 1;
        break;
      }
    }

    return { queryId: qid, rankOfBestRelevant: bestRank };
  });
}

function recallAtK(results: QueryResult[], k: number): number {
  const valid = results.filter(r => r.rankOfBestRelevant !== Infinity);
  if (valid.length === 0) return 0;
  return valid.filter(r => r.rankOfBestRelevant <= k).length / valid.length;
}

function mrr(results: QueryResult[]): number {
  const valid = results.filter(r => r.rankOfBestRelevant !== Infinity);
  if (valid.length === 0) return 0;
  return valid.reduce((sum, r) => sum + 1 / r.rankOfBestRelevant, 0) / valid.length;
}

function meanRank(results: QueryResult[]): number {
  const valid = results.filter(r => r.rankOfBestRelevant !== Infinity);
  if (valid.length === 0) return Infinity;
  return valid.reduce((sum, r) => sum + r.rankOfBestRelevant, 0) / valid.length;
}

// ============================================================================
// REPORT
// ============================================================================

function generateDatasetReport(
  dataset: RetrievalDataset,
  withPrefixResults: QueryResult[],
  noPrefixResults: QueryResult[],
  numDocs: number,
  numQueries: number,
): string {
  const lines: string[] = [];
  const hr = '-'.repeat(72);

  lines.push(`\n## ${dataset.name} (${dataset.language.toUpperCase()}) — ${numDocs} docs, ${numQueries} queries`);
  lines.push(hr);
  lines.push(`${'Metric'.padEnd(24)} ${'WITH prefix'.padStart(14)} ${'WITHOUT prefix'.padStart(16)} ${'Delta'.padStart(10)}`);
  lines.push(hr);

  for (const k of [1, 3, 5, 10]) {
    const wp = recallAtK(withPrefixResults, k);
    const np = recallAtK(noPrefixResults, k);
    const delta = wp - np;
    const pct = np > 0 ? ((delta / np) * 100).toFixed(1) : (wp > 0 ? '+inf' : '0');
    lines.push(
      `Recall@${k}`.padEnd(24) +
      `${(wp * 100).toFixed(1)}%`.padStart(14) +
      `${(np * 100).toFixed(1)}%`.padStart(16) +
      `${delta >= 0 ? '+' : ''}${pct}%`.padStart(10)
    );
  }

  const mrrW = mrr(withPrefixResults);
  const mrrN = mrr(noPrefixResults);
  const mrrD = mrrW - mrrN;
  const mrrPct = mrrN > 0 ? ((mrrD / mrrN) * 100).toFixed(1) : '0';
  lines.push(
    'MRR'.padEnd(24) +
    `${mrrW.toFixed(4)}`.padStart(14) +
    `${mrrN.toFixed(4)}`.padStart(16) +
    `${mrrD >= 0 ? '+' : ''}${mrrPct}%`.padStart(10)
  );

  const mrW = meanRank(withPrefixResults);
  const mrN = meanRank(noPrefixResults);
  lines.push(
    'Mean Rank'.padEnd(24) +
    `${mrW.toFixed(2)}`.padStart(14) +
    `${mrN.toFixed(2)}`.padStart(16) +
    `${mrW <= mrN ? '✓ better' : '✗ worse'}`.padStart(10)
  );

  // Win/loss/tie
  let wins = 0, losses = 0, ties = 0;
  for (let i = 0; i < withPrefixResults.length; i++) {
    const w = withPrefixResults[i].rankOfBestRelevant;
    const n = noPrefixResults[i].rankOfBestRelevant;
    if (w < n) wins++;
    else if (w > n) losses++;
    else ties++;
  }
  lines.push(hr);
  lines.push(`  Prefix wins: ${wins}  |  Prefix loses: ${losses}  |  Tied: ${ties}  (of ${numQueries})`);

  return lines.join('\n');
}

// ============================================================================
// BENCHMARK RUNNER
// ============================================================================

async function runBenchmark(
  dataset: RetrievalDataset,
  maxQueries: number,
): Promise<{ withPrefix: QueryResult[]; noPrefix: QueryResult[]; numDocs: number; numQueries: number }> {
  const docIds = Array.from(dataset.documents.keys());
  const docTexts = docIds.map(id => dataset.documents.get(id)!);

  // Filter queries that have qrels pointing to documents in our corpus
  const validQueryIds = Array.from(dataset.queries.keys()).filter(qid => {
    const rels = dataset.qrels.get(qid);
    if (!rels) return false;
    return Array.from(rels.keys()).some(did => dataset.documents.has(did));
  });

  const queryIds = validQueryIds.slice(0, maxQueries);
  const queryTexts = queryIds.map(id => dataset.queries.get(id)!);

  console.log(`  Embedding ${docIds.length} documents...`);
  const docEmbeddings = await batchEmbed(docTexts);

  console.log(`  Embedding ${queryIds.length} queries WITH prefix...`);
  const queryEmbeddingsWithPrefix = await batchEmbed(
    queryTexts.map(t => `search_query: ${t}`)
  );

  console.log(`  Embedding ${queryIds.length} queries WITHOUT prefix...`);
  const queryEmbeddingsNoPrefix = await batchEmbed(queryTexts);

  console.log(`  Computing ranks...`);
  const withPrefix = evaluateRetrieval(queryIds, queryEmbeddingsWithPrefix, docIds, docEmbeddings, dataset.qrels);
  const noPrefix = evaluateRetrieval(queryIds, queryEmbeddingsNoPrefix, docIds, docEmbeddings, dataset.qrels);

  return { withPrefix, noPrefix, numDocs: docIds.length, numQueries: queryIds.length };
}

// ============================================================================
// TEST SUITE
// ============================================================================

describe('External Dataset Instruction Prefix Benchmark', () => {
  let norquadDataset: RetrievalDataset;
  let scifactDataset: RetrievalDataset;

  beforeAll(async () => {
    if (!OPENAI_API_KEY) throw new Error('Missing OPENAI_API_KEY');
  });

  it('should load NorQuAD retrieval dataset', async () => {
    norquadDataset = await loadNorQuAD();
    console.log(`NorQuAD: ${norquadDataset.documents.size} docs, ${norquadDataset.queries.size} queries, ${norquadDataset.qrels.size} qrels`);
    expect(norquadDataset.documents.size).toBeGreaterThan(100);
    expect(norquadDataset.queries.size).toBeGreaterThan(100);
  }, 30_000);

  it('should load SciFact retrieval dataset', async () => {
    scifactDataset = await loadSciFact();
    console.log(`SciFact: ${scifactDataset.documents.size} docs, ${scifactDataset.queries.size} queries, ${scifactDataset.qrels.size} qrels`);
    expect(scifactDataset.documents.size).toBeGreaterThan(100);
    expect(scifactDataset.queries.size).toBeGreaterThan(50);
  }, 120_000);

  it('should benchmark NorQuAD with and without prefix', async () => {
    const result = await runBenchmark(norquadDataset, MAX_QUERIES_NORQUAD);
    (globalThis as any).__norquadResult = result;

    const r1w = recallAtK(result.withPrefix, 1);
    const r1n = recallAtK(result.noPrefix, 1);
    console.log(`NorQuAD Recall@1: WITH=${(r1w * 100).toFixed(1)}% WITHOUT=${(r1n * 100).toFixed(1)}%`);

    expect(result.withPrefix.length).toBeGreaterThan(50);
  }, 300_000);

  it('should benchmark SciFact with and without prefix', async () => {
    const result = await runBenchmark(scifactDataset, MAX_QUERIES_SCIFACT);
    (globalThis as any).__scifactResult = result;

    const r1w = recallAtK(result.withPrefix, 1);
    const r1n = recallAtK(result.noPrefix, 1);
    console.log(`SciFact Recall@1: WITH=${(r1w * 100).toFixed(1)}% WITHOUT=${(r1n * 100).toFixed(1)}%`);

    expect(result.withPrefix.length).toBeGreaterThan(50);
  }, 300_000);

  it('should generate combined publishable report', () => {
    const norquadResult = (globalThis as any).__norquadResult;
    const scifactResult = (globalThis as any).__scifactResult;

    const hr = '='.repeat(72);
    const reportLines: string[] = [
      hr,
      'INSTRUCTION PREFIX BENCHMARK: EXTERNAL ACADEMIC DATASETS',
      `Date: ${new Date().toISOString().split('T')[0]}`,
      `Model: ${MODEL} (${DIMS} dimensions)`,
      `Prefix: "search_query: " (asymmetric instruction prefix)`,
      hr,
      '',
      'METHODOLOGY',
      '-'.repeat(72),
      '  Documents are embedded WITHOUT prefix (as stored in production).',
      '  Queries are embedded WITH or WITHOUT "search_query: " prefix.',
      '  Cosine similarity used for ranking. Metrics: Recall@K and MRR.',
      '  Ground truth from human-annotated relevance judgments.',
      '',
    ];

    if (norquadResult) {
      reportLines.push(generateDatasetReport(
        norquadDataset, norquadResult.withPrefix, norquadResult.noPrefix,
        norquadResult.numDocs, norquadResult.numQueries,
      ));
      reportLines.push('');
    }

    if (scifactResult) {
      reportLines.push(generateDatasetReport(
        scifactDataset, scifactResult.withPrefix, scifactResult.noPrefix,
        scifactResult.numDocs, scifactResult.numQueries,
      ));
      reportLines.push('');
    }

    // Combined summary
    reportLines.push('');
    reportLines.push(hr);
    reportLines.push('CROSS-LANGUAGE SUMMARY');
    reportLines.push('-'.repeat(72));

    if (norquadResult && scifactResult) {
      const datasets = [
        { name: 'NorQuAD (NO)', w: norquadResult.withPrefix, n: norquadResult.noPrefix },
        { name: 'SciFact (EN)', w: scifactResult.withPrefix, n: scifactResult.noPrefix },
      ];

      reportLines.push(`${'Dataset'.padEnd(20)} ${'R@1 Δ'.padStart(10)} ${'R@3 Δ'.padStart(10)} ${'MRR Δ'.padStart(10)}`);
      reportLines.push('-'.repeat(52));

      for (const d of datasets) {
        const r1d = recallAtK(d.w, 1) - recallAtK(d.n, 1);
        const r3d = recallAtK(d.w, 3) - recallAtK(d.n, 3);
        const mrrd = mrr(d.w) - mrr(d.n);
        reportLines.push(
          `${d.name.padEnd(20)} ${(r1d >= 0 ? '+' : '') + (r1d * 100).toFixed(1) + '%'}`.padEnd(30) +
          `${(r3d >= 0 ? '+' : '') + (r3d * 100).toFixed(1) + '%'}`.padStart(10) +
          `${(mrrd >= 0 ? '+' : '') + (mrrd * 100).toFixed(1) + '%'}`.padStart(10)
        );
      }
    }

    reportLines.push('');
    reportLines.push('CITATIONS');
    reportLines.push('-'.repeat(72));
    reportLines.push('  [1] Ivanova et al. (2023). NorQuAD: Norwegian Question Answering Dataset.');
    reportLines.push('      Proc. NoDaLiDa 2023. https://aclanthology.org/2023.nodalida-1.17');
    reportLines.push('  [2] Wadden et al. (2020). Fact or Fiction: Verifying Scientific Claims.');
    reportLines.push('      Proc. EMNLP 2020. https://aclanthology.org/2020.emnlp-main.609');
    reportLines.push('  [3] Thakur et al. (2021). BEIR: A Heterogeneous Benchmark for');
    reportLines.push('      Zero-shot Evaluation of Information Retrieval Models.');
    reportLines.push('      Proc. NeurIPS 2021. https://arxiv.org/abs/2104.08663');
    reportLines.push('  [4] Enevoldsen et al. (2024). The Scandinavian Embedding Benchmarks.');
    reportLines.push('      Proc. NeurIPS 2024 Datasets Track.');
    reportLines.push('');
    reportLines.push(hr);

    const report = reportLines.join('\n');
    writeFileSync('tests/benchmarks/instruction-prefix-external-results.txt', report);

    // Verify prefix does not catastrophically degrade retrieval
    if (norquadResult) {
      expect(recallAtK(norquadResult.withPrefix, 3))
        .toBeGreaterThanOrEqual(recallAtK(norquadResult.noPrefix, 3) * 0.85);
    }
    if (scifactResult) {
      expect(recallAtK(scifactResult.withPrefix, 3))
        .toBeGreaterThanOrEqual(recallAtK(scifactResult.noPrefix, 3) * 0.85);
    }
  });
});
