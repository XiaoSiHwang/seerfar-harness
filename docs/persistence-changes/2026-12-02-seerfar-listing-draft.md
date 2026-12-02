---
description: "Records a persistence type transition and its compatibility acknowledgement."
kind: persistence-change
---

# 2026-12-02-seerfar-listing-draft

English | [中文](2026-12-02-seerfar-listing-draft.zh.md)

## Summary

Adds an operator-work marker and versioned Seerfar listing drafts to the Session log.

## Table of Contents

- [Declaration](#declaration)
- [Compatibility](#compatibility)
- [Verification](#verification)
- [Dev Note](#dev-note)

<a id="declaration"></a>
## Declaration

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
## Compatibility

The new records are additive log-only events. Current readers continue to interpret existing Sessions and do not infer work or a draft when these records are absent. A reader without the new event names rejects a Session containing them under the required-event rule. The Session format and envelope stay the same.

<a id="verification"></a>
## Verification

Focused Vitest tests exercised the operator-work marker before the first turn, version conflicts, and restoring the draft from committed events.

<a id="dev-note"></a>
## Dev Note

None.
