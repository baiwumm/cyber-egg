# Cyber Egg · 调研事实与依据

> 本文是「依据层」：记录结论所基于的实测事实与来源。现行口径看 [requirements.md](requirements.md) 与各专项文档，决策看 [decisions.md](decisions.md)。
> ⚠️ 本文是各时点的快照，取证日期写在每条事实里。与现行口径冲突时，以 decisions.md 编号更大的行为准；M0 复核后在此追加新的事实行，不回改旧行。
> 文中的 `E:\personal-project\…` 是作者电脑上的路径。换机器时从对应的上游仓库取同样的文件：Looseleaf 是 `https://github.com/kevintngo/looseleaf`，margin 是作者自己的仓库。

## 1. 本仓库与本机环境（F1–F2）

| # | 事实（取证日期 2026-12-24） | 落点 |
| --- | --- | --- |
| F1 | `baiwumm/cyber-egg` 是公开仓库，默认分支 `main`，只有 LICENSE 一个提交；Actions 已启用（`allowed_actions: all`）；remote 走 SSH。本机 `gh` 已登录，token scope 为 `repo`、`gist`、`read:org`、`admin:public_key`，没有 `workflow` | 公开仓库的标准 runner 分钟数免费；推送含 `.github/workflows` 的提交要走 SSH（→ toolchain-quirks.md） |
| F2 | 本机 Windows 10.0.26300，Git Bash；Node v24.15.0、pnpm 12.11.2、npm 11.12.1；npm registry 为 `https://registry.npmmirror.com/` | Node 24 与 CI 一致；版本查询结果都来自该镜像（F16） |

## 2. 内容源：博客文章（F3–F4）

| # | 事实（文章发布于 2026-12-22，数据截至同日） | 落点 |
| --- | --- | --- |
| F3 | 文章《AI 平台积分盘点：签到、邀请奖励能领多少》整理了 21 个入口、19 个产品（Qoder、WorkBuddy 各有国内版和国际版），分三类：编程与模型 6 个、办公与通用 Agent 11 个、云与基础设施 4 个。15 个入口有每日签到，19 个有邀请信息（MiniMax Code 与豆包工作没有找到邀请活动），7 个平台有邀请海报 | 21 条初始数据（→ data-contract.md §11）；打卡分母 15 |
| F3a | 文章标明「待核实」或「没查到」的 5 处：Trae 国内版、QuWork、WorkBuddy 国际版的邀请人奖励；AutoClaw 的单笔金额；Loomy 双方积分最高 10000 | 这些值录入为 `verified: "pending"` |
| F3b | 有明确时限的规则：蚂蚁数科邀请活动「到 12 月 31 日截止」；Qoder 国内版每日 100 Credits 签到「限时，以客户端为准」；MiniMax Code 积分 30 天内有效；千问办公邀请积分 31 天有效 | `endsAt` 字段与 `limited` 标签（D23） |
| F3c | WPS 灵犀邀请人奖励的上限在 F13 里只取到半句（「普通邀请人最多可获得20位…」）。模型转述的完整说法见 F15b | 录入时由作者决定 `invite.inviter.detail` 怎么写 |
| F4 | 7 张海报合计约 1.27 MB：智谱 560×666 PNG；Qoder 国内版与国际版各 1176×1500 PNG；WorkBuddy 国内版 750×1110 PNG；WPS 灵犀 887×1774 JPEG；商汤小浣熊 1254×1254 PNG（约 553 KB）；DCS Cloud 1260×2007 PNG（约 418 KB） | 两张超过 400 KB 的海报入库前压缩（→ ui-spec.md §10） |

## 3. Looseleaf（F5–F9）

取证对象是本地克隆 `E:\personal-project\looseleaf`，commit `4bdb647`（2026-11-01）。上游仓库 `kevintngo/looseleaf`，站点 `https://kevintngo.github.io/looseleaf/`。

