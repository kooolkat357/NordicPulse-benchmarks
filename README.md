# NordicPulse Embedding Benchmarks

Reproducible benchmarks measuring how instruction prefixes affect retrieval quality across 10 embedding models.

## What we tested

The standard advice in the embedding community is to prepend `search_query: ` to queries and `search_document: ` to documents. This supposedly improves retrieval by 33%+ (per [Hornet.dev](https://hornet.dev) research on 100M documents).

We tested this claim across **10 models**, **120 queries**, and a **120-document Norwegian SEO corpus** with ground-truth labels.

## Key findings

| Finding | Detail |
|---|---|
| **Prefix helps some models** | Jina +5.3% R@3, Voyage +3.5% R@3 |
| **Prefix hurts others** | Snowflake -16.7% R@3, Nomic -4.2% R@3 |
| **Most models unaffected** | OpenAI, Gemini, Cohere, BGE-M3: neutral |
| **Model choice matters 5x more** | Best vs worst model = 29pp gap; max prefix effect = 5.3pp |

The dividing line runs along training methodology, not licensing. Models trained with explicit instruction-awareness (E5, BGE, Jina, Nomic) respond to prefixes. Models with built-in asymmetric retrieval (OpenAI, Gemini, Cohere, Voyage) handle it internally.

## Models tested

1. **OpenAI** text-embedding-3-small
2. **Gemini** gemini-embedding-2
3. **Cohere** embed-v4.0
4. **Jina** jina-embeddings-v3
5. **Voyage** voyage-3-large
6. **Mistral** mistral-embed
7. **BGE-M3** (via Ollama)
8. **Nomic** nomic-embed-text (via Ollama)
9. **Snowflake** snowflake-arctic-embed2 (via Ollama)
10. **Qwen3** (embedding mode, via Ollama)

## Corpus design

- 120 documents across 12 Norwegian SEO topic clusters
- Each cluster: 1 "gold" document (ideal answer) + 9 distractors (same topic, different angle)
- 120 ground-truth queries with difficulty labels (easy/medium/hard)
- Mirrors real-world retrieval where corpus noise is the challenge

Topic clusters cover: Technical SEO, B2B content marketing, Local SEO, Link building, E-commerce SEO, Schema markup, AEO/AI search, Keyword analysis, CRO, International SEO, Content strategy, SEO analytics.

## Metrics

- **Recall@1, @3**: Did the correct document appear in top 1/3 results?
- **MRR**: Mean Reciprocal Rank
- **Win/Loss/Tie**: Per-query comparison of prefix vs no-prefix

We report both R@1 and R@3 for transparency. Reporting only R@3 (as is common) hides degradation that shows up in R@1.

## Repository structure

```
instruction-prefix/
  instruction-prefix-corpus.ts       # 120 docs + 120 queries with ground truth
  instruction-prefix-recall.test.ts  # OpenAI benchmark
  instruction-prefix-gemini.test.ts  # Gemini benchmark
  instruction-prefix-cohere.test.ts  # Cohere benchmark
  instruction-prefix-jina.test.ts    # Jina benchmark
  instruction-prefix-voyage.test.ts  # Voyage benchmark
  instruction-prefix-mistral.test.ts # Mistral benchmark
  instruction-prefix-nomic.test.ts   # Nomic benchmark
  instruction-prefix-external.test.ts # Multi-model via API
  instruction-prefix-ollama-multi.test.ts # BGE-M3, Snowflake, Nomic via Ollama
  instruction-prefix-qwen3.test.ts   # Qwen3 benchmark
  results/                           # Raw output from each model run
```

## Running the benchmarks

Prerequisites: Node.js 18+, [Vitest](https://vitest.dev/)

```bash
npm install vitest dotenv
```

Each test file needs the corresponding API key in `.env.local`:

| Model | Environment variable |
|---|---|
| OpenAI | `OPENAI_API_KEY` |
| Gemini | `GEMINI_API_KEY` or `VITE_GEMINI_API_KEY` |
| Cohere | `COHERE_API_KEY` |
| Jina | `JINA_API_KEY` |
| Voyage | `VOYAGE_API_KEY` |
| Mistral | `MISTRAL_API_KEY` |
| Ollama models | Local [Ollama](https://ollama.ai) running on port 11434 |

Run a single model:

```bash
npx vitest run instruction-prefix/instruction-prefix-gemini.test.ts
```

Run all:

```bash
npx vitest run instruction-prefix/
```

Results are written to `instruction-prefix/results/`.

## Cost

Each run costs approximately:
- OpenAI: ~$0.15
- Gemini: free tier sufficient
- Cohere: ~$0.10
- Jina/Voyage/Mistral: varies by plan
- Ollama: free (local)

## Blog post

Full analysis with methodology discussion:
- English: [Does Instruction Prefixing Actually Improve Embedding Retrieval?](https://nordicpulse.ai) (coming soon)
- Norwegian: [Hvorfor AI-søkemotorer siterer dårlig innhold](https://nordicpulse.ai) (coming soon)

## License

MIT

## By

[NordicPulse.ai](https://nordicpulse.ai) — AI-powered SEO and AEO platform for the Nordic market.
