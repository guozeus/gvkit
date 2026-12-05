# 钉钉页签链接实测｜2026-12-04

目标：核实钉钉右键复制页签链接中的 anchorId 与实际 sheetId 的对应关系，确定最简单的发布入口纠偏方法。不修改既有同步配置、表格或业务代码。

## 实际验证
通过公司大厅专用 Chrome 登录态依次打开制作人提供的两条链接，读取同源 spreadsheetv2 iframe 中实际选中页签及其 DOM `data-rbd-draggable-id` / `id=sheet-tab-...`。文档「家园特快体验反馈」，node=EpGBa2Lm8ajQrDediR1neY51WgN7R35y。

| 页签 | anchorId | 实际 UI sheetId |
|---|---|---|
| 2026年12月第1周 | 851422284296 | st-cd6f9788-27705 |
| 模板 | 1182829492514 | st-34423128-36208 |

两次真实打开分别选中对应页签；第二个链接同时携带 sheetId 与 iframeQuery 时仍定位到模板。现版 GVKit `src/dingtalkSheet.ts` 及 collab-board `sheet_axls.py:sheet_target` 都只接受顶层 sheetId。可用现版链接：
- https://alidocs.dingtalk.com/i/nodes/EpGBa2Lm8ajQrDediR1neY51WgN7R35y?sheetId=st-cd6f9788-27705&iframeQuery=anchorId%3D851422284296
- https://alidocs.dingtalk.com/i/nodes/EpGBa2Lm8ajQrDediR1neY51WgN7R35y?sheetId=st-34423128-36208&iframeQuery=anchorId%3D1182829492514

以上为浏览器真实选中页签证据，不冒称已通过官方接口核对本工作簿或实际发布。旧工作簿 sheetId=kgqie6hm 来自 11月28日官方 get_all_sheets，不是用户复制浏览器地址栏取得，见 dev/20261128-dingtalk-sheet-simplification.md 第22行与 dev/20261129-dingtalk-sheet-independent-publish.md 第31行。

## 推荐后续
优先核查官方页签查询或官方定位接口是否直接提供 anchorId 与 sheetId 对应关系。如果有，支持右键链接自动解析并复用原绑定路径；如果没有，则用现有官方 get_all_sheets 返回的名称/ID 实现文档链接选择目标页签（仅一个直接选定、多个让用户点选）。不依赖大厅电脑长期在线或网页内部 DOM 作为正式服务运行依赖，不猜首个页签。不改既有 OAuth、同步和勾选逻辑。本轮仅验证和记录，尚未修改或发布软件。