| # | 事实 | 落点 |
| --- | --- | --- |
| F5 | 版本 0.1.0，MIT，886 star。123 个组件，注册表共 213 项（含 lib、字体、主题等非 UI 项）。依赖 React ^19.3、Tailwind ^4.3.3、`radix-ui`。通过 shadcn 注册表安装：`components.json` 加一行 `@looseleaf`，然后 `npx shadcn@latest add @looseleaf/<name>`，组件源码落在使用方仓库 | D3；组件源码属于本仓库代码（→ design.md §6） |
| F6 | 自带字体只有 `KevinSans-Regular.woff2`、`KevinSans-Bold.woff2`，等宽字体是 `@fontsource/ibm-plex-mono`。四个字体令牌：`--font-hand`、`--font-script`、`--font-type`、`--font-mono`，前三个的回退栈是 `"Kevin Sans Hand", "Kevin Sans", "Bradley Hand", cursive`。仓库里没有任何 CJK 字体文件。同一个 Kevin Sans 按角色注册三份：Hand 的 `size-adjust` 为 88%，Script 约 75%，Type 的数字等宽 | 中文必须另配 webfont（→ ui-spec.md §4） |
| F7 | 没有暗色模式。`looseleaf.css` 写死 `color-scheme: light`；getting-started 文档原文「The Notebook theme is a light theme: there is no `.dark` block yet」；theming 文档称暗色「It is not started」 | D20 |
| F8 | 运行约束（来自 getting-started 的问题排查节）：`InkProvider` 在根布局挂一次，绘制在浏览器里测量，服务端和首屏先显示铅笔轮廓；纸纹是 `data:` 图片和内联 `<style>` 块（依赖 React 19），`InkProvider` 默认带纹理定义，约 100 KB HTML；`Tooltip` 需要根上挂一次 `TooltipProvider`；`toast()` 需要挂一次 `<Toaster />`；绘制种子来自 `useId()` 或 `seed` 属性，用 `Math.random()` 或时间做种子会导致 hydration 不一致；`<svg>` 放进 `table` / `tbody` / `tr` 无效，表格要用它的 `Table`；数百个控件的页面会变重，建议 `density="calm"`；CSP 需要放行 `img-src data:` 与内联样式，服务端渲染时还要 `style-src-attr 'unsafe-inline'` | design.md §6、§11；toolchain-quirks.md |
| F9 | 关键令牌原值：桌面 `--ll-desk #a8c8bb`、纸面 `--ll-paper #f8f5ee`、卡片 `--ll-card #fbf6e9`、墨色 `--ll-ink #2a2420`、主色 `--ll-marker #df6b3c`、荧光笔 `--ll-hi #f8dc4c`、焦点环与链接 `#2c4f9e`、红 `#c2412d`、绿 `#3b7a4b`、描边 `--ll-pencil-mark #8e887f`；圆角 `--radius 3px`；点击区 `--ll-hit 40px`（compact 32、calm 28）。三档密度由 `<html data-density>` 控制，动效强度由 `--ll-motion` 控制 | ui-spec.md §3 |
| F9a | 适合本项目的组件及其行为（来自注册表描述与源码）：`Avatar` 没有图片时，底色按名字哈希从 8 种文具色里选（`avatar-ink.ts` 的 `avatarTone()`）；默认显示的字由 `initials()` 取「首词第一个字 + 末词第一个字」并大写，「Qoder 国内版」会得到「Q国」；显示的字可以通过 `AvatarFallback` 的 `children` 显式指定。`Progress` 是铅笔排线再用马克笔涂满；`Checkbox` 勾选后用实心马克笔写勾；`Empty` 可用铅笔头吉祥物 Stubby；`Table` 的格线用 CSS 画，一百行也不增加绘制；`Badge` 承载状态时必须带文字 | ui-spec.md §7、§8 |
| F9b | 可访问性与动效：站点首页自述 123 个组件都经过 axe 检查，并保证 24 px 点击目标、减少动态效果与强制色彩模式；accessibility 文档列出「每个可聚焦部分有可见的焦点标记」「纸面上正文对比度 AAA，其余文字对至少 AA」。`looseleaf.css` 第 1117 行起有 `@media (prefers-reduced-motion: reduce)`，把 `--ll-motion` 与 `--ll-jitter-k` 置 0，并把动画与过渡时长压到 0.01ms | ui-spec.md §3.3、§11 |
| F9c | `Stamp` 的文字取自内置字形表（`src/lib/ink/art/glyphs.ts` 的 `GLYPHS_HAND`），覆盖数字 0 到 9、大写字母 A 到 Z 和 `! ? . , : ' - + = / % # * & ( )`，没有汉字 | ui-spec.md §8、§9.2：中文标记用 `Badge` |

## 4. EdgeOne Makers（F10）

取证对象是本机安装的 `edgeone-makers-tools` skill v2.5.0 及其参考文档。

