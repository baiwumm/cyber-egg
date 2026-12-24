# Cyber Egg · 技术设计

> 本文是 Cyber Egg 项目 AI 协作文档之一，总纲与核心原则见根目录 [AGENTS.md](../AGENTS.md)。
> 涉及技术栈、架构、目录结构与命令；改代码、动构建或依赖前先读本文。数据接口看 [data-contract.md](data-contract.md)，核实流程看 [ci-verification.md](ci-verification.md)，视觉看 [ui-spec.md](ui-spec.md)。
> ⚠️ 仓库内尚无代码，§3、§7、§8 是规划。脚手架落地后以实际文件为准，并回写本文。

## 1. 技术栈

| 层 | 选型 | 依据 |
| --- | --- | --- |
| 框架 | Next.js 15（15.5.x），App Router，`output: 'export'` | EdgeOne 官方推荐 15（research.md F10）；D2 |
| UI | React 19.3、Tailwind CSS v4（4.3.x）、TypeScript strict | Looseleaf 的版本要求（F5） |
| 组件 | Looseleaf，源码拷入 `src/components/ui/` | D3 |
| 数据校验 | Zod 4 | data-contract.md §9 |
| 二维码 | `qrcode.react`，构建期生成 SVG | ui-spec.md §10 |
| 包管理 / 运行时 | pnpm 12、Node 24 | 与 margin 和 EdgeOne 构建环境一致（F11） |
| 代码质量 | ESLint 10、Prettier 3（配置沿用 margin）、Vitest 5、Playwright 1.66 | D15 |
| 脚本 | `tsx` 直接运行 TypeScript | 核实脚本与站点共用 schema |
| 托管 | EdgeOne Makers，Git 仓库集成 | D4 |

版本号取自 2026-12-24 的 npmmirror（F16），落地时以 lockfile 为准。

### 1.1 工具链验证结果

2026-12-24 在首页样张上实测（research.md F18）。样张环境：Next 15.5.31、React 19.3.1、Tailwind 4.3.5、TypeScript 5.9.3、ESLint 9.39.4、pnpm 12.11.2、Node 24.15。

| 组合 | 结论 | 依据 |
| --- | --- | --- |
| TypeScript 5.9 与 Next 15.5 | 可用。编译目标要设为 `ES2018` 以上 | 脚手架默认 `ES2017`，Looseleaf 用了正则的 `s` 标志，类型检查报错；改成 `ES2018` 后通过 |
| TypeScript 7.1 与 Next 15.5 | 没有测，不采用 | 脚手架自带 5.9，没有理由换到未验证的大版本 |
| ESLint 9 与 `eslint-config-next` 15.5 | 可用，只产生警告 | Looseleaf 自带的 `src/lib/ink/` 里有 3 条 `react-hooks/exhaustive-deps` 警告，不阻断构建。margin 用的 ESLint 10 与它的兼容性没有测 |
| React 19.3.1 与 Looseleaf | 可用 | `create-next-app@15.5.31` 默认装 React 19.1.0，低于 Looseleaf 声明的 `^19.3`，要手动升到 19.3.1 |
| Looseleaf 的内联样式与静态导出 | 可用 | `output: "export"` 构建通过，桌面底色、纸纹、手绘线条在静态产物的截图里都正常 |
| `create-next-app` 的默认布局 | 要改 | 默认布局用 `next/font/google` 加载 Geist 字体，构建时联网取字体。去掉之后构建才稳定 |
| EdgeOne 构建环境读取 `packageManager` 字段 | 没有测 | M3 首次部署时确认 |

## 2. 架构与数据流

```mermaid
flowchart TB
  subgraph P["作者 / CI"]
    P1["人工提交<br/>data/platforms/*.json"]
    P2["verify.yml<br/>PR 或周快照"]
  end
  subgraph B["构建期（pnpm build）"]
    B1["validate<br/>V1–V5、V7"]
    B2["getPlatforms()<br/>读 data/"]
    B3["静态页面<br/>首页 · 详情 ×21 · 关于"]
  end
  subgraph R["运行时（浏览器）"]
    R1["筛选状态<br/>URL search params"]
    R2["打卡记录<br/>localStorage"]
  end
  P1 --> B1 --> B2 --> B3 --> R
  P2 --> P1
```

- 内容在构建期定死：页面是 Server Component，`getPlatforms()` 读 `data/`、校验、返回纯数据，再以 props 传给各组件。
- 运行时状态只有两处，都在浏览器里：筛选条件（URL）和打卡记录（localStorage）。
- 核实脚本 `scripts/verify/` 与站点共用 `src/lib/schema.ts` 和归一化函数，避免两处口径不一致。

