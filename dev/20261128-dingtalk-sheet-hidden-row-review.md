# 2026-11-28 钉钉表格 hiddenRows 正式形态兼容 fresh 独立复审

## 裁决

**PASS。**

当前冻结候选只在正式页写后观察时，将 `hiddenRows` 的两个已知完整协议形态归一化为同一范围元组：官方 `{startRow,endRow}` 与既有 `{startIndex,endIndex}`。实现仍要求字段集合精确、整数类型精确、区间有效，并与当前事项行计算出的唯一预期范围完全相等；没有放宽 `hiddenCols`、写集、状态机、OAuth、绑定或其他协议语义。

本结论允许主控继续提交、部署并沿原绑定观察结算；不等于部署后正式 binding 已恢复，也不等于钉钉真实读回、后台二次同步或真机体验已经验证。本轮未修改业务代码、提交、部署、调用钉钉、修改 Vault 或 GVKit。

## 冻结身份

- collab-board `HEAD=79ec20e89ed11117516c2f6f444ec332ef35a355`。
- tracked diff 仅 `sheet_axls.py`、`tests/test_sheet_sync.py`，48 insertions / 2 deletions。
- 冻结 diff SHA-256：`38ff6e832f3df2a73febb98483657fea665537c72c04d04830443586cd25f39d`。
- 复审后 HEAD、文件集合、stat 与 diff SHA 均未漂移。

## 代码审查

实现位置：`/root/collab-board/sheet_axls.py:478`、`:639`。

- `_hidden_row_ranges()` 只接受列表；每项必须是字典。
- 每项键集合必须精确等于 `startIndex/endIndex` 或 `startRow/endRow`，因此同项混合两套键、缺键、别名或任意额外键均拒绝。
- 使用 `type(value) is int`，Python 的 `True/False` 不会被当作整数放行。
- 起点必须至少为 1，终点不得小于起点；负数、0 起点和倒置区间拒绝。
- `observe()` 对实际值和由既有 `hidden_ranges(rows,start)` 计算的预期值使用同一归一化函数，再做完整列表相等比较；多余范围、范围拆分、顺序或坐标不一致均不能结算。
- 正式 `{startRow:5,endRow:5}` 与 legacy `{startIndex:5,endIndex:5}` 都准确对应当前 `start=4` 的第一条事项行，没有发现 off-by-one。
- diff 未改 `hiddenCols` 判断、任何写操作生成、pending/state、回滚/unknown、OAuth 存储与刷新、binding 数据或 GVKit。

## 独立相邻反例

直接调用生产 `_hidden_row_ranges()` 并与生产 `hidden_ranges()` 的预期结果比较：

- 合法官方与 legacy 形态：2/2 接受。
- 25 个反例：25/25 拒绝。
- 反例覆盖：非列表、非字典项、两套键同项混合（同值及冲突值）、每个必需键缺失、未知额外 null 键、未知别名、布尔伪整数、浮点/字符串类型、0 起点、终点小于起点，以及额外混合范围。
- 单一两行范围的两种完整形态都归一化为同一 `(5,6)`，没有改变合法连续归档范围语义。

## 聚焦验证与测试基础设施边界

- 默认仓库命令直接收集目标测试时，在业务测试运行前因 `tests/test_sheet_sync.py` 顶层 `from obsidian_service import ObsidianVault` 失败：`ModuleNotFoundError: obsidian_service`。该模块不在 collab-board 仓库或其默认 Python 搜索路径内，是本改动之前就存在的测试环境/装载依赖，不是 `hiddenRows` 逻辑失败。
- 显式使用本机现有 `/opt/chatgpt-dev-mcp` 依赖路径后，真实 `SheetCases.test_live_provider_shapes_and_approved_seed_presentation` 通过 1/1；该方法实际调用生产 `OfficialSession.observe()`，同时覆盖官方与 legacy hiddenRows 形态及混合、缺键、未知键反例。
- 实现者采用的隔离收集方式足以支持本次单点结论：它隔离的是测试文件的无关 Vault 顶层依赖，目标方法仍执行生产 `sheet_axls.OfficialSession.observe()` 与 mock 官方 API 回执。此次 fresh 复审又以真实现存依赖路径直接运行同一方法，并用独立生产 helper 矩阵交叉验证，结果一致。
- 该隔离方式不构成整个 30 项测试套件或 Vault/sidecar 集成通过的证据；本报告不作此扩张声明，也不为无关旧装载问题扩大修复。
- `python -m py_compile sheet_axls.py tests/test_sheet_sync.py`：PASS。
- `git diff --check`：PASS。

## 未验证边界

- 未部署候选，未以生产服务重新读取正式钉钉页签。
- 未确认原 binding 的 pending 是否在部署后由正式 `{startRow,endRow}` 回执完成结算。
- 未验证部署后的 `live_single_turn`、离线后二次同步或 `physical_device_user`。
- 未运行整个测试套件；原因和单点证据边界如上，不能把旧测试收集阻断误称为本候选失败。