| # | 事实 | 落点 |
| --- | --- | --- |
| F10 | Next.js 13 到 16 受支持，官方推荐 15（脚手架写法 `create-next-app@15`）；builder 直接处理 Next.js，不需要 adapter；默认构建命令 `npm run build`、输出目录 `.next`；文档写明「Static export follows a separate build path」；`makers dev` 的预览代理下跨页导航要用 `<a>` 而不是 `next/link`（只影响预览）；部署方式是 Git 仓库集成，或用 `makers deploy --json`，CI 里用 `EDGEONE_PAGES_API_TOKEN` 与 `EDGEONE_PAGES_API_REGION`；默认预览域名在国内可能受限，长期访问要绑定已备案的自定义域名 | D2、D4；静态导出的配置在 M3 首次部署时验证（→ launch-runbook.md §2） |

## 5. 作者既有仓库 margin 的约定（F11）

取证对象 `E:\personal-project\margin`（2026-12-24）。

| # | 事实 | 落点 |
| --- | --- | --- |
| F11 | 包管理 pnpm（`packageManager: pnpm@12.6.0`），Node 24，ESLint 10（`no-console` 为 error），Prettier 3（`arrowParens: avoid`、双引号、分号、`printWidth: 80`、`trailingComma: es5`、LF）。git 钩子放 `scripts/githooks`，用 `pnpm hooks` 设置 `core.hooksPath`。CI 工作流结构：`actions/checkout@v7` → `pnpm/action-setup@v6` → `actions/setup-node@v7`（Node 24，缓存 pnpm）→ `pnpm install --frozen-lockfile` → lint / format / test / build。部署是 EdgeOne Makers Git 集成，根目录有 `edgeone.json`。`AGENTS.md` 写明「每次推 main 都消耗一次部署额度」。密钥真源是 Infisical，本机不保留 `.env`。提交用 Conventional Commits、中文描述，AI 参与的提交按 `ai-commit-trailer` skill 加 trailer | D9、D14、D15；AGENTS.md 与 docs 的形状 |
| F11a | `margin/apps/weapp/docs/` 的文档组：`requirements.md`（主文档，G 编号目标、章节号引用）、`design.md`、`decisions.md`（D 编号，只追加不改旧行）、`research.md`（F 编号事实，快照）、`toolchain-quirks.md`（症状 → 判据与处置 → 出处的索引，不复制论证）、`api-contract.md` | 本项目文档组的形状（D18） |

## 6. 21 个入口的匿名探测（F12–F13）

取证方法：2026-12-24 从作者本机（国内网络）用 `curl` 访问文章里的链接，带桌面浏览器 User-Agent，跟随跳转，不执行脚本、未登录。统计原始 HTML 大小、可见文本，以及在可见文本里能否找到规则原文。**这不是 GitHub runner 的视角**，海外可达性未测（F14）。

| # | 事实 | 落点 |
| --- | --- | --- |
| F12 | 21 个入口全部返回 HTTP 200。服务端直接输出规则全文的 4 个：PhanthyWork、WPS 灵犀、商汤小浣熊、TArk 元舟。输出一部分的 2 个：百度搭子（「每日双端签到可领500积分」）、有道龙虾（见 F13）。其余 15 个的原始 HTML 是前端渲染的空壳，或规则只存在于脚本数据里（明细见下表） | 核实分层 `page` / `browser` / `manual` 的初始划分（D19） |

