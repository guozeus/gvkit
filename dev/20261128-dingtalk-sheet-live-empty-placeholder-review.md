# 2026-11-28 钉钉表格正式空占位兼容独立复审

## 裁决

**PASS。**

冻结候选只向原始对象精确白名单新增本次 `production_readonly` 核实的完整 chart 与 pivot 空占位，没有改为压缩 null、忽略未知字段或模糊结构匹配。完整官方 fixture、字段级相邻反例、既有协议/身份/恢复路径与两项目回归全部通过。

本结论允许主控继续项目整体提交、部署并沿唯一正式目标重试真实写；不等于正式写、绑定结算、离线二次同步或真机体验已经验证。本轮未修改业务代码、提交、部署、调用正式钉钉或写 Vault。

## 冻结身份

- collab-board：`HEAD=7d1262f2acd51ad8882da55421f75a1041bd04f6`。
- tracked diff：仅 `sheet_axls.py`、`tests/test_sheet_sync.py`，30 insertions / 2 deletions。
- diff SHA-256：`af0496266d2a8c66b8afa95a09c972bba1f2cf3455186c3a8b51f22dc59aab90`。
- GVKit：`HEAD=c0a1ecdc3d10770c58e6830b4102fed778ba761c`，tracked diff 为空。
- 派工时工程台账 SHA-256：`900a04d3304586580068514d20f5795bfd330e568abfe47722556fe0a9ff40b3`。

## 实现边界复核

位置：`/root/collab-board/sheet_axls.py:110-126`、`:168-181`。

新增 chart 仅接受：

```text
{chart:{
  subCharts:[{series:[{value:null}],category:null}],
  series:[{value:null}],
  category:null
}}
```

新增 pivot 仅接受：

```text
{rows:null,columns:null,values:null,filters:null}
```

分类器仍以完整 `data[current_key]` 与白名单对象做深度相等比较，同时强制整数 `totalCount=0`、当前列表存在且不出现 legacy 别名。字典键顺序可不同，但字段集合、数组数量、嵌套层级和值必须完全相同。旧已核实空列表及旧精确空占位继续合法；图片、筛选、范围、presentation 和状态机未改动。

## 独立对抗矩阵

- 新 chart、pivot 完整对象：通过；仅键顺序变化：通过。
- chart 20 个变异全部拒绝：缺任一层字段、额外 null/非 null 键、subCharts/series 数量变化、顶层或子 chart category 非 null、任一 series value 非 null。
- pivot 26 个变异全部拒绝：缺任一字段、任一字段为列表/对象/数字/布尔/字符串、额外 null/非 null 键。
- 两个占位对象、`totalCount=false`、`totalCount=1`、live+legacy 别名混搭：全部拒绝。
- 旧精确 chart/pivot 空占位：继续通过。
- 正式 fixture 同时覆盖首次示例观察与 `start=4` 写后观察；相邻已有真实对象、缺列表、范围、冻结、条件格式和身份反例继续拒绝。

## 写集与状态回归

- 写计划仍从 A4 开始，不修改 A1:C3、冻结或条件格式。
- plain/styled identity、pending/state、重启/unknown、旧 `start=4`、回滚/partial、停止/解除及后台推进代码未改。
- 容量扩展、独立 `table_put`、最终官方读回和竞争值保护继续通过。

## 验证证据

- collab-board 全套：**30/30 PASS**。
- 协议/身份/回滚/停止/后台推进聚焦：**8/8 PASS**。
- 独立字段变异：chart **20/20 拒绝**；pivot **26/26 拒绝**；计数、别名和对象数量相邻反例均按预期拒绝。
- GVKit 指定 7 文件：**108/108 PASS**。
- GVKit `npm run build`：**PASS**。
- Python 编译、`node --check static/app.js`、两仓 `git diff --check`：**PASS**。
- 验证后冻结 diff SHA 与两仓 HEAD/clean 状态未漂移。

## 验证边界

- `external_tool_interaction_gate=NOT_REQUIRED`：仅使用已保存的正式只读事实、本地源码、内存 mock、生产代码路径测试、构建和工程文档；无凭据或外部副作用。
- 已验证：`static`、`mock`、`production_bytes_mock_api`；继承上一轮 `production_readonly` 事实。
- 未验证：修正部署后的 `production_readonly`、`live_single_turn`、离线后的 `live_multi_turn`、`physical_device_user`。
- 下一步可提交部署并重试；只有钉钉官方读回与生产绑定结算才能证明正式写成功。
