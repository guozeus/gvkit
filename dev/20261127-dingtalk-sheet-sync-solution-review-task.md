# 对抗式方案审核：GVKit 钉钉表格发布与自动同步

你是未参与方案制作的独立审核者。只审核，不修改业务代码，不改方案正文，不调用真实表格写入。

## 输入

- `/root/gvkit/AGENTS.md`
- `/root/gvkit/dev/20261127-dingtalk-sheet-sync.md`
- `/root/gvkit/dev/20261127-dingtalk-sheet-sync-solution.md`
- 正式事项：Vault `安排/待执行/a98cf64d-68ad-4dae-9d31-c53775e8a6f2.md`
- `/root/.agents/skills/external_tool_interaction_gate/SKILL.md`
- `/root/.codex/skills/ue-design-principles/references/UE设计最高置顶原则与逐项优化验收.md`

## 审核目标

从制作人原意反推，主动寻找会让实现“看似完成但实际不能用、会错配 C/D、会写错页签、会泄露非标题信息、需要 AI 参与、无法无人值守、破坏既有协作板/自动同步/两端体验”的反例。重点核查：

- 当前只读 OAuth 成功能证明什么、不能证明什么；生产连接路线是否明确到足以制作；
- checkbox 创建/保持/读回证据边界，OpenAPI 缺口是否被如实处理；
- A/B 两层投影、顺序和稳定身份是否符合事项原文；
- C/D 在插入、删除、排序、改名、组变化和并发人工勾选时是否可靠不覆盖、不串项；
- 空白专用页、页签定位、所有权标记、幂等与 unknown 恢复能否防止写错或重复；
- 自动同步触发与中心 Vault 事实来源是否最小且可落地，不是隐藏的新系统；
- UI 是否极简、两端一致、受阻可行动；
- 是否过度设计、范围扩大或依赖未证能力；
- 实现范围、必要检查和发布前后证据是否足够明确。

对每项问题写严重度、可观察反例、依据、必须修正方式；无实质问题就明确 PASS，不为挑错而挑错。若方案必须改，给出最小修正清单。最终裁决只能是 `PASS` 或 `FAIL`。

## 交付

写入 `/root/gvkit/dev/20261127-dingtalk-sheet-sync-solution-review.md` 并读回。包含：冻结方案版本/哈希、审核覆盖、问题、裁决、未验证边界、下一责任人。不得创建分支/worktree，不得改 Codex 本体或配置。
