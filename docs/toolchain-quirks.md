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
