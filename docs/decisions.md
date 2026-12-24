# Cyber Egg · 决策记录

> **规则**：出现新的分叉时在表尾追加并递增编号，**不回改**既有行。论证过程与实测证据写进 [research.md](research.md)（F 编号）或对应专项文档的引用章节，本表只记现行口径。
> D1–D24 是 2026-12-24 需求拷问一轮定下的口径，均经作者确认；D25 是同日 M0 样张的字体选定，经作者确认。

| # | 决策项 | 结论（现行口径） |
| --- | --- | --- |
| **D1** | 一句话需求 | 「给国内用户看的静态看板：把各 AI 平台的邀请奖励、每日签到和邀请链接做成卡片，可筛选、可本地打卡；数据由 CI 每天核实、经作者审核后更新，部署在 egg.baiwumm.com。v1 不做账号、评论、后端、暗色模式、多语言和 AI 资讯。」需求与其他规则冲突时以它收缩范围（→ requirements.md §0） |
| **D2** | 技术底座 | Next.js 15（15.5.x）、React 19、Tailwind v4、TypeScript strict；pnpm + Node 24；`output: 'export'` 静态导出。选 15 而非 16 是因为 EdgeOne 官方推荐 15（F10） |
| **D3** | UI 体系 | Looseleaf（shadcn 注册表 `@looseleaf`，组件源码拷入本仓库）。参考源是本地克隆 `E:\personal-project\looseleaf`（commit `4bdb647`，2026-11-01）。中文另配 webfont；v1 无暗色模式（→ ui-spec.md §1、§4） |
| **D4** | 部署与发版 | EdgeOne Makers Git 仓库集成，推 main 自动构建部署；域名 `egg.baiwumm.com`；合并即上线，不引入 release-it、CHANGELOG、tag。规则变更历史放在站内（→ design.md §10） |
| **D5** | 卡片粒度 | 21 张卡片，一条目一个数据文件、一个详情页。`product` 字段归并同一产品，`edition` 区分国内版 / 国际版（→ data-contract.md §3） |
| **D6** | 平台标识 | Looseleaf `Avatar` 按平台名取首字、自动选文具色，旁边写平台名。v1 不用官方 Logo（→ ui-spec.md §7） |
| **D7** | 本地打卡 | 所有 `checkin` 非空的条目都能打卡；记录只存浏览器 localStorage；首页显示今日进度；v1 不做关注 / 收藏，不做导入导出（→ requirements.md FR-04） |
| **D8** | 数据真源 | 仓库 `data/` 是唯一真源。博客文章 r7x2m9qk 只是初始录入来源，数据截至 2026-12-22；两者不一致以仓库为准 |
| **D9** | 核实合并策略 | 奖励或规则有变化 → 开 PR，作者合并后生效。纯核实时间戳不每天提交：距上次快照满 7 天才提交一次 `data/verification.json`，至多每周用掉一次部署额度。每天北京时间 09:30 运行，另支持手动触发（→ ci-verification.md §7）。原因是每次推 main 消耗一次部署额度（F11） |
| **D10** | main 分支保护 | v1 不设 ruleset。周快照由 `GITHUB_TOKEN` 直推；CI 的记账数据（逐日结论、拒绝名单）放独立分支 `ci/state`，不触发部署。以后要加保护再配 PAT（→ ci-verification.md §9） |
| **D11** | 字段权限 | 锁定字段只由人工修改，完整清单以 data-contract.md §4 为准，包括 `schemaVersion`、`slug`、`product`、`edition`、`name`、`category`、`summary`、`officialUrl`、`invite.url`、`invite.code`、`invite.poster`、`steps`、`caveats`、`verification.method`、`verification.verifyUrl`。其余字段由 CI 提请（→ data-contract.md §4） |
| **D12** | PR 语义 | PR 合并后 main 上生效的变化算采纳，其余算拒绝（整单关闭，或合并前在分支上改回原值）。被拒绝的那组「条目 + 字段 + 旧值 + 新值」以指纹记入拒绝名单，直到页面给出的新值再次变化才重新提 PR（→ ci-verification.md §7） |
| **D13** | AI 接入 | OpenAI 兼容接口 `POST {LLM_BASE_URL}/v1/chat/completions`；`LLM_BASE_URL` 默认 `https://100milionseek.top`，模型 `deepseek-v4.1-flash-free`，密钥名 `HMS_API_KEY`。抓取、比对、校验、提交全部由确定性脚本完成，模型只输出结构化提取结果并附原文引用（→ ci-verification.md §5） |
| **D14** | 密钥管理 | 真源是 Infisical 项目 `cyber-egg`、环境 `prod`；本机不保留 `.env`；CI 用同名 GitHub Actions Secret。本地运行核实脚本写成 `infisical run --env prod -- pnpm verify`（→ launch-runbook.md §1） |
| **D15** | 机器门禁 | `pnpm gate` = lint + format:check + typecheck + test + build，均 error 级。pre-commit 走 `scripts/githooks`（`pnpm hooks` 启用），只跑暂存文件的 lint、格式和数据校验。CI 在 PR 与 main 推送时全跑。单测 Vitest，关键路径端到端 Playwright（→ design.md §9） |
| **D16** | UI 基准 | M0 用真实技术栈做一页首页样张，中文字体出 2–3 个候选并排，桌面和手机各出截图存入 `docs/images/`。作者选定后该样张即视觉基准，后续 UI 改动对照它验收（→ ui-spec.md §13） |
| **D17** | 变更历史 | 每个条目的 `history` 数组只追加，构建期直接读文件。不在构建期读 git 历史，因为托管平台的构建环境可能是浅克隆（→ data-contract.md §8） |
| **D18** | 文档体系 | `AGENTS.md` 常驻上下文，只放硬规则和指针；专题文档按需加载；章节编号稳定，D / F 编号只追加。论证放 research.md，口径放各专项文档（→ AGENTS.md 文档索引） |
| **D19** | 核实分层 | 每个条目的 `verification.method` 取三档之一：`page`（直接抓取可读到规则）、`browser`（需无头浏览器执行脚本）、`manual`（只查链接存活，规则靠人工确认）。初始分层来自 2026-12-24 的匿名探测（F12），M0 在 GitHub runner 上复核（→ ci-verification.md §4） |
| **D20** | v1 非目标 | 不做账号、云同步、评论、关注、后端、暗色模式、多语言、AI 资讯、PWA、统计脚本、Release / CHANGELOG；不绕过风控与登录（→ requirements.md §1.3） |
| **D21** | Skill 接线 | Skill 不随仓库 vendor（单人项目的降级取舍）。`AGENTS.md` 只写触发条件与冲突裁决，不列已安装的 Skill |
| **D22** | 探测地址 | `verification.verifyUrl` 与 `invite.url` 分开存。探测默认用不带邀请参数的官方地址，避免每日请求落到作者的邀请链接上（→ data-contract.md §3） |
| **D23** | 活动有效期 | 条目有可选的 `endsAt`。到期日之后或 `status` 不是 `active` 的条目，卡片与详情页都带状态标注，打卡分母不计入（→ data-contract.md §7） |
| **D24** | 披露 | 全站页脚固定两句：「链接为邀请链接，注册后作者会获得奖励」「规则以各平台官方页面为准」。页脚署名并链接博客与仓库（→ requirements.md FR-06） |
| **D25** | 中文字体 | 选定霞鹜文楷 屏幕版（`lxgw-wenkai-screen-webfont` 1.7.0，OFL）。97 个分片按 `unicode-range` 按需加载，只有常规字重，粗体由浏览器模拟。样张截图在 `docs/images/`，为视觉基准（→ ui-spec.md §4.3、design.md §5） |
