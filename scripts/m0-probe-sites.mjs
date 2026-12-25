// M0 临时探测脚本（§14 第 1 项）：在 GitHub runner 上对 21 个入口做
// page（纯抓取）与 browser（Playwright 渲染）两种探测，产出 method 分层依据。
// 结论回写 docs 后本脚本连同 m0-probe.yml 一起删除。
import { chromium } from "playwright";
import { writeFileSync } from "node:fs";

const UA =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36";

// 每个条目：候选探测地址（不带邀请参数的活动页在前，官网首页在后）、
// F12 里已知的规则原文片段（用于国内外对照）。
const ENTRIES = [
  { slug: "zhipu-bigmodel", name: "智谱开放平台", urls: ["https://www.bigmodel.cn/invite"], markers: ["邀请", "智谱", "Tokens"] },
  { slug: "trae-cn", name: "Trae 国内版", urls: ["https://www.trae.cn/events/code-fission/JLKJTVHJR55G"], markers: ["邀请", "积分"] },
  { slug: "qoder-cn", name: "Qoder 国内版", urls: ["https://qoder.cn/activities"], markers: ["邀请", "Credits"] },
  { slug: "qoder-intl", name: "Qoder 国际版", urls: ["https://qoder.com/activities"], markers: ["邀请", "Credits", "invite"] },
  { slug: "minimax-code", name: "MiniMax Code", urls: ["https://code.minimax.cn/"], markers: ["签到", "积分"] },
  { slug: "phanthywork", name: "PhanthyWork", urls: ["https://code.phanthy.com/", "https://code.phanthy.com/r/U2jQc2QCIWNi-e7zK3spxEwGOzXqNXH3"], markers: ["邀请", "3,000"] },
  { slug: "workbuddy-cn", name: "WorkBuddy 国内版", urls: ["https://www.workbuddy.cn/events/invite"], markers: ["邀请", "积分"] },
  { slug: "workbuddy-intl", name: "WorkBuddy 国际版", urls: ["https://workbuddy.ai/invite"], markers: ["邀请", "Credits", "invite"] },
  { slug: "qwen-work", name: "千问办公", urls: ["https://qwenwork.cn/campaign/referral/invite/U4I5KIKQ6NP5P7T24ECJL2DJ4R", "https://qwenwork.cn/"], markers: ["邀请", "积分"] },
  { slug: "quwork", name: "QuWork", urls: ["https://quwork.cn"], markers: ["邀请码", "积分"] },
  { slug: "baidu-dumate", name: "百度搭子 Dumate", urls: ["https://www.dumate.cn/"], markers: ["每日双端签到可领500积分", "签到"] },
  { slug: "wps-lingxi", name: "WPS 灵犀", urls: ["https://lingxi.wps.cn/activity/invite-rewards/"], markers: ["受邀好友可领200智点", "智点"] },
  { slug: "sensetime-raccoon", name: "商汤小浣熊", urls: ["https://xiaohuanxiong.com/events/refer"], markers: ["12000", "注册即领", "积分"] },
  { slug: "doubao-work", name: "豆包工作", urls: ["https://www.doubao.com/work"], markers: ["签到", "额度"] },
  { slug: "youdao-lobster", name: "有道龙虾 LobsterAI", urls: ["https://lobsterai.youdao.com/"], markers: ["1000积分", "积分"] },
  { slug: "autoclaw", name: "AutoClaw 龙虾", urls: ["https://autoglm.zhipuai.cn/misc/autoclaw/invite"], markers: ["邀请", "积分"] },
  { slug: "loomy", name: "Loomy", urls: ["https://loomy.xunfei.cn/"], markers: ["邀请", "积分"] },
  { slug: "antdigital-maas", name: "蚂蚁数科", urls: ["https://maas.antdigital.com/", "https://maas.antdigital.com/invite/S4L2UKGZ"], markers: ["邀请", "Credits"] },
  { slug: "moi", name: "MOI", urls: ["https://uc.moi.matrixorigin.cn/register", "https://uc.moi.matrixorigin.cn/"], markers: ["邀请", "Credit"] },
  { slug: "dcs-cloud", name: "DCS Cloud", urls: ["https://www.dcs.cloud/"], markers: ["邀请", "科研"] },
  { slug: "tark-yuanzhou", name: "TArk 元舟", urls: ["https://tarkcloud.com/zh-CN"], markers: ["双方各领", "邀请"] },
];

