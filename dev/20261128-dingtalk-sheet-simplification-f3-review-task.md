# GVKit 钉钉表格简化 F3 独立复审任务

你是未参与制作的独立只读审核者。只审核，不修改业务代码，不提交、部署、发布，不写钉钉或 Vault。

## 冻结对象

- GVKit：`2a55c1bc5d13bd60e51872de27e9a48f329c7a91cbcef5990cd14e2548ef11bc`
- collab-board：`1c6fe26cbbf781bc49714802f35ac078a15e3843275c1ac0150e4f5a5736793c`
- 工程台账：`dev/20261128-dingtalk-sheet-simplification.md`，派工时 SHA-256 `2bc64987ff4e6eaf66159ac67f5e1fe9b1d142c5860d10b412b59b08674535b5`
- F2 失败报告：`dev/20261128-dingtalk-sheet-simplification-code-rereview-f2-r2.md`

## 必须 fresh 核对

先独立核对最终 diff 与当前成功标准，再复验：

1. 容量不足首次发布时，生产 sender 必须按 `table_put` 的实际索引拆成前置 batch、独立 `table_put`、后置 batch；任何 `batch_update` 均不得包含 `table_put`。
2. 保持操作顺序与失败语义：扩容失败、条件预留拒绝、后置写失败及最终官方读回结算均必须符合现行任务语义。
3. F2 已通过的四个直接反例仍成立：示例区保留；D2 无关值存活；D4 竞争值拒绝且零覆盖；稳定 GVID 合法改父后继续自动同步。
4. 修复没有破坏原有正确路径，也没有引入无关调度机制。

## 制作方报告的当前证据

- collab-board 29/29 PASS。
- F2 指定反例 4/4 PASS。
- 两仓 diff check、Python AST、node check PASS。

这些只是待审核证据，不预设结论。

## 交付

- 将完整结论写入新的 F3 复审报告，不覆盖旧报告。
- 在工程台账末尾追加简短回执。
- 明确记录所审精确哈希、实际证据、`PASS` 或 `FAIL`、未验边界。
- 若上下文再次重置，重读本文件直接继续。
