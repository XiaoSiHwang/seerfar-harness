---
kind: upgrade-guide
description: "在未包含 Web app bundle 的组合中声明连接器插件行。"
---

# 连接器启用 Web app 声明的插件行

[English](guide.md) | 中文

## 变更

连接器 bundle 启用 `@deepseek-ai/dsh-web-app` 声明的 `client-ui-connectors` 行。选择了连接器 bundle 且未包含 Web app 的自定义组合，需要自己声明这一行。使用 Web app 的 profile 保留已保存的配置和 bundle 选择。

## 迁移

1. 在未包含 Web app 的自定义组合中，从 `dsh.profile.bundles` 移除 `@deepseek-ai/dsh-client-ui-connectors`，并在 profile 的 `cordis.patch.yml` 中插入插件。

   ```yaml
   - insert:
       - id: client-ui-connectors
         name: '@deepseek-ai/dsh-client-ui-connectors'
   ```

2. 重启 profile，打开**插件 → 连接器**。