## 3. 目录结构（规划）

```
AGENTS.md
data/
  platforms/<slug>.json     # 一条入口一个文件
  _template.json            # 新建条目的模板
  categories.json           # 分类顺序与显示名
  verification.json         # CI 周快照
docs/
public/
  fonts/                    # 中文字体分片（wenkai/ 或 zcool/），由构建脚本从 npm 包复制
  posters/                  # 邀请海报（压缩后）
scripts/
  githooks/pre-commit       # 快子集门禁（pnpm hooks 启用）
  serve-out.mjs             # 端到端测试用的极简静态服务器
  verify/                   # 核实脚本：fetch / extract / validate / propose / state / report
src/
  app/
    layout.tsx              # <html lang="zh-CN">、Providers、页脚披露
    providers.tsx           # InkProvider + TooltipProvider + Toaster，各挂一次
    page.tsx                # 首页卡片墙
    globals.css             # 两行：引入 looseleaf.css 与 fonts.css
    fonts.css               # 中文字体候选与 --ce-font-* 字体栈（design.md §5）
    fonts/                  # 中文字体的 @font-face 声明（指向 /fonts/ 下的文件）
    about/page.tsx          # 关于页
    p/[slug]/page.tsx       # 详情页（generateStaticParams）
    not-found.tsx
  components/
    ui/                     # Looseleaf 组件，由 shadcn CLI 落盘
    platform/               # PlatformCard、RewardLine、VerifyMark、CheckinToggle、QrCode、PosterFrame
    filters/                # FilterBar、SortSelect、SearchInput、TodayProgress
  lib/
    schema.ts               # Zod schema（data-contract.md §3），站点与脚本共用
    data.ts                 # 构建期读取与校验
    format.ts               # 奖励文案、归一化（data-contract.md §5）
    verification.ts         # 核实标记推导（data-contract.md §7.3）
    checkin.ts              # 打卡存储与连签计算
    filters.ts              # 筛选、排序、搜索的纯函数
    requirements.ts         # 门槛标签显示名
    ink/                     # Looseleaf 的绘制引擎（recipes、art、react 绑定），随主题落盘
  styles/
    looseleaf.css           # Looseleaf 原版样式表（复制来的），只改过三个字体令牌
    fonts.css               # Kevin Sans 与 IBM Plex Mono 的声明（复制来的）
    fonts/                  # KevinSans-Regular.woff2、KevinSans-Bold.woff2
next.config.ts              # output: 'export'、trailingSlash、images
components.json             # shadcn 配置，含 @looseleaf 注册表
edgeone.json                # EdgeOne 构建输出目录与响应头
playwright.config.ts
vitest.config.ts
tests/
  unit/                     # Vitest
  e2e/                      # Playwright
```

## 4. 渲染模型

### 4.1 静态导出

`next.config.ts` 的三项：`output: 'export'`、`trailingSlash: true`（产物为 `p/<slug>/index.html`，与 margin 的带尾斜杠口径一致）、`images.unoptimized: true`（静态导出不带图片优化服务）。产物目录是 `out/`。

### 4.2 服务端与客户端的分工

| 位置 | 组件 | 原因 |
| --- | --- | --- |
| Server Component | 页面、卡片主体、奖励文案、详情页、关于页 | 内容在构建期确定，不需要客户端状态 |
| Client Component | 复制按钮、二维码放大、打卡勾选、筛选栏、今日进度 | 需要浏览器 API 或用户交互 |

Looseleaf 的组件本身是 `"use client"`，页面把它们当普通组件传 props 即可，构建期照常预渲染（F8）。

### 4.3 运行时状态

打卡（FR-04，D7）：

- 存储：localStorage 键 `cyber-egg:checkin:v1`，值是 `{ "<slug>": ["2026-12-24", …] }`，日期按浏览器本地时区。
- 读写只经 `useCheckin()` 一个 hook。它提供 `isChecked(slug)`、`toggle(slug)`、`streak(slug)`、`todayProgress()`。
- 首次渲染（服务端与水合）固定为「未打卡」，挂载后读存储再更新，避免水合不一致。今日进度与连签数字同样在挂载后出现，挂载前显示占位。
- 存储不可用（隐私模式、禁用）时退化为内存状态，页面顶部给一条可关闭的提示。
- 清除入口在关于页，二次确认后删除整个键。

