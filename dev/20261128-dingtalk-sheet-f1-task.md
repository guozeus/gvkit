# 钉钉表格架构纠偏 F1 修正任务

唯一实现 owner：`/root/implementation_owner`（GPT-5.6 SOL High）。本文件用于该会话上下文重置后的确定性接续；不创建第二实现者。

## 权威来源

- 当前意图与完整台账：`/root/gvkit/dev/20261128-dingtalk-sheet-simplification.md`
- 独立审核：`/root/gvkit/dev/20261128-dingtalk-sheet-simplification-code-review.md`
- 审核 SHA-256：`f9129ce653d6ee40b9ac0c52c4d0c9d388ff4a2d3b9bd78d10aa3f88032fc7d8`
- 目标页签：仅“设计案” `kgqie6hm`
- 初始冻结 diff：GVKit `2a55c1bc5d13bd60e51872de27e9a48f329c7a91cbcef5990cd14e2548ef11bc`；collab-board `cbfbdc38c78e1584989f47cc051c2efb11fa0aa6387590e7f201bc51c8e22f4f`

工作树可能已经包含本 F1 的部分未完成编辑。先读当前 diff 与审核报告，保留正确部分并完成余项；不得回退或从头重做。

## 只修两项

1. 首次结算后的自动同步：`initial` 只提供首次 legacy 顺序与获准根身份，不再把完整旧标题/成员 preview 作为长期同步门禁。正常改名、UUIDv7 新增、删除与顺序变化必须在客户端离线时由服务端继续自动同步，不得永久进入已无恢复动作的 `refresh_preview`。保留根事项/身份/越界变化的必要校验。增加聚焦测试证明首次发布后客户端离线，改名和 UUIDv7 新增均自动完成。
2. “设计案”简单示例接管必须 fail closed 且失败零写：预检精确核对 `lastNonEmptyRow/Column`、初始 `hiddenRows/hiddenCols`、A1:E3 的公式/链接等非值结构，以及任何额外第 4 行/列。仅真正空白或精确获准的三行示例可接管。清理与初始化必须处于同一个官方原子 batch，不能先 `clear_range(all)` 后因后续失败留下页面被改。增加额外第 4 行、hidden row、formula/hidden structure、batch 失败零副作用反例。

## 文件所有权与边界

可写：`/root/gvkit/src/dingtalkSheet.ts`、`src/main.ts`、`tests/dingtalkSheet.test.ts`；`/root/collab-board/identity.py`、`sheet_api.py`、`sheet_axls.py`、`sheet_layout.py`、`sheet_sync.py`、`static/app.js`、`tests/test_sheet_sync.py`；以及本台账追加。必要直接关联文件先核影响。不得改 `/opt/chatgpt-dev-mcp`，不得改 Codex 本体。

不提交、不部署、不发布、不写 Vault、不写正式钉钉。external gate 本候选阶段为 `NOT_REQUIRED`。

## 完成证据

- 两仓聚焦测试全部通过，包含上述新反例。
- GVKit `npm run build` 通过。
- 两仓 `git diff --check`、协作板 `node --check static/app.js` 通过。
- 在工程台账追加 F1 实现、测试、未验证边界、新冻结 diff 哈希。
- 回交完整成果、关键证据、未完成问题与必要下一步，供原独审者复核。
