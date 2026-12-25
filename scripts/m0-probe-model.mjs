// M0 临时探测脚本（§14 第 2、3 项）：在 GitHub runner 上复测模型接口与端到端提取。
// 密钥只从环境变量读取，日志不打印 Authorization 头与密钥值。
// 结论回写 docs 后本脚本连同 m0-probe.yml 一起删除。
import { writeFileSync } from "node:fs";

const BASE = process.env.LLM_BASE_URL;
const MODEL = process.env.LLM_MODEL;
const KEY = process.env.HMS_API_KEY;
const UA =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36";

if (!BASE || !MODEL || !KEY) {
  console.error("缺少环境变量：需要 LLM_BASE_URL、LLM_MODEL、HMS_API_KEY");
  process.exit(1);
}

const report = { generatedAt: new Date().toISOString(), base: BASE, model: MODEL, tests: {} };

async function chat(body, timeoutMs = 60000) {
  const started = Date.now();
  try {
    const res = await fetch(`${BASE}/v1/chat/completions`, {
      method: "POST",
      headers: { Authorization: `Bearer ${KEY}`, "Content-Type": "application/json" },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(timeoutMs),
    });
    const elapsedMs = Date.now() - started;
    const data = await res.json().catch(() => null);
    const content = data && data.choices && data.choices[0] ? data.choices[0].message.content : null;
    return { status: res.status, ok: res.ok, elapsedMs, content: content ? String(content).slice(0, 300) : null, error: null };
  } catch (e) {
    return { status: null, ok: false, elapsedMs: Date.now() - started, content: null, error: String(e && e.message ? e.message : e).slice(0, 200) };
  }
}

// 第 2 项之一：非流式
report.tests.nonStream = await chat({
  model: MODEL, stream: false, temperature: 0, max_tokens: 20,
  messages: [{ role: "user", content: "只回复两个字：正常" }],
});
console.log(`[non-stream] status=${report.tests.nonStream.status} ${report.tests.nonStream.elapsedMs}ms`);

// 第 2 项之二：JSON 模式
const jsonRes = await chat({
  model: MODEL, stream: false, temperature: 0, max_tokens: 60,
  response_format: { type: "json_object" },
  messages: [{ role: "user", content: '返回一个 JSON 对象，形如 {"ok": true, "where": "json-mode"}' }],
});
jsonRes.parsedOk = (() => { try { return JSON.parse(jsonRes.content).ok === true; } catch { return false; } })();
report.tests.jsonMode = jsonRes;
console.log(`[json-mode] status=${jsonRes.status} parsedOk=${jsonRes.parsedOk} ${jsonRes.elapsedMs}ms`);

// 第 2 项之三：并发 2
const [c1, c2] = await Promise.all([
  chat({ model: MODEL, stream: false, temperature: 0, max_tokens: 10, messages: [{ role: "user", content: "只回复数字：1" }] }),
  chat({ model: MODEL, stream: false, temperature: 0, max_tokens: 10, messages: [{ role: "user", content: "只回复数字：2" }] }),
]);
report.tests.concurrent2 = { first: c1, second: c2 };
console.log(`[concurrent2] status=${c1.status}/${c2.status} ${c1.elapsedMs}ms/${c2.elapsedMs}ms`);

// 第 3 项：端到端提取（WPS 灵犀活动页）
const pageStarted = Date.now();
let pageText = null;
let pageError = null;
try {
  const res = await fetch("https://lingxi.wps.cn/activity/invite-rewards/", {
    headers: { "User-Agent": UA, "Accept-Language": "zh-CN,zh;q=0.9" },
    redirect: "follow",
    signal: AbortSignal.timeout(20000),
  });
  const html = await res.text();
  pageText = html
    .replace(/<!--[\s\S]*?-->/g, " ")
    .replace(/<(script|style|noscript|svg|template)[^>]*>[^<]*<\/\1>/gi, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/\s+/g, " ")
    .trim();
} catch (e) {
  pageError = String(e && e.message ? e.message : e).slice(0, 200);
}
report.tests.e2e = { pageFetchMs: Date.now() - pageStarted, pageError, pageTextLength: pageText ? pageText.length : 0 };

if (pageText && pageText.length > 50) {
  const record = {
    slug: "wps-lingxi",
    name: "WPS 灵犀",
    invite: {
      newUser: { amount: 200, unit: "智点", detail: "当天最高 2000 以上" },
      inviter: { amount: 500, unit: "智点" },
    },
    checkin: { amount: 100, unit: "智点" },
    status: "active",
    endsAt: null,
    requirements: ["redeem-code", "new-user-only"],
  };
  const fields = ["invite.newUser", "invite.inviter", "checkin", "status", "endsAt", "requirements"];
  const clipped = pageText.slice(0, 12000);
  const extraction = await chat({
    model: MODEL, stream: false, temperature: 0, max_tokens: 1200,
    response_format: { type: "json_object" },
    messages: [
      {
        role: "system",
        content:
          "你是数据核对员。给你一条平台的当前记录和它公开页面的文本。\n只根据页面文本判断每个字段的当前取值；页面没有写到的字段标为不可见。\n每条结论必须附上页面原文的连续片段作为依据，逐字照抄，不改写、不拼接。\n不要推测，不要使用页面之外的知识。只输出 JSON。",
      },
      {
        role: "user",
        content: `当前记录：\n${JSON.stringify(record, null, 2)}\n\n页面文本：\n${clipped}\n\n要检查的字段：${fields.join("、")}`,
      },
    ],
  });
  // C2 口径：引文去空白差异后必须是页面文本的子串
  const norm = (s) => String(s).replace(/\s+/g, "");
  let evidenceChecks = null;
  try {
    const parsed = JSON.parse(extraction.content);
    evidenceChecks = (parsed.rewards || []).map((r) => ({
      field: r.field,
      visible: r.visible,
      evidencePass: r.evidence ? norm(pageText).includes(norm(r.evidence)) : null,
      evidence: r.evidence ? String(r.evidence).slice(0, 80) : null,
    }));
  } catch {
    evidenceChecks = null;
  }
  report.tests.e2e.extraction = {
    status: extraction.status,
    elapsedMs: extraction.elapsedMs,
    parseOk: evidenceChecks !== null,
    evidenceChecks,
    rawOutputSample: extraction.content ? extraction.content.slice(0, 600) : null,
    error: extraction.error,
  };
}
console.log(`[e2e] page=${report.tests.e2e.pageTextLength}ch extraction=${report.tests.e2e.extraction ? JSON.stringify(report.tests.e2e.extraction.evidenceChecks) : "skipped"}`);

writeFileSync("m0-report-model.json", JSON.stringify(report, null, 2));
console.log("=== REPORT DONE ===");
