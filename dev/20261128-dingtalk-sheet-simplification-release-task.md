# GVKit 钉钉表格简化｜项目整体提交与正式发布任务

你是本事项唯一实现与发布 owner。沿现有 `master/main` 单主线执行，不建分支、worktree、候选版本，不重做已通过的制作与审核。

## 准入事实

- 最终业务冻结：GVKit `2a55c1bc5d13bd60e51872de27e9a48f329c7a91cbcef5990cd14e2548ef11bc`
- 最终业务冻结：collab-board `1c6fe26cbbf781bc49714802f35ac078a15e3843275c1ac0150e4f5a5736793c`
- 独立 F3 复审：`dev/20261128-dingtalk-sheet-simplification-code-rereview-f3.md`
- 复审 SHA-256：`3205ef5a325eef2aec9f2f14c0fcd95ce49e199fc87346fb0bc68344d6ef637c`
- 裁决：`PASS`
- 工程台账：`dev/20261128-dingtalk-sheet-simplification.md`

## 当前任务

1. 在 `/root/collab-board` 读取项目状态；按项目级 Git 规则纳入当前所有应版本化修改，排除缓存、临时日志、运行数据、凭据。提交当前项目整体状态，读回 commit 和工作区状态；按项目现有正式方式部署/重启，并核对正式服务加载该提交及必要健康/直接消费者事实。
2. 在 `/root/gvkit` 读取项目状态；按现有版本规则升级下一个正式版本，完成生产构建。按公开发布准入扫描源代码、测试、README 与实际生产 `main.js` / `manifest.json` / `styles.css`，确认不含公司非公开完整主机地址或真实凭据。
3. 按项目级 Git 规则纳入 GVKit 当前所有应版本化源码、配置、文档及有效修改，不按会话来源遗漏；排除缓存、构建临时物、运行状态、凭据。提交项目整体状态，读回 commit 与工作区状态。
4. 从当前公开安全主线发布正式 GitHub Release，上传 `main.js`、`manifest.json`、`styles.css` 三个安装文件；保持仓库 public，不解除既有防误推保护，不引入旧 0.5.0 私有历史。
5. 发布后通过 GitHub Release API 与三个匿名资产 URL 核对：版本/标签、资产名称、HTTP 200、逐字节与本次真实构建一致。不能用构建成功或上传 accepted 冒充正式发布。
6. 将两仓 commit、部署版本、GVKit Release、三个资产校验、未验证边界简洁追加到工程台账并读回。

## 边界

- 本任务不执行正式“设计案”页签的数据写入；那是发布后单独的真实联调步骤。
- 本任务不写 Vault 正式事项；由主控在真实联调后按共享路由收口。
- 若发布或部署出现 unknown，沿原 commit/tag/release/service 身份对账，不重复未知写动作。
- Git 提交与发布均按整个项目当前状态执行；别的会话修改不是延迟理由，只协调同文件避免覆盖。
- 若上下文重置，重读本文件继续，不等待主控重发。
