# GVKit 钉钉表格简化 F3 修正任务

你是本事项唯一实现 owner。沿现有工作区继续，不重做已完成的 F2；不要回退审核文档或其他会话改动。

## 权威输入

- 复审报告：`/root/gvkit/dev/20261128-dingtalk-sheet-simplification-code-rereview-f2-r2.md`
- 报告 SHA-256：`024906a7597248e0021207049dc0be7a67a0b13a689688055bef7acfc0d80362`
- 工程台账：`/root/gvkit/dev/20261128-dingtalk-sheet-simplification.md`

## 唯一待修阻断

容量不足的首次发布中，`sheet_layout.py` 先生成 `add_dimension` 再生成 `table_put`；`sheet_axls.py` 只在 `table_put` 为首操作时拆独立 RPC，导致生产 sender 把 `table_put` 放入官方不支持它的 `batch_update`。独审反例输出：

`batch_tools=['add_dimension','table_put','set_cell_range','update_dimension']`

## 修正边界

- 确保无论 `table_put` 在计划中的位置如何，生产 sender 都把它作为官方支持的独立条件写 RPC。
- 保持前后操作顺序、拒绝覆盖和失败语义正确。
- 把容量不足路径加入现有聚焦测试。
- 不改动已经通过的 F2 四个反例；不新增通用调度层或无关机制。

## 交付边界

- 运行本触点必要验证，冻结新的两仓哈希，追加工程台账简短回执。
- 不提交、部署、发布，不写正式钉钉或 Vault；待原独审者复核。
- 若上下文再次重置，重读本文件直接继续，不等待主控重发。
