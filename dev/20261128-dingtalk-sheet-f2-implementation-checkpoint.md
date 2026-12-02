# F2 实现会话接续

- 当前窗口：`01a21fde-6a5c-7f13-b29d-bf097845d718`；父任务消息无可见 item id。
- 权威复审：`dev/20261128-dingtalk-sheet-simplification-code-rereview.md`，SHA-256 `0fae3cdb46239a2a34c6747e369ac35ea88121a34a56679bcc552e0b9b59d169`。
- 接收时台账：`dev/20261128-dingtalk-sheet-simplification.md`，SHA-256 `42fcdf8a2751c5a0e95914110ca43aa5a6f3e7e66916178a2b70c8629ab64f6a`。
- 只修两项：最终 observe 后 D2 出现无关值仍被 clear 清掉；稳定 root GVID 合法改 parent 后永久 waiting_source。补直接反例。
- 边界：不提交、部署、发布、写正式钉钉或 Vault；external gate=`NOT_REQUIRED`；不加通用并发体系、手工恢复或新凭据。
- 当前冻结：GVKit `2a55c1bc5d13bd60e51872de27e9a48f329c7a91cbcef5990cd14e2548ef11bc`；collab-board `c702e3eb96a264ab3d6a044f890c5eb8eb81286153a837587139f75e9f35d4e2`。
- 复审已完整读取。F1 首次 initial 修正已通过；静态 seed 预检也通过，剩余问题是无条件固定坐标写入本身。
- 官方 `table_put` 支持 `allowOverwrite=false`：目标范围已有非空单元格会报错。仅对 seed fail closed 仍不足，因为空白页最终 observe 后 D2 也可被固定 set 覆盖。应使用条件不覆盖的首次落位；精确示例可按复审允许项 fail closed。需继续判断最小 table_put 预留/初始化方案及 checkbox 格式化失败边界。
- root 修正：删除新持久化 `root_parent` 及生命周期 parent 比较，只保留 `v.root == b.root`；把现有 root 边界测试替换为首批成功后 root 合法改父、客户端离线、标题/UUIDv7 变化继续同步。
- 完成后运行 collab 聚焦测试、GVKit 108、build、两仓 diff check、node check；追加主台账、冻结新哈希并回交独审。