筛选（FR-02）：条件是 URL 查询参数，`useSearchParams` 所在的组件必须包在 `<Suspense>` 里，否则静态导出的构建会报 `missing-suspense-with-csr-bailout`。参数名见 ui-spec.md §10。

活动到期（D23）：构建期按构建日期算一次，挂载后按读者本地日期重算。

## 5. 字体方案

Looseleaf 只带拉丁字体（F6），本站正文是中文，需要三种来源各管一段。

| 角色 | 字体 | 来源 | 覆盖 |
| --- | --- | --- | --- |
| 拉丁字母与数字 | Kevin Sans，按 Hand / Script / Type 三个角色注册 | 从 Looseleaf 仓库的 `public/fonts/` 复制两个 woff2，按它自带的 `kevin-sans.css` 注册（MIT）。作者本机有一份克隆在 `E:\personal-project\looseleaf`，换机器从上游 `https://github.com/kevintngo/looseleaf` 取 | 拉丁字母、数字、标点 |
| 等宽 | IBM Plex Mono | `@fontsource/ibm-plex-mono` | 邀请码等需要等宽的内容 |
| 中文 | 候选见 ui-spec.md §4，首选 `lxgw-wenkai-screen-webfont` | npm 包，分片随构建产物自托管 | 汉字 |

字体栈的写法：把 Looseleaf 默认字体栈里的 `"Bradley Hand", cursive` 换成中文字体和系统无衬线字体，例如 `"Kevin Sans Hand", "Kevin Sans", "LXGW WenKai Screen", "PingFang SC", "Microsoft YaHei", sans-serif`。原因是通用族 `cursive` 在不同系统上落到不同字体，中文显示会不可控。

**字体栈必须改在 Looseleaf 样式表的 `@theme inline` 块里，不能在别处覆盖变量**（research.md F18）。`@theme inline` 会把令牌的值原样展开进工具类：`--font-hand` 定义成什么，`.font-hand` 这个类里就是什么字面量。在它之后再写一句 `--font-hand: …`，`.font-hand` 仍然是原来的字体栈。跑通的做法是把样式表里的三个令牌改成间接引用：

```css
/* src/styles/looseleaf.css 的 @theme inline 块内 */
--font-hand: var(--ce-font-hand);
--font-script: var(--ce-font-script);
--font-type: var(--ce-font-type);
```

```css
/* src/app/fonts.css */
:root,
[data-font="wenkai"] {
  --cjk: "LXGW WenKai Screen", "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", sans-serif;
}
:root,
[data-font] {
  --ce-font-hand: "Kevin Sans Hand", "Kevin Sans", var(--cjk);
  --ce-font-script: "Kevin Sans Script", "Kevin Sans", var(--cjk);
  --ce-font-type: "Kevin Sans Type", "Kevin Sans", var(--cjk);
}
```

三条规则：

- 数字始终由 Kevin Sans 渲染，它在栈里排在中文之前，数字等宽靠它的 Type 角色与 `ll-num`。
- 中文字体的 `@font-face` CSS 放在 `src/app/fonts/` 下由构建工具处理，字体文件放在 `public/fonts/` 并用绝对路径 `/fonts/…` 引用。不要直接 `@import` npm 包里的 CSS：那些 CSS 用相对路径指向包内的字体文件，构建工具不会把它们复制进产物，声明还在、文件却加载不到（F18）。
- 中文字体与 Kevin Sans 的视觉大小对齐（`size-adjust` 等）在字体选定后再调，数值写进 ui-spec.md §4.4。
- 中文分片靠 `unicode-range` 按需加载，不做预加载。预加载的只有 Kevin Sans 的两个字重。

字体全部自托管，不从 github.io 或任何第三方 CDN 拉（D3、F6）。

## 6. Looseleaf 接入

### 6.1 安装

分两步，两步的做法不同（research.md F18）：

**组件**用 shadcn CLI 从注册表安装。注册表在 github.io 上，国内访问不稳，所以从本地克隆建一份本地副本，把 `components.json` 的命名空间指向它。注意 shadcn CLI 4.24 不接受 `file://` 形式的地址，本地副本要改用 CLI 支持的方式提供（例如用 `python -m http.server` 起一个本地静态服务，命名空间写成 `http://127.0.0.1:<端口>/{name}.json`）。M1 搭脚手架时确认这一步。

```json
{ "registries": { "@looseleaf": "http://127.0.0.1:4873/{name}.json" } }
```

