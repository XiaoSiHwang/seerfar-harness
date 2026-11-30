# seerfar-kb — marketplace documentation corpus

The mirror of official marketplace help documentation used by the Seerfar operator assistant (currently the
Wildberries Chinese help center). The corpus has one job: **replacing model memory**. Platform rules, deadlines,
fees, and review standards come from here or from the official original, never from a guess.

English | [中文](README.zh.md)

## Why a Markdown corpus instead of a vector store

- The help center holds 150+ articles of 1–6 KB each; a single `grep` searches all of them, with no embedding
  service and no index invalidation to handle.
- Retrieval quality comes from the **curated index in each domain skill** (`skills/*/INDEX.md`) plus full-text
  grep: the model sees titles, subcategories, and official update dates, which is more explainable than similarity
  top-k.
- A document update replaces content instead of adding it: the sync hashes the body, a person reviews the diff,
  and the indexes rebuild. A vector store only adds maintenance under that update pattern.
- Past roughly 1000 articles, or after a reproducible retrieval failure, add SQLite FTS5 (the repository already
  does this in `packages/session-query`); embeddings still stay unnecessary.

## Layout

```
seerfar-kb/
├── manifest.jsonl
├── articles/<top category>/<slug>.md
├── skills/<domain skill>/SKILL.md
├── skills/<domain skill>/INDEX.md
├── tools/wb-sync.mjs
└── evals/questions.md
```

- `manifest.jsonl` — per-article metadata: url, subcategory, official update date, content hash. Generated.
- `articles/<top category>/<slug>.md` — the body mirror. Generated; never hand-edited.
- `skills/<domain skill>/SKILL.md` — hand-written: when to use the skill, how to look up, citation rules.
- `skills/<domain skill>/INDEX.md` — generated index of that domain's articles: title, subcategory, update date.
- `tools/wb-sync.mjs` — the synchronizer: fetch, render Markdown, write the manifest, rebuild the indexes.
- `evals/questions.md` — the regression set of high-frequency operator questions.

Every article opens with frontmatter; `volatile: true` marks an article carrying values that change (rates,
commissions, penalties, settlement periods).

## Harness wiring

`packages/bundle/seerfar-app/cordis.patch.yml` registers a skill provider of its own (`id: skill-seerfar-kb`,
`providerName: seerfar-kb`, `includeDefaultRoots: false`) that scans only this directory's `skills/`. It does not
ride the base `skill-filesystem` row: `dsh-web-app` disables that host row because each Agent preset owns local
discovery, while a host-plane provider registers into the registry layer every Agent reads.

`customSkillDirs` resolves against the process working directory, which is this directory when the app starts from
the repository root. A deployment that runs elsewhere points `SEERFAR_KB_SKILLS` at the mounted `skills/`. Article
links inside a skill are repository-root-relative, so a relocated corpus needs its prefix rewritten.

Each domain skill shows the model one `description` (169–210 characters) and its body loads on demand, so the 156
articles never sit in context; only the few that match a question are read.

## Weekly update flow

```sh
node seerfar-kb/tools/wb-sync.mjs --dry-run
node seerfar-kb/tools/wb-sync.mjs
git diff --stat seerfar-kb/
```

Dry run prints how many articles changed; the next two commands write the corpus and show the review diff.

1. `--dry-run` prints added, changed, and removed article slugs; decide first whether they only touch marketing copy.
2. A real sync rewrites changed articles, deletes articles the platform retired, and rebuilds `INDEX.md` and
   `manifest.jsonl`.
3. Review `git diff`: changes to rates, commissions, deadlines, penalties, and settlement need a person to confirm
   the wording.
4. When a rule changed substantively, update the routing and caveats in the matching `SKILL.md`.
5. Commit message example: `docs(seerfar-kb): 同步 WB 帮助中心 2026-12-07（变更 6 篇）`.

Rebuild one article: `node seerfar-kb/tools/wb-sync.mjs --only=<slug>`.

After changing the domain-skill mapping (`SKILL_BY_CATEGORY` / `SKILL_BY_SUBCATEGORY` / `SKILL_BY_SLUG`), run
`node seerfar-kb/tools/wb-sync.mjs --reindex`: it stays offline, rewrites the frontmatter of all 156 articles from
`manifest.jsonl`, rebuilds `INDEX.md`, and checks that every article link in a `SKILL.md` routing table still
exists.

Every run ends by printing a `SKILL.md 链接失效` list; an entry means the platform deleted or renamed an article,
and the routing table needs the matching edit.

`--reindex` also recomputes each article's `skill` and `volatile` from the constants, so a mapping change needs no
re-fetch.

## Citation rules (skills and model together)

- Every corpus-backed conclusion carries `source_url` and `official_updated_at`.
- A `volatile: true` article may only be reported as "as of <official_updated_at> the official document says X",
  never as the current value.
- The Chinese mirror can lag the Russian original; for questions about policy from the last 30 days, open
  `source_url` with `web_fetch` and re-check.
- When the corpus does not cover a question, say "the current help center does not cover this" instead of
  substituting general cross-border e-commerce experience for platform rules.

## Adding a platform (Ozon, for example)

Add `ozon-sync.mjs` under `tools/` that emits the same `manifest.jsonl` and `articles/<category>/<slug>.md`
structure, and register the `ozon-*` domain skills in `SKILL_MAP`; skills depend only on frontmatter fields, so the
existing skills need no change.

## Acceptance

`evals/questions.md` holds ten high-frequency operator questions with their expected skill, must-hit articles, and
acceptance points. After changing the corpus structure or skill routing, run it question by question under the
`seerfar` profile and record the results at the end of the table.

## Copyright

`articles/` mirrors official platform documentation for internal retrieval only; never publish it to npm, a public
site, or a repository shared outside the company.