const KEYWORDS = ["邀请", "签到", "积分", "智点", "Credits", "额度", "好友", "新人"];
const BLOCK_MARKERS = ["captcha", "验证码", "滑动验证", "人机验证", "访问异常", "安全验证", "拒绝访问", "forbidden"];

const norm = (s) => s.replace(/\s+/g, "");
const contextAround = (text, kw, width = 30) => {
  const i = text.indexOf(kw);
  if (i < 0) return null;
  return text.slice(Math.max(0, i - width), i + kw.length + width);
};

function visibleTextFromHtml(html) {
  return html
    .replace(/<!--[\s\S]*?-->/g, " ")
    .replace(/<(script|style|noscript|svg|template)[^>]*>[^<]*<\/\1>/gi, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/gi, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function analyze(text, markers) {
  const n = norm(text);
  return {
    length: text.length,
    keywordHits: KEYWORDS.filter((k) => n.includes(norm(k))),
    markerHits: markers.filter((m) => n.includes(norm(m))),
    markerContext: markers
      .filter((m) => n.includes(norm(m)))
      .slice(0, 3)
      .map((m) => ({ marker: m, context: contextAround(text, m) })),
    blockSuspected: BLOCK_MARKERS.some((m) => n.toLowerCase().includes(m.toLowerCase())),
  };
}

async function pageProbe(url, markers) {
  const started = Date.now();
  const out = { url, ok: false, status: null, finalUrl: null, htmlBytes: null, elapsedMs: null, error: null };
  try {
    const res = await fetch(url, {
      headers: { "User-Agent": UA, "Accept-Language": "zh-CN,zh;q=0.9,en;q=0.5" },
      redirect: "follow",
      signal: AbortSignal.timeout(15000),
    });
    out.status = res.status;
    out.finalUrl = res.url;
    const html = await res.text();
    out.htmlBytes = html.length;
    out.ok = res.ok;
    const text = visibleTextFromHtml(html);
    Object.assign(out, { text: analyze(text, markers), rawTextSample: text.slice(0, 300) });
  } catch (e) {
    out.error = String(e && e.message ? e.message : e).slice(0, 200);
  }
  out.elapsedMs = Date.now() - started;
  return out;
}

async function browserProbe(ctx, entry, url, markers) {
  const started = Date.now();
  const out = { url, ok: false, status: null, finalUrl: null, title: null, elapsedMs: null, error: null };
  const page = await ctx.newPage();
  try {
    const res = await page.goto(url, { waitUntil: "load", timeout: 30000 });
    out.status = res ? res.status() : null;
    out.finalUrl = page.url();
    out.title = await page.title();
    await page.waitForTimeout(2500);
    const text = await page.evaluate(() => (document.body ? document.body.innerText : ""));
    out.ok = !out.status || out.status < 400;
    Object.assign(out, { text: analyze(text || "", markers), rawTextSample: (text || "").slice(0, 300) });
  } catch (e) {
    out.error = String(e && e.message ? e.message : e).slice(0, 200);
  }
  await page.close().catch(() => {});
  out.elapsedMs = Date.now() - started;
  return out;
}

const report = { generatedAt: new Date().toISOString(), runner: "ubuntu-latest", entries: [] };

// page 探测：两个候选地址都试，取规则信息更多的为主结论
for (const entry of ENTRIES) {
  const attempts = [];
  for (const url of entry.urls) attempts.push(await pageProbe(url, entry.markers));
  report.entries.push({ slug: entry.slug, name: entry.name, page: attempts });
  console.log(`[page] ${entry.slug}: ${attempts.map((a) => `${a.status ?? "ERR"} hits=${a.text ? a.text.markerHits.length : "-"} ${a.elapsedMs}ms`).join(" | ")}`);
}

// browser 探测：只测每个条目的第一个候选地址（活动页）
const browser = await chromium.launch({ args: ["--no-sandbox"] });
const ctx = await browser.newContext({ userAgent: UA, locale: "zh-CN", viewport: { width: 1280, height: 800 } });
for (const entry of ENTRIES) {
  const stored = report.entries.find((e) => e.slug === entry.slug);
  stored.browser = await browserProbe(ctx, entry, entry.urls[0], entry.markers);
  const b = stored.browser;
  console.log(`[browser] ${entry.slug}: ${b.status ?? "ERR"} hits=${b.text ? b.text.markerHits.length : "-"} block=${b.text ? b.text.blockSuspected : "-"} ${b.elapsedMs}ms ${b.error ? "err=" + b.error : ""}`);
}
await browser.close();

writeFileSync("m0-report-sites.json", JSON.stringify(report, null, 2));
console.log("=== REPORT DONE ===");
