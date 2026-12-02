# GVKit 钉钉普通表格同步 · F1 定点独立复核 R2

2026-11-27，北京时间。原独立审核者 `/root/dingtalk_code_audit2`，thread `01a21cb1-ccec-7fd1-9278-7e7e291815b4`。本轮完整读取修正记录并检查真实候选，只写本报告；没有修改业务文件、数据库、服务、暂存区或 Release，没有访问钉钉业务表格。

**裁决：PASS。原 F1 已关闭，定点复核未发现新实质问题。** 首轮报告中的真实钉钉与真机待验边界继续有效；本次 PASS 是修正后的代码审核结论，不表示实表自动同步已验收。

## 修正对象与冻结范围

正式事项仍为 `a98cf64d-68ad-4dae-9d31-c53775e8a6f2`，冻结方案仍为 R5，SHA-256 `c58a675aa158ad40a3fc9e952997ecca2ab60ac5aaf4ccea72ab639e23101768`。依据为 `dev/20261127-dingtalk-sheet-sync-f1-fix.md` 和原独审 F1，不扩展原功能语义。

| 对象 | 本轮所审 SHA-256 |
| --- | --- |
| `/opt/chatgpt-dev-mcp/obsidian_sheet_tree.py` | `584cffdb6dd146307d9725cc30e53145a906ed5b9e6d6fde79c267ff26e5fcd2` |
| `/root/collab-board/tests/test_sheet_sync.py` | `1325620d2d546195535dbb25e1dc16693f706d57ccac497aa3689d493fc3dd9a` |

对原 25 个范围内文件逐项计算当前指纹，仅将上述两项置回原哈希后，完整清单摘要再次严格等于原审的 `7e99949b15cc380e831048179164591c17fbae17ba7ac59891fca9f5e7c06e13`，证明其余 23 项无漂移。新 25 文件清单摘要为 `db152b6f481bdafb178995a398e61fb713840188ff0f8815b60f02c33183a205`；摘要格式沿用原审的按绝对路径字典序拼接 `path + NUL + 文件SHA256 + LF`。

再从当前两个文件的内存文本分别去除新增 3 行校验和两个新增测试方法，哈希准确回到原审的 `21d990772f1fcc48bcaf8a3e1dd50b601aad345cd71fb3ac97ae6cd4e7dce2d8` 与 `860f623f87a7e7450f2dcee22bec3209fbe96b7552d7162f963ffdca6691367c`。没有其他隐含改动，也未修改磁盘文件来进行该比较。

## F1 关闭依据

侧车 `valid_item()` 开头新增规则与实际 `ArrangeStore.validateItem()` 对齐：以八位十六进制和连字符开头的 GVID 必须完整匹配 UUID；匹配忽略大小写。调用该函数前，`effective()` 已检查 `gvid` 为有效字符串，因此新代码的直接字段访问不会给原合法路径增加缺键异常。

损坏 GVID 仍通过既有 `invalid` 记录留在身份索引，保留 parent 和重复身份事实，不贡献标题；没有把它简单丢弃为 absent。现有布局会冻结受影响组。已关闭系列如无法据损坏字段确定有效父级，仍由既有读取失败机制受阻，未新增退出许可。

独立执行真实侧车与同步模块、隔离 Vault/SQLite/Page 后观察到：

1. 原反例“合法空根完成首发 → 新增 `12345678-truncated`”的写次数由原版 `1→2` 改为 `1→1`，原表不变、无未决批，源事实为 `invalid`，损坏标题没有出站。
2. 分别在空根首发后加入合法旧身份、完整非 v7 UUID、v7、大写完整 UUID，各自正常新增一行；C/D 均未选。没有将所有旧身份误改为 UUID 专用。
3. 已核组内原件的完整 UUID 消失，改为残缺 UUID、相同 parent 的损坏原件后：同步保持已核标题、原 E、D 勾选和原表，写次数保持 1，状态为 `waiting_source`。因此损坏身份不会授权缺席清理。
4. 新测试中的“加入损坏组成员同时把原已核事项移出”场景通过：受影响组仍保留已核行和 C 勾选。
5. 两枚非 v7 身份同时到达空根时，按原冻结排序契约先 `waiting_order`，指定设备回复完整现序后正常发布。该等待是原语义，非本修正造成的合法身份拒绝。

邻近聚焦套件使用：

`PYTHONDONTWRITEBYTECODE=1 PYTHONPATH=/root/collab-board:/opt/chatgpt-dev-mcp /opt/collab-board/venv/bin/python -m unittest discover -s /root/collab-board/tests -p test_sheet_sync.py -q`

独立结果为 **20/20，通过**（约 3 秒），含新增 2 项及原 18 项：冲突副本、读取 ABA、源版本复读、C/D 保留、离线改父、未知批恢复、停止、凭据用途隔离及事务迁移等。未跑全量回归。原审的 GVKit、舟游与 TypeScript 证据在相应 23 个文件无漂移的范围内继续有效，没有机械重跑。

只读核对正式侧车服务为 `active/running`、PID `586167`，实际 ExecStart 仍为 `/opt/chatgpt-dev-mcp/.venv/bin/python /opt/chatgpt-dev-mcp/obsidian_service.py --serve`，被审模块即该正式目录文件。审核未重启任何服务。

## 验证边界与下一责任人

本轮验证等级为 `static`、真实同步代码配隔离 API 的 `production_bytes_mock_api`，以及服务状态的 `production_readonly`。原 F1 的有效身份、标题外发和保留旧行问题已由真实代码路径的反例确认关闭。没有新实质问题。

未验证 `live_single_turn`、`live_multi_turn`、`physical_device_user`：官方真实返回结构、控件创建/人工勾选、页与角色保护、严格批客户端可见性和旧画面点击、持续授权与配额、手机/桌面同绑定体验仍待获得获准目标后验证。钉钉业务表格读写为 0。本轮不能证明实表自动同步已可用，也不能替代用户真实设备确认。

**可以进入精确提交与公开发布。** 原独审唯一实质问题 F1 已关闭，未修改的其余范围沿用原审覆盖。后续主控按准确文件/侧车 hunk 组织精确提交，升级 GVKit 版本并重新生产构建，执行发布前隐私准入及三个线上安装文件匿名逐字节读回。代码审核 PASS 不豁免这些发布检查，不把未验的实表能力记作已完成验收。

**下一责任人：主控与精确提交/发布负责人。** 回收本报告和两文件新指纹后，推进提交与正式发布；生产连接、专用页角色验证和实表/真机联调按原冻结授权边界另行落实，无需再向制作人询问技术修正方案。
