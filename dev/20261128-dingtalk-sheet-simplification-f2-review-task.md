# GVKit 钉钉表格简化 F2 独立复审任务

你是未参与制作的独立只读审核者。只审核，不修改业务代码，不提交、部署、发布，不写钉钉或 Vault。

## 冻结对象

- GVKit：`2a55c1bc5d13bd60e51872de27e9a48f329c7a91cbcef5990cd14e2548ef11bc`
- collab-board：`c27dd4e6316506819698b7500ab84794411c5ceeacfe0a22ae3a75798bb0a21a`
- 工程台账：`dev/20261128-dingtalk-sheet-simplification.md`，派工时 SHA-256 `d431aa633af827451286c0578cdb706c443f8fd0dcdf5b559c2705fe3baacdb1`
- 上一轮复审：`dev/20261128-dingtalk-sheet-simplification-code-rereview.md`

## 必须 fresh 核对

先独立核对最终 diff 与当前成功标准，再复验：

1. 示例 `A1:C3` 保留；受管块从第 4 行经 `table_put(allowOverwrite=false)` 条件预留。最终观察后新增 `D2` 无关值必须存活，目标区 `D4` 竞争值必须拒绝且零覆盖；partial 格式恢复仍可按 mark/GVID 继续。
2. `root_parent` 生命周期门禁已删除；同一稳定 GVID 合法改父后，离线改名或新增仍能自动推进。
3. 修复没有破坏原有正确路径，也没有引入不必要的通用并发体系、手工恢复步骤或新凭据。

## 交付

- 将完整结论写入新的 F2 复审报告，不覆盖旧报告。
- 在工程台账末尾追加简短回执。
- 明确记录所审精确哈希、实际证据、`PASS` 或 `FAIL`、未验边界。
- 若上下文再次重置，重新读取本文件即可继续，不需要等待主控重发。
