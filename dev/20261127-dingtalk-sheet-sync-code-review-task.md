# 独立代码审核：GVKit 钉钉普通表格同步 R1

你是未参与方案制作、实现、部署和自测的新审核者。只读审核当前冻结候选与已部署运行事实；不要修改任何业务文件、数据库、服务、钉钉表格、Git 暂存区或 Release。

## 权威输入

- 正式目标与事项：GVID `a98cf64d-68ad-4dae-9d31-c53775e8a6f2`
- 冻结方案：`/root/gvkit/dev/20261127-dingtalk-sheet-sync-solution.md`，SHA-256 `c58a675aa158ad40a3fc9e952997ecca2ab60ac5aaf4ccea72ab639e23101768`
- 方案最终独审：`/root/gvkit/dev/20261127-dingtalk-sheet-sync-solution-r5-review.md`（PASS）
- 实现记录：`/root/gvkit/dev/20261127-dingtalk-sheet-sync-implementation.md`，SHA-256 `ff390b9f9597eeee2fe2c5e715c40ddbf61f9bcc0f144f75dce96c77bcfe82f5`
- 实现任务：`/root/gvkit/dev/20261127-dingtalk-sheet-sync-implementation-task.md`
- 项目规则：`/root/gvkit/AGENTS.md`、`/root/collab-board/AGENTS.md`（若存在）

审核三个真实位置的当前未提交候选与运行副本：

1. `/root/gvkit`（基线 `0c805a1e7c8b9a2c989007eeefb51580f1584926`）
2. `/root/collab-board`（当前 master，运行副本 `/opt/collab-board/runtime`）
3. `/opt/chatgpt-dev-mcp` 中仅属于本轮的 `obsidian_service.py` 接入段、`obsidian_sheet_tree.py`、`requirements.txt`；该仓库已有大量其他未提交改动，必须区分，不得把范围外改动归给本轮。

## 审核要求

- 从目标和冻结方案反推，主动寻找会导致错发标题、错配 C/D、跨事项泄露、未知写重放、旧接口/旧数据破坏、迁移或回退丢数据、服务假成功、移动端入口不可用、凭据越权或发布泄密的具体反例。
- 检查真实代码和直接/隐藏调用，不以实现报告或测试数量替代判断。特别核对：源树的一致版本与冲突处理、旧/新 GVID 顺序、行身份和未决批三态、生产 axls 工具名与参数、权限用途隔离、停止未来同步、运行服务身份、v1→v2 迁移及成对回退、GVKit UI/SecretStorage/移动缩放、现有协作板/舟游/安排主路径。
- 核对实现是否只在经验证的指定专用页准入后才会真实写；当前没有生产连接和目标页时必须安全受阻，钉钉业务表格读写为零。
- 只做必要的只读状态检查、静态检查和聚焦测试；禁止创建/读取/写入未知钉钉业务表格，禁止全量回归，禁止修改候选来“顺手修复”。
- 对实现报告所列两项基线失败，独立判断是否确为基线既有问题、是否掩盖本轮回归。
- 独立核对当前三项服务、生产库 schema/计数、运行文件与项目候选一致性；不得触发部署或重启。
- 裁决只能是 `PASS` 或 `FAIL`。任何实质问题给出精确文件/行号、可复现反例、影响和最小修正方向；无实质问题则明确说明已覆盖和未验证边界。

将完整报告写入 `/root/gvkit/dev/20261127-dingtalk-sheet-sync-code-review.md`，写后全文读回。最终回复必须包含：冻结对象与哈希、裁决、发现、已验证、未验证、是否可进入精确提交和公开发布、下一责任人。