| 入口 | 原始 HTML | 可见文本里的规则 |
| --- | --- | --- |
| 智谱开放平台 | 6.2 KB，`id="app"` 空壳 | 无 |
| Trae 国内版 | 50 KB，`id="root"` | 无，「邀请」「积分」只出现在脚本里 |
| Qoder 国内版 / 国际版 | 8.5 KB / 7.9 KB，空壳 | 无 |
| MiniMax Code | 593 KB，约 4.8 万个汉字在脚本内 | 可见文本仅 112 字符 |
| PhanthyWork | 41 KB，服务端直出 | 有：「额外获得 3,000 邀请奖励积分」 |
| WorkBuddy 国内版 / 国际版 | 8.5 KB / 8.1 KB，空壳 | 无 |
| 千问办公 | 46 KB，`id="root"` | 无，可见文本 520 字符 |
| QuWork | 4.2 KB，空壳 | 无 |
| 百度搭子 | 230 KB，`id="root"` | 部分：「每日双端签到可领500积分」 |
| WPS 灵犀 | 20 KB，`id="app"` | 有：「受邀好友可领200智点，邀请人可领500智点」 |
| 商汤小浣熊 | 119 KB，服务端直出 | 有：「注册即领 3000 积分」「最高可领 12000 积分」 |
| 豆包工作 | 60 KB，`id="root"` | 无 |
| 有道龙虾 | 132 KB，`id="app"` | 部分：「新用户 ¥0.01 领 1000积分」 |
| AutoClaw 龙虾 | 24 KB，`id="root"` | 无 |
| Loomy | 188 KB | 无，可见文本 2057 字符 |
| 蚂蚁数科 / MOI / DCS Cloud | 1.5 KB / 0.6 KB / 3.5 KB，空壳 | 无 |
| TArk 元舟 | 284 KB，服务端直出 | 有：「邀请好友，双方各领¥10.00额度」；签到规则不在可见文本里 |

| # | 事实 | 落点 |
| --- | --- | --- |
| F13 | 探测顺带读到两处文章里没有的信息。WPS 灵犀活动页规则原文：「受邀好友可领200智点，邀请人可领500智点」「仅成功兑换、未发起【专家模式·本地】对话的，双方均不发放奖励」「普通邀请人最多可获得20位…」（后半句未取到）。有道龙虾官网首页写的是「新用户 ¥0.01 领 1000积分」，与文章里的「填邀请码得 300 积分新人礼包」不是同一个活动 | 每日核实的价值所在；M0 录入时决定是否补充进 `caveats` |

## 7. GitHub Actions 与模型接口（F14–F15）

| # | 事实 | 落点 |
| --- | --- | --- |
| F14 | 公开仓库的标准 GitHub 托管 runner 分钟数免费。`schedule` 按 UTC 解释，整点容易延迟，这是通用经验，不是本仓实测。托管 runner 在海外，本仓尚未实测它访问国内站点的可达性 | M0 在 runner 上实测（→ ci-verification.md §14） |
| F15 | 作者提供的调用样例：`POST https://100milionseek.top/v1/chat/completions`，请求头 `Authorization: Bearer $HMS_API_KEY`，`model` 为 `deepseek-v4.1-flash-free`，`stream: true` | D13 |
| F15a | 2026-12-24 在作者本机用真实密钥实测（国内网络）。非流式请求返回 200，响应 4.2 到 4.7 秒；`response_format: { "type": "json_object" }` 可用，返回合法 JSON；两个请求并发时都返回 200，其中一个 4.5 秒、另一个排队到 20.6 秒；用 WPS 灵犀活动页的文本做结构化提取，耗时 16.2 秒，输出 1306 个 token，`invite.newUser` 与 `invite.inviter` 两条结论的引文都逐字出现在页面文本里，`checkin` 被判为页面不可见。没有测的：更高并发、限流阈值、海外网络的可达性 | ci-verification.md §5.1 的超时与并发取值；§14 第 2、3 项的本机结论 |
| F15b | 模型在 F15a 那次提取的 `notes` 里补全了活动页的规则：「普通邀请人最多可获得20位符合条件好友带来的基础邀请奖励，合计最多10,000智点」。这句是模型转述，作者审核前不当作已核实的数据 | 首次核实时会作为变化或备注提出，由作者决定是否写进 `caveats` |

## 8. npm 包与字体（F16）

取证日期 2026-12-24，registry 为 npmmirror。版本号是当天的最新值，M0 落地时以 lockfile 为准。

| # | 事实 | 落点 |
| --- | --- | --- |
| F16 | 版本：`next@15` 15.5.31、`react` 19.3.1、`tailwindcss` 4.3.5、`zod` 4.6.7、`vitest` 5.1.2、`@playwright/test` 1.66.1、`qrcode.react` 4.2.0、`radix-ui` 1.9.1、`sonner` 2.0.8、`eslint` 10.17.0、`prettier` 3.10.3、`tsx` 4.23.16。`typescript` 最新已是 7.1.2，它与 Next 15 的兼容性没有验证；ESLint 10 与 `eslint-config-next` 的兼容性同样没有验证 | design.md §1 的工具链矩阵，M0 逐项验证 |
| F16a | 可用的中文字体包：`lxgw-wenkai-screen-webfont` 1.7.0（霞鹜文楷屏幕版，分片，解包 19.7 MB）、`lxgw-wenkai-webfont` 1.7.0（29.9 MB）、`lxgw-wenkai-lite-webfont` 1.7.0（26.4 MB），三个包的 license 字段为 MIT；`@fontsource/zcool-kuaile` 5.3.1（OFL，4.2 MB）；`@fontsource/ma-shan-zheng` 5.3.2（OFL，13.5 MB）；`cn-font-split` 8.0.0（Apache-2.0，可自行子集化）。分片包的解包体积不等于下载体积，页面只拉用到的分片 | ui-spec.md §4 的候选 |

