# GVKit 子事项顺序交互修复｜独立定向代码审核 R2

任务标记：`GVKIT_CHILD_ORDER_CODE_REVIEW_20261130_R2`

## 裁决

**PASS**

本轮仅复核 R1 指定的两项修正，没有扩展产品或发布范围。审核基线已核实为：

- `dev/20261130-arrange-child-order-code-review.md` SHA-256 `db51bcd95fe8cedc05d8fdba50d40e379fbaec6363314f68c27e873b1b0a5c44`
- `dev/20261130-arrange-child-order-followup.md` SHA-256 `836de4c614fb35d313305c1d39afc930a3621e18f629fd543f3134882dee5a5c`
- `src/arrangeStore.ts` SHA-256 `9345f9c1e6c8ba18d096c2c3b65d8ba198a776f5e25c3342f14256f679ab39df`

## 1. 动作前兼容基线物化：通过

- `src/arrangeStore.ts:481-497` 的定向 helper 只处理尚无 entry 且含混合/非 UUIDv7 基础身份的真实 parent；基线由动作前 `this.items` 的全部直接子项构成，不先过滤完成项，并在必要时先提交、再读回比对预期槽位。
- `src/arrangeStore.ts:736-759` 在普通完成/撤销及进入重复事项关闭/重开逻辑之前，先对该基础事项当前所有真实 parent 的兼容基线持久化；基线未生效时不会继续修改 Markdown 完成状态。
- `src/arrangeStore.ts:392-405` 的 daily rollover 在把昨日未完成目标插入全局顺序最前之前，以动作前完整槽位物化其受影响 parent；基线与 rollover order intent 由同一 V2 operation 提交。
- `src/arrangeStore.ts:963-983` 的 special reminder auto-top 先计算动作后 order，再用动作前/后的完整默认槽位比较定向物化真正变序的兼容 parent，然后才更换 live order。
- 已沿 `state.order` 的其余赋值点核对等价变化：新建仅在现有相对顺序不变时把新身份落到子列表末尾，创建回滚只撤销该次插入，归档移除的事项已不再是当前直接子项，改上级仍由真实 `parent` 分组及既有缺槽追加规则处理；未发现另一个会把旧 live order 回灌为子顺序的漏口。
- 原 move/top/批量 top 仍使用 `materializeChangedCompatibilityBaselines()` 的变序窄判断；原 pin/unpin 仍只对符合条件且尚无 entry 的 parent 执行 R4 动作前无条件物化。未引入 load/refresh 普遍写入或全库迁移。

因此，R1 问题 1 已闭合：混合/非 UUIDv7 parent 不再因完成/撤销、重复事项关闭/重开、daily rollover 或特别提醒自动置顶而从变化后的 live order 重算兼容顺序。

## 2. legacy `lastGood` 安全归一：通过

- `src/arrangeStore.ts:114-122` 只接受非数组对象快照，先与 `defaultArrangeState()` 合并。
- 旧快照缺少 `childOrders` 时明确归一为 `{}`；快照若显式带有该字段，则保留原值并继续通过 `validSetting('childOrders', ...)` 做结构、identity 和去重校验，无效值不会被默认值掩盖。
- `src/arrangeStore.ts:244-249` 的故障恢复展示路径采用的是已归一 `lastGood`，因此 `childSlots()` 不再对 `undefined childOrders` 解引用。
- 正常 V2 路径未改路：`ArrangeV2.activation()` 仍自行与默认状态合并并遍历校验全部字段；本修正只作用于本机 legacy `lastGood` 水合。

因此，R1 问题 2 已闭合：旧本机恢复快照可安全提供完整 `ArrangeState`，同时不放宽快照校验，不改变正常 V2 激活与投影语义。

## 未验证边界

- 按任务边界，本轮未运行测试、TypeScript、`git diff --check`、生产构建、浏览器/Obsidian QA 或真实外部写入；本结论为定向静态代码审核。
- 未验证桌面/手机真实手势、跨设备并发投影、冲突选择、钉钉真实发布顺序或物理设备体验。
- 未复核 R1 已判定通过的其他功能，也未检查版本、Git、Release 或公开资产。

## 下一步

两项定向修正均已通过，无需再返原实现会话修正源码。可由主控按当前项目规则继续必要的整体检查、版本提交与发布；本 PASS 不代替生产构建、发布读回或制作人实机验收。
