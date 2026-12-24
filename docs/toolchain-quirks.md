# Cyber Egg · 工具链怪癖速查

> 本页是**索引**：症状 → 判据与处置 → 出处。论证与取证细节看对应的 D 行（[decisions.md](decisions.md)）或 F 行（[research.md](research.md)），本页不复制论证。
> 适用范围 = 本项目的开发与运行环境（Windows + Git Bash 本机、GitHub Actions、EdgeOne Makers、Looseleaf）。换环境先复核再信。新踩到的坑在表尾追加，写事实，不写猜测。

## 固定排查序

页面样式不对，先分清是「没安装」「没挂 Provider」还是「字体没加载」，再看组件代码。这三类占 Looseleaf 问题的大头，判据见下方第 3 到第 8 行（F8）。

## 症状速查

| 症状 / 场景 | 判据与处置 | 出处 |
| --- | --- | --- |
| 推送含 `.github/workflows/` 的提交被拒，提示 OAuth App 无权创建或更新 workflow | 本机 `gh` 的 token 没有 `workflow` scope。仓库 remote 是 SSH，用 `git push` 不受影响；要用 `gh` 操作工作流时先 `gh auth refresh -h github.com -s workflow` | F1 |
| 定时任务没有在 09:30 准点启动 | `schedule` 按 UTC 解释且整点易延迟。cron 已写成 `30 1 * * *`；需要准时跑时用手动触发 | F14、ci-verification.md §2 |
| 核实脚本在 runner 上访问国内站点超时或 403 | 托管 runner 在海外。该条目记为不可达并进待处理 Issue，不做绕过；M0 的可达性实测结论决定它是否改成 `manual` | F14、ci-verification.md §10 |
| Looseleaf 组件只显示铅笔轮廓，不出现手绘 | 绘制在浏览器里测量。依次检查：`InkProvider` 是否在根布局挂了一次；`@/lib/ink` 导入是否失败；挂载时祖先元素是否 `display: none` | F8、design.md §6.2 |
| 整页文字是浏览器默认字体 | 字体文件没有加载，或 `--font-hand` 等 `--font-type` 令牌没有在 `@theme inline` 里定义。检查 `globals.css` 的字体导入与令牌块 | F6、design.md §5 |
| 中文字和英文数字大小、重量对不上 | 中文字体没有按角色写 `size-adjust` 等覆盖。按 ui-spec.md §4.4 填写的数值注册 `@font-face` | ui-spec.md §4 |
| 控制台报 hydration mismatch | 手绘种子来自 `Math.random()` 或时间。种子只传稳定字符串，如 `seed={slug}` | F8、ui-spec.md §12 |
| 纸张纹理在本地正常，线上不显示 | 内容安全策略拦了 `data:` 图片或内联样式。`edgeone.json` 的 `headers` 里放行 `img-src data:` 与内联样式 | F8、design.md §11 |
| `toast()` 调了没有反应 | `<Toaster />` 没有挂。它和 `TooltipProvider` 一起放在 `app/providers.tsx`，各挂一次 | F8 |
| 报错 `Tooltip must be used within TooltipProvider` | 根上没有 `TooltipProvider`。同上 | F8 |
| 静态导出的构建报 `missing-suspense-with-csr-bailout` | 用了 `useSearchParams` 的组件没有包在 `<Suspense>` 里。筛选栏整体包一层 | design.md §4.3 |
| 页面挂载后卡片上的勾选状态跳变 | 设计如此：服务端与水合固定渲染「未打卡」，挂载后才读 localStorage。挂载前显示占位，不要改成在服务端读存储 | design.md §4.3 |
| 在 `makers dev` 预览里点页面链接出现 404 | 预览代理带路径前缀，`next/link` 的客户端路由绕过了它。本地开发用 `pnpm dev`，线上走 Git 集成，都不经过这个代理 | F10 |
| `next build` 报类型相关错误，代码本身没有问题 | TypeScript 7.1 与 Next 15.5 的兼容性未经验证。按 design.md §1.1 钉到 Next 官方支持的版本 | F16 |
| ESLint 装不上或 `eslint-config-next` 报 peer 冲突 | ESLint 10 与 `eslint-config-next` 的主版本要求不一致。按 design.md §1.1 处理 | F16 |
| EdgeOne 构建没有识别出 `out/` | 静态导出在 Makers 走单独的构建路径。确认 `edgeone.json` 的 `outputDirectory` 是 `out`，并看构建日志里实际执行的命令 | F10、design.md §10 |
| 每次 `git push` 后部署额度少一次 | EdgeOne 跟随 main 自动部署。核实结果按周提交就是为了这个；本地提交可以自由做，推送等作者指令 | F11、D9 |
| Git Bash 里 `cut -c` 截断含中文的输出后整段乱码 | `cut -c` 按字节切，会切断多字节字符，终端随后按 GBK 解码整段输出。读中文内容用编辑器或 `node` 脚本处理 | 本机实测 |
| `grep -E '.{0,90}…'` 报 `exceeds complexity limits` | 本机的 `grep` 是 ugrep，带范围的通配在 UTF-8 文本上会触发复杂度上限。改用固定字符串匹配（`-F`）或 `node` | 本机实测 |
| 模型接口单个请求 20 多秒才返回 | 免费模型在并发时会排队：2026-12-24 实测两个请求并发，一个 4.5 秒、一个 20.6 秒。超时设为 60 秒、并发保持 2，不要调高 | research.md F15a |
| 模型返回的引文对不上页面原文 | 多数是模型把两处原文拼接或改写了。C2 会把这条结论降为「不确定」，不改数据；在 PR 或待处理 Issue 里对照 artifact 里的页面文本人工判断 | ci-verification.md §6 |
| `Avatar` 显示「Q国」这类两个字符 | 它默认取首词第一个字加末词第一个字。把要显示的字作为 `children` 显式传给 `AvatarFallback` | research.md F9a |
| 用 `Stamp` 显示中文得到空白或缺字 | 它的字取自内置字形表，没有汉字。中文标记用 `Badge` | research.md F9c |
| Looseleaf 页面是白底，卡片、按钮都是黑色实心块 | 样式表里没有基础调色板。只用注册表条目的 `css` 拼样式表会缺 `--ll-desk`、`--ll-paper`、`--ll-ink` 等变量。改用本地克隆里的原版 `src/styles/looseleaf.css` | research.md F18 |
| 中文字体设了但不生效，`.font-hand` 里还是 `Bradley Hand, cursive` | `@theme inline` 把令牌值内联进了工具类，在它之后覆盖 `--font-hand` 无效。到 `src/styles/looseleaf.css` 的 `@theme inline` 块里把令牌改成 `var(--ce-font-hand)` 这类间接引用 | research.md F18a |
| 中文显示的是系统字体，网络面板里找不到字体文件请求 | 直接 `@import` 了 npm 包里的 CSS，它用相对路径指向包内文件，构建不会复制。把字体文件复制到 `public/fonts/`，`@font-face` CSS 放到 `src/app/fonts/` 并改用 `/fonts/…` 路径 | research.md F18b |
| `npx shadcn add` 报 `Request to file:///… failed, reason: not implemented... yet...` | shadcn CLI 4.24 不支持 `file://` 注册表地址。给本地注册表副本起一个 HTTP 服务，命名空间写 `http://127.0.0.1:<端口>/{name}.json` | research.md F18 |
| `next build` 报 `This regular expression flag is only available when targeting 'es2018' or later` | `tsconfig.json` 的编译目标是脚手架默认的 `ES2017`，Looseleaf 用了正则 `s` 标志。改成 `"target": "ES2018"` | research.md F18 |
| `next build` 在 Windows 上崩溃，退出码 `3221226505` | 样张里出现在脚手架默认布局还在的时候：它用 `next/font/google` 加载 Geist，构建时要联网取字体。本站的布局不用 `next/font/google` | research.md F18 |
| 构建通过，但 `react-hooks/exhaustive-deps` 有 3 条警告 | 来自 Looseleaf 自带的 `src/lib/ink/react/hooks.ts` 与 `provider.tsx`，不是本站代码。M1 配置 lint 时对 `src/lib/ink/**` 关掉这条规则 | research.md F18 |
| `pnpm exec playwright install chromium` 超过 10 分钟没完成 | 默认从境外地址下载。截图不依赖它：用 `chromium.launch({ executablePath })` 指向本机已装的 Chrome 或 Edge | research.md F20 |
| Git Bash 里用 heredoc 写含 `${…}` 和反引号的脚本，运行时报语法错误 | shell 会先解释这些字符。含模板字符串的脚本用编辑器写成文件，不要用 heredoc | 本机实测 |
