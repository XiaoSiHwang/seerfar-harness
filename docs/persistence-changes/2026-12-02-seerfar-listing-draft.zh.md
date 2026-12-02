---
description: "记录持久化类型更改及其兼容性确认。"
kind: persistence-change
---

# 2026-12-02-seerfar-listing-draft

[English](2026-12-02-seerfar-listing-draft.md) | 中文

## 概述

会话日志新增运营工作标记和版本化 Seerfar 上架草稿。

## 目录

- [声明](#declaration)
- [兼容性](#compatibility)
- [验证](#verification)
- [开发备注](#dev-note)

<a id="declaration"></a>
## 声明

```yaml persistence-change
schemaVersion: 1
id: 2026-12-02-seerfar-listing-draft
baseline: false
changes:
  - root: "event:seerfar/listing-draft"
    previous: null
    after: "87d71f7419934d00b85f046747d5a851ce7d3b0d8f81f8fde3bf2fd3bc918a62"
    decision: same-version
  - root: "event:session/engaged"
    previous: null
    after: "7208d34ed79297f631db6366efa0d4d329fb31e36b4001857c1639a7a12c86c3"
    decision: same-version
```

<a id="compatibility"></a>
## 兼容性

新增记录只写入日志。当前读取器继续读取已有会话，缺少事件时不会推断运营工作或草稿。不认识新增事件的读取器按必读事件规则拒绝含这些事件的会话。会话格式和事件封装保持原样。

<a id="verification"></a>
## 验证

Vitest 定向测试覆盖首轮前的运营工作标记、版本冲突和从已提交事件恢复草稿。

<a id="dev-note"></a>
## 开发备注

无。