```bash
npx shadcn@4.24.1 add @looseleaf/card @looseleaf/badge @looseleaf/avatar …
```

**主题样式表**直接从本地克隆复制原版文件，不从注册表的 `css` 字段拼：

```text
looseleaf/src/styles/looseleaf.css   → src/styles/looseleaf.css
looseleaf/src/styles/fonts.css       → src/styles/fonts.css
looseleaf/src/styles/fonts/*.woff2   → src/styles/fonts/
```

原因：注册表条目的 `css` 字段只收录了可覆盖的那部分规则，不含基础调色板（`--ll-desk`、`--ll-paper`、`--ll-ink`、`--ll-marker` 等）。只靠它拼出来的样式表里这些变量没有定义，页面是白底，所有取颜色的地方都回退成黑色实心块（F18）。

`src/app/globals.css` 只需两行：

```css
@import "../styles/looseleaf.css"; /* 内部已导入 tailwindcss、tw-animate-css 和字体声明 */
@import "./fonts.css";             /* 中文字体与字体栈，见 §5 */
```

### 6.2 根接线

```tsx
// app/providers.tsx
"use client"
import { InkProvider } from "@/lib/ink/react"
import { TooltipProvider } from "@/components/ui/tooltip"
import { Toaster } from "@/components/ui/sonner"

export function Providers({ children }: { children: React.ReactNode }) {
  return (
    <InkProvider>
      <TooltipProvider>{children}</TooltipProvider>
      <Toaster />
    </InkProvider>
  )
}
```

`app/layout.tsx` 写 `<html lang="zh-CN" data-density="comfortable">`。密度取 `comfortable`，动效跟随系统「减少动态效果」设置。

### 6.3 约束

- `InkProvider`、`TooltipProvider`、`Toaster` 各挂一次，都在 `Providers` 里（F8）。
- 主题令牌的调整只写在 `globals.css` 引入的 `fonts.css` 里（字体栈），或在 `src/styles/looseleaf.css` 的 `:root` 处改 `--ll-*`；`src/lib/ink/` 是绘制引擎，不改。
- 卡片用平切边（`cut`）。撕边、毛边需要浏览器测量或 `patterns`，21 张卡片的首页不值得为此付出首屏成本（F8）。详情页的海报可以用。
- 种子只用 `seed` 属性传稳定字符串（如 slug），保证服务端与客户端画得一样。
- 表格一律用它的 `Table`，自己不往 `tr` 里塞 `<svg>`。
- 安装进来的组件属于本仓库代码。修改前先读 ui-spec.md §12，理由写进提交说明。

## 7. 命令（规划）

| 任务 | 命令 |
| --- | --- |
| 安装 | `pnpm install` |
| 开发 | `pnpm dev` |
| 构建 | `pnpm build`（先跑 `validate`，再 `next build`） |
| 本地预览产物 | `pnpm preview`（`node scripts/serve-out.mjs`） |
| Lint | `pnpm lint` |
| 类型检查 | `pnpm typecheck` |
| 格式化 / 检查 | `pnpm format` / `pnpm format:check`（只对改动文件执行） |
| 单元测试 | `pnpm test` |
| 端到端测试 | `pnpm test:e2e` |
| 数据校验 | `pnpm validate`；带基准的 `pnpm validate:diff --base main` |
| 全部门禁 | `pnpm gate` = lint → format:check → typecheck → test → build |
| 核实脚本 | `pnpm verify`（本地用法见 ci-verification.md §12） |
| 启用 git 钩子 | `pnpm hooks`（克隆后执行一次） |

## 8. 依赖清单（待作者批准）

按 AGENTS.md 的修改原则，新增依赖先列明再安装。下表是 M1 预计引入的全部依赖。

| 依赖 | 用途 | 类别 |
| --- | --- | --- |
| `next`、`react`、`react-dom`、`typescript` | 框架 | 运行时 / 开发 |
| `tailwindcss`、`@tailwindcss/postcss` | 样式 | 运行时 |
| `radix-ui`、`class-variance-authority`、`clsx`、`tailwind-merge`、`lucide-react`、`sonner`、`tw-animate-css` | Looseleaf 组件的依赖 | 运行时 |
| `@fontsource/ibm-plex-mono` | 等宽字体 | 运行时 |
| `lxgw-wenkai-screen-webfont`（或 M0 选定的中文字体包） | 中文字体 | 运行时 |
| `zod` | 数据校验 | 运行时 |
| `qrcode.react` | 二维码 SVG | 运行时 |
| `eslint`、`eslint-config-next` 及所需插件 | Lint | 开发 |
| `prettier`、`prettier-plugin-tailwindcss` | 格式化 | 开发 |
| `vitest`、`@vitejs/plugin-react` | 单元测试 | 开发 |
| `@playwright/test` | 端到端测试 | 开发 |
| `tsx` | 运行核实脚本 | 开发 |