## 9. 域名（F17）

| # | 事实 | 落点 |
| --- | --- | --- |
| F17 | `baiwumm.com` 已在腾讯云完成备案（作者 2026-12-24 确认），计划使用子域名 `egg.baiwumm.com`。博客站点是 `https://www.baiwumm.com`（margin 仓库的 `SITE.website`） | D4、D24；launch-runbook.md §2 |

## 10. 首页样张实测（F18–F20）

取证日期 2026-12-24。样张工程在 `E:\personal-project\cyber-egg-sample`（临时目录，不入库），截图在 `docs/images/home-sample-*.jpg`。

| # | 事实 | 落点 |
| --- | --- | --- |
| F18 | Looseleaf 接入的四个实测结论。① `create-next-app@15.5.31` 默认装 React 19.1.0，低于 Looseleaf 声明的 `^19.3`，要手动升到 19.3.1。② 脚手架的 `tsconfig.json` 编译目标是 `ES2017`，Looseleaf 的 `src/lib/ink/paper/faces.ts` 用了正则 `s` 标志，类型检查报错，改成 `ES2018` 后通过。③ shadcn CLI 4.24.1 不接受 `file://` 形式的注册表地址（报 `not implemented... yet`）。④ 注册表条目 `looseleaf-theme.json` 的 `css` 字段不含基础调色板：`:root` 下没有 `--ll-desk`、`--ll-paper`、`--ll-ink`、`--ll-marker`，这些也不在它的 `cssVars` 里。只用注册表的 `css` 拼出的样式表会让页面变成白底，取不到颜色的地方回退成黑色实心块。改用本地克隆里的原版 `src/styles/looseleaf.css` 后显示正常 | design.md §1.1、§6.1 |
| F18a | `@theme inline` 会把令牌值内联进工具类：`--font-hand` 的值原样出现在 `.font-hand { font-family: … }` 里。在它之后覆盖 `--font-hand` 不起作用。把样式表里的令牌改成 `var(--ce-font-hand)` 这样的间接引用后，`.font-hand` 变成 `font-family: var(--ce-font-hand)`，才可以切换 | design.md §5 |
| F18b | 直接 `@import` 中文字体 npm 包里的 CSS 行不通：那些 CSS 用相对路径指向包内的字体文件，构建产物里只有 `@font-face` 声明，没有一个字体文件。可行的做法是把字体文件复制到 `public/fonts/`，把 `@font-face` CSS 复制到 `src/app/fonts/` 并把路径改成 `/fonts/…` | design.md §5 |
| F19 | 两个中文字体包的形态。霞鹜文楷屏幕版（`lxgw-wenkai-screen-webfont` 1.7.0）：`lxgwwenkaiscreen.css` 含 97 个分片声明，每个分片按 `unicode-range` 划定字符范围，页面只下载用到的分片，磁盘上合计约 4.9 MB；只有常规字重，粗体由浏览器模拟。包内附带 OFL.txt，而 npm 元数据写的许可证是 MIT，以包内文件为准。站酷快乐体（`@fontsource/zcool-kuaile` 5.3.1）：简体中文是一个完整文件，约 1.5 MB，没有分片；只有 400 一个字重，粗体由浏览器模拟 | ui-spec.md §4.3 |
| F20 | 样张构建与运行数据：静态导出成功；首页首屏 JS 448 kB（未压缩），其中共享部分 103 kB；页面加载无控制台报错。首页样张含 21 张卡片，桌面 1280px 三列、手机 390px 单列。截图用的是本机 Chrome，因为 Playwright 1.66.1 要求的浏览器版本（`chromium_headless_shell-1260`）本机没有，而下载它超过了 10 分钟 | requirements.md NFR-01 的性能基线；toolchain-quirks.md |
