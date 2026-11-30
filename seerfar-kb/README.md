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
├── articles/
│   ├── <top category>/<slug>.md
│   ├── ozon-local/<slug>.md
│   └── ozon-crossborder/<slug>.md
├── glossary/ru-zh.json
├── manifest.jsonl
├── manifest.ozon-local.jsonl
├── manifest.ozon-crossborder.jsonl
├── skills/<domain skill>/SKILL.md
├── skills/<domain skill>/INDEX.md
├── tools/wb-sync.mjs
├── tools/ozon-sync.mjs
└── evals/questions.md
```

- `manifest*.jsonl` — per-article metadata: url, subcategory, official update date, content hash. Generated, one file per platform so the two Ozon tracks never share a record.
- `articles/...` — the body mirrors. Generated; never hand-edited.
- `glossary/ru-zh.json` — Russian to Chinese term map, used for index titles and keyword recall only.
- `skills/<domain skill>/SKILL.md` — hand-written: when to use the skill, how to look up, citation rules.
- `skills/<domain skill>/INDEX.md` — generated index of that domain's articles: title, subcategory, update date.
- `tools/wb-sync.mjs`, `tools/ozon-sync.mjs` — the synchronizers: fetch, render Markdown, write the manifest, rebuild the indexes.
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

## Ozon: domestic and cross-border never mix

Ozon runs two seller systems with different rules, addresses and fulfilment options, so they are mirrored as two
corpora that share no record: `ozon-local` follows `https://cishelp.ozon.com` (Russian knowledge base for sellers from
CIS countries) and `ozon-crossborder` follows `https://global-help.ozon.com/zh/?region=CHN` (Seller Global,
cross-border sellers, official Chinese). Each keeps its own article directory, its own manifest and its own
`ozon-local` / `ozon-crossborder` skill; a CIS fulfilment rule must never be quoted as cross-border policy.

Both sites are single-page apps behind an antibot gate that answers datacenter networks and headless browsers with an
incident page, so the synchronizer drives a real Chrome profile: it loads the site once so the challenge passes, then
requests `document-manager-api` directly and converts the ProseMirror JSON to Markdown. `--profile` points at a copy
of your browser profile; `--cookie` loads an exported cookie header instead.

```sh
node seerfar-kb/tools/ozon-sync.mjs --store=all --profile=~/chrome-copy
node seerfar-kb/tools/ozon-sync.mjs --store=ozon-local --limit=5 --dry-run --profile=~/chrome-copy
node seerfar-kb/tools/ozon-sync.mjs --store=ozon-crossborder --only=/products/upload --profile=~/chrome-copy
```

`official_updated_at` comes from the API `updated` field, not from the page footer. Russian originals stay the source
of truth: `glossary/ru-zh.json` maps terms for index titles and keyword recall only, and the skills require answers to
carry the Russian term next to the Chinese one.

## Acceptance

`evals/questions.md` holds ten high-frequency operator questions with their expected skill, must-hit articles, and
acceptance points. After changing the corpus structure or skill routing, run it question by question under the
`seerfar` profile and record the results at the end of the table.

## Copyright

`articles/` mirrors official platform documentation for internal retrieval only; never publish it to npm, a public
site, or a repository shared outside the company.