端到端测试用的静态服务器自己写（`scripts/serve-out.mjs`），不引入 `serve` 之类的包。

## 9. 测试与门禁

### 9.1 三层门禁（D15）

| 层 | 跑什么 | 什么时候 |
| --- | --- | --- |
| pre-commit | 暂存的 `.ts` / `.tsx` 过 ESLint 与 Prettier；暂存的 `data/**` 过 `pnpm validate` 与 `validate:diff --base HEAD` | `git commit` |
| `pnpm gate` | lint → format:check → typecheck → test → build，任一步失败即退出 | 提交前、CI |
| CI（`.github/workflows/ci.yml`） | 完整 `gate`，加 `validate:diff`（PR）与端到端测试 | PR 与 main 推送 |

三条红线都是 error 级：ESLint 的 `no-console`、TypeScript 严格模式、构建失败。

### 9.2 单元测试（Vitest）

| 模块 | 覆盖点 |
| --- | --- |
| `schema.ts`、`data.ts` | data-contract.md §9 的 V1–V8，每条至少一个用例 |
| `format.ts` | 归一化与文案格式化：三种「没有」的显示差异、带条件的奖励文案 |
| `verification.ts` | data-contract.md §7.3 推导表的每一行 |
| `checkin.ts` | 连签计算：当天已签、漏一天归 1、跨月、存储损坏时的恢复 |
| `filters.ts` | 筛选组合、三种排序、搜索大小写与别名、空结果 |
| `scripts/verify/` | ci-verification.md §13 的全部覆盖点 |

### 9.3 端到端测试（Playwright）

一条关键路径，一个 spec 文件：

1. 打开首页，卡片数等于数据条目数。
2. 按分类筛选，卡片数变化，URL 带上参数；刷新后筛选保持。
3. 搜索一个不存在的词，出现空态，点「清除筛选」回到全量。
4. 进入一个详情页，标题与数据一致。
5. 回首页勾选一个打卡，刷新后仍是已签，今日进度加 1。

测试用 `scripts/serve-out.mjs` 托管 `out/`，只装 chromium。

### 9.4 性能预算（NFR-01）

M0 用样张实测后在 requirements.md §5 填写数值。度量方法固定为：Lighthouse 移动端模拟、冷缓存、首页；记录 LCP、首屏传输的 JS（gzip）与字体字节数各三项。

## 10. 部署

| 项 | 取值 |
| --- | --- |
| 平台 | EdgeOne Makers，Git 仓库集成（margin 用的同一种方式，F11） |
| 触发 | 推送 main 自动构建；PR 不产生预览部署（M3 时确认控制台是否默认开启） |
| 构建 | `pnpm build`，Node 24，pnpm 12 |
| 输出 | `out/`。根目录 `edgeone.json` 写 `{ "outputDirectory": "out" }`。静态导出在 Makers 走单独的构建路径，这个写法在 M3 首次部署时确认（F10） |
| 域名 | `egg.baiwumm.com`，CNAME 到 EdgeOne 在控制台给出的目标，证书由平台签发 |
| 缓存 | HTML 短缓存并带 ETag；`/_next/static/` 下的内容哈希资源长缓存。M3 冒烟时核对实际响应头 |
| 消耗 | 每次推 main 用掉一次部署额度（D9） |
## 11. 安全与隐私

- 站点构建不需要任何密钥。`HMS_API_KEY` 只在核实时用到，不进前端产物。
- 读者数据只有打卡记录，存在读者自己的浏览器里。没有 cookie，没有统计脚本。
- 外链一律 `target="_blank" rel="noopener noreferrer"`。
- 内容安全策略通过 `edgeone.json` 的 `headers` 下发。Looseleaf 需要 `img-src` 放行 `data:`、样式放行内联（F8）。Next 的静态产物带内联脚本，完整指令集在 M3 冒烟时确定；下限是 `object-src 'none'`、`base-uri 'self'`、`frame-ancestors 'none'`，`img-src` 只放行 `self` 与 `data:`。
- 站点没有用户输入落到服务器，没有表单提交。
