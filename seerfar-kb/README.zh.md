# seerfar-kb — 平台官方文档语料

[English](README.md) | 中文

Seerfar 运营助手使用的电商平台官方帮助文档镜像（当前为 Wildberries 中文帮助中心）。
语料的唯一作用是**替代模型记忆**：平台规则、时限、费用、审核标准一律以这里或官方原文为准。

## 为什么是 Markdown 语料，不是向量库

- 帮助中心共 150+ 篇、单篇 1–6 KB，全部可一次 `grep` 完成检索，无需 embedding 服务与索引失效处理。
- 检索质量由**域技能的策展索引**（`skills/*/INDEX.md`）与全文 grep 共同保证，模型看得到标题、子类和官方更新日期，比相似度 top-k 更可解释。
- 文档更新是内容替换而非新增：重新抓取后用 `content_hash` 判断差异，人工审阅 diff，索引自动重建。向量库在这种更新模式下只会增加维护负担。
- 规模超过约 1000 篇、或出现可复现的召回失败，再引入 SQLite FTS5（仓库已有先例 `packages/session-query`），仍不需要向量。

## 目录结构

```
seerfar-kb/
├── manifest.jsonl
├── articles/<top category>/<slug>.md
├── skills/<domain skill>/SKILL.md
├── skills/<domain skill>/INDEX.md
├── tools/wb-sync.mjs
└── evals/questions.md
```

- `manifest.jsonl`——每篇文章的元数据：url、子类、官方更新日、内容哈希；生成文件。
- `articles/<一级分类>/<slug>.md`——正文镜像；生成文件，勿手改。
- `skills/<域技能>/SKILL.md`——手写：何时用、怎么查、引用规则。
- `skills/<域技能>/INDEX.md`——生成：该域文章索引，含标题、子类与官方更新日。
- `tools/wb-sync.mjs`——同步器：抓取、转 Markdown、写 manifest、重建索引。
- `evals/questions.md`——高频运营问题回归集。

正文开头是 frontmatter，`volatile: true` 表示文章包含会变动的数值（费率、佣金、罚则、结算周期）。

## 接入 Harness

`packages/bundle/seerfar-app/cordis.patch.yml` 注册了一个独立的技能提供者
（`id: skill-seerfar-kb`、`providerName: seerfar-kb`、`includeDefaultRoots: false`），只扫描
本目录的 `skills/`。它不走基础 `skill-filesystem` 行：`dsh-web-app` 禁用了那条宿主行，本地发现由
各 Agent 预设自己的 `skill-filesystem` 负责，而宿主平面的提供者注册进所有 Agent 都读取的注册表层。

`customSkillDirs` 相对进程工作目录（从仓库根启动即是本目录）。部署时工作目录不同，用
`SEERFAR_KB_SKILLS` 指向挂载副本的 `skills/`。技能里的文章链接是仓库根相对路径，目录被挂到别处时
需相应替换前缀。

每个域技能只向模型只要一条 `description`（169–210 字符），正文按需读取；因此 156 篇文章不会
常驻上下文，只有命中的那几篇会被读入。

## 每周更新流程

```sh
node seerfar-kb/tools/wb-sync.mjs --dry-run
node seerfar-kb/tools/wb-sync.mjs
git diff --stat seerfar-kb/
```

预演打印有多少篇变更；后两条命令落盘并给出审阅用的 diff。

1. `--dry-run` 打印新增 / 变更 / 下线的文章 slug，先判断是否只涉及营销文案。
2. 正式同步会重写变更的文章、删除官方已下线的文章、重建 `INDEX.md` 与 `manifest.jsonl`。
3. 审阅 `git diff`：费率、佣金、时效、罚则、结算相关的改动必须人工确认措辞。
4. 有实质规则变化时，同步更新对应 `SKILL.md` 里的路由与注意事项。
5. 提交信息示例：`docs(seerfar-kb): 同步 WB 帮助中心 2026-12-07（变更 6 篇）`。

单篇重建：`node seerfar-kb/tools/wb-sync.mjs --only=<slug>`。

改动了域技能映射（`SKILL_BY_CATEGORY` / `SKILL_BY_SUBCATEGORY` / `SKILL_BY_SLUG`）后跑
`node seerfar-kb/tools/wb-sync.mjs --reindex`：不联网，按 `manifest.jsonl` 重写 156 篇的 frontmatter、
重建 `INDEX.md`，并校验各 `SKILL.md` 路由表里的文章链接是否仍然存在。

每次同步结束都会打印 `SKILL.md 链接失效` 清单；出现条目说明官方删改过文章，按提示修路由表。

`--reindex` 会同时按常量重新计算每篇的 `skill` 与 `volatile`，改映射后不需要重新抓取。

## 引用规则（技能与模型共同遵守）

- 每条来自语料的结论都带 `source_url` 与 `official_updated_at`。
- `volatile: true` 的文章只能表述为“截至 <official_updated_at> 官方文档为 X”，不得当作现值。
- 中文镜像可能滞后于俄文原文；问题涉及近 30 天新政策时，用 `web_fetch` 打开 `source_url` 复核。
- 语料未覆盖的问题，明确说明“帮助中心当前版本未覆盖”，不用通用跨境经验代替平台规则。

## 新增平台（例如 Ozon）

在 `tools/` 下新增 `ozon-sync.mjs`，输出同样的 `manifest.jsonl` 与 `articles/<category>/<slug>.md` 结构，
并在 `SKILL_MAP` 中登记 `ozon-*` 域技能；技能侧只依赖 frontmatter 字段，不需要改现有技能。

## 验收

`evals/questions.md` 是 10 个高频运营问题及其期望技能、必命中文章、验收点。改动语料结构或技能路由后，
在 `seerfar` profile 下逐条跑一遍，把结果记到表尾。

## 版权

`articles/` 是平台官方文档的镜像，仅用于内部检索，不要发布到 npm、公开站点或对外分享的仓库。
