// 小雛菊商店後端核心邏輯（不依賴 Netlify，方便測試）
import { createHash, randomBytes, timingSafeEqual } from "node:crypto";

// ★ 商品價格以伺服器這份為準（前台改價格時這裡也要一起改）
// 與官網、賣貨便同步：材料包、成品、小夜燈（價格以這裡為準）
export const PRODUCTS = {
  "湖中精靈": 580,
  "蜜糖多多": 580,
  "繽紛遊樂園": 499,
  "彩虹糖": 499,
  "馬卡龍聖誕樹": 499,
  "清柚微澀": 580,
  "繽紛脆脆冰": 580,
  "聖誕花花花": 580,
  "湖中精靈 2": 580,
  "抹茶奶泡": 499,
  "QQ軟糖": 499,
  "起司蛋糕": 499,
  "芒芒沙沙": 499,
  "香芋奶昔": 499,
  "紫色幻境": 499,
  "夢幻水果糖": 499,
  "草莓甜筒": 499,
  "時光隧道": 499,
  "棉花糖聖誕樹": 499,
  "抹茶拿鐵聖誕樹": 499,
  "薄荷生巧": 499,
  "馬戲團": 499,
  "湖中精靈（成品）": 980,
  "蜜糖多多（成品）": 980,
  "繽紛遊樂園（成品）": 780,
  "彩虹糖（成品）": 780,
  "馬卡龍聖誕樹（成品）": 780,
  "清柚微澀（成品）": 980,
  "繽紛脆脆冰（成品）": 980,
  "聖誕花花花（成品）": 980,
  "湖中精靈 2（成品）": 980,
  "抹茶奶泡（成品）": 780,
  "QQ軟糖（成品）": 780,
  "起司蛋糕（成品）": 780,
  "芒芒沙沙（成品）": 780,
  "香芋奶昔（成品）": 780,
  "紫色幻境（成品）": 780,
  "夢幻水果糖（成品）": 780,
  "草莓甜筒（成品）": 780,
  "時光隧道（成品）": 780,
  "棉花糖聖誕樹（成品）": 780,
  "抹茶拿鐵聖誕樹（成品）": 780,
  "薄荷生巧（成品）": 780,
  "馬戲團（成品）": 780,
  "薑餅屋小夜燈 1號": 399,
  "薑餅屋小夜燈 2號": 399,
  "薑餅屋小夜燈 3號": 399,
};
export const FREE_SHIP = Number(process.env.FREE_SHIP || 999);
export const SHIP_FEE = Number(process.env.SHIP_FEE || 60);
const GRAPH_VER = process.env.META_GRAPH_VERSION || "v26.0";

export const sha = (s) => createHash("sha256").update(s).digest("hex");
export const clean = (v, n = 200) => String(v ?? "").replace(/[\u0000-\u001f]/g, " ").trim().slice(0, n);

// 台灣手機轉成 Meta 要的格式：09xxxxxxxx → 8869xxxxxxxx
export function normPhone(p) {
  const d = String(p || "").replace(/\D/g, "");
  if (/^09\d{8}$/.test(d)) return "886" + d.slice(1);
  if (/^8869\d{8}$/.test(d)) return d;
  return "";
}

export function newOrderNo(now = new Date()) {
  const t = new Date(now.getTime() + 8 * 3600e3); // 台灣時間
  const p = (n) => String(n).padStart(2, "0");
  return "XC" + p(t.getUTCMonth() + 1) + p(t.getUTCDate()) + "-" + randomBytes(3).toString("hex").slice(0, 4).toUpperCase();
}

export function price(items) {
  const lines = [];
  for (const it of Array.isArray(items) ? items : []) {
    const name = clean(it.name, 40), q = Math.floor(Number(it.q));
    if (!(name in PRODUCTS) || !(q >= 1 && q <= 99)) continue;
    lines.push({ name, q, unit: PRODUCTS[name], sum: PRODUCTS[name] * q });
  }
  const subtotal = lines.reduce((s, l) => s + l.sum, 0);
  const fee = subtotal === 0 || subtotal >= FREE_SHIP ? 0 : SHIP_FEE;
  return { lines, subtotal, fee, total: subtotal + fee };
}

function sortKey(createdMs, no) {
  // 新的在前：用反轉時間當 key 開頭
  return String(9999999999999 - createdMs).padStart(13, "0") + "_" + no;
}

function cleanSrc(o) {
  if (!o || typeof o !== "object") return {};
  const out = {};
  for (const k of ["source", "medium", "campaign", "content", "term", "fbclid", "at"]) if (o[k]) out[k] = clean(o[k], 100);
  return out;
}

// ---------- 前台：建立訂單 ----------
// 驗證資料並以伺服器價格計價，回傳 { err } 或 { pay, pr, name, phone, store711 }
export function prepareOrder(body) {
  const pay = ["711", "twqr", "bank", "ecpay"].includes(body?.pay) ? body.pay : null;
  if (!pay) return { err: { status: 400, json: { error: "付款方式不正確" } } };
  const pr = price(body.items);
  if (!pr.lines.length) return { err: { status: 400, json: { error: "購物車是空的" } } };
  const phone = clean(body.phone, 20), name = clean(body.name, 40), store711 = clean(body.store, 120);
  if (pay !== "711") {
    if (!name) return { err: { status: 400, json: { error: "請填寫姓名" } } };
    if (!normPhone(phone)) return { err: { status: 400, json: { error: "手機號碼格式不正確" } } };
    if (!store711) return { err: { status: 400, json: { error: "請填寫取貨門市或地址" } } };
  }
  return { pay, pr, phone, name, store711 };
}

export function trackOf(body, meta) {
  return {
    fbc: clean(body.fbc, 300), fbp: clean(body.fbp, 120),
    ip: clean(meta.ip, 60), ua: clean(meta.ua, 400), url: clean(body.url || meta.referer, 400),
    src: cleanSrc(body.src),
  };
}

export async function createOrder(body, meta, store) {
  if (body && body.website) return { status: 200, json: { ok: true } }; // 機器人陷阱
  const v = prepareOrder(body);
  if (v.err) return v.err;
  const { pay, pr, phone, name, store711 } = v;
  let no = /^XC\d{4}-[0-9A-Z]{4}$/.test(body.orderNo || "") ? body.orderNo : newOrderNo(meta.now);
  while (await store.get("idx_" + no, { type: "json" })) no = newOrderNo(meta.now); // 編號不可重複
  const now = meta.now || new Date();
  const order = {
    no, pay, status: "pending", created: now.toISOString(),
    items: pr.lines, subtotal: pr.subtotal, fee: pr.fee, total: pr.total,
    name, phone, store: store711, note: clean(body.note, 300),
    track: trackOf(body, meta),
  };
  const key = sortKey(now.getTime(), no);
  await store.setJSON(key, order);
  await store.setJSON("idx_" + no, { key });
  return { status: 200, json: { ok: true, no, total: pr.total } };
}

// ---------- 後台 ----------
export function checkAdmin(req) {
  const want = process.env.ADMIN_PASSWORD || "";
  const got = req.headers.get("x-admin-key") || "";
  if (want.length < 6) return false;
  const a = Buffer.from(sha(want)), b = Buffer.from(sha(got));
  return timingSafeEqual(a, b);
}

export async function getByNo(store, no) {
  const idx = await store.get("idx_" + no, { type: "json" });
  if (!idx) return null;
  const o = await store.get(idx.key, { type: "json" });
  return o ? { key: idx.key, order: o } : null;
}

export async function listOrders(store, limit = 300) {
  const { blobs } = await store.list();
  const keys = blobs.map((b) => b.key).filter((k) => !k.startsWith("idx_")).sort().slice(0, limit);
  const out = [];
  for (const k of keys) { const o = await store.get(k, { type: "json" }); if (o) out.push(o); }
  return out;
}

export function buildPurchase(o, { testCode } = {}) {
  const ph = normPhone(o.phone);
  const ud = {};
  if (ph) ud.ph = [sha(ph)];
  ud.country = [sha("tw")];
  ud.external_id = [sha(o.no)];
  if (o.track?.fbc) ud.fbc = o.track.fbc;
  if (o.track?.fbp) ud.fbp = o.track.fbp;
  if (o.track?.ip) ud.client_ip_address = o.track.ip;
  if (o.track?.ua) ud.client_user_agent = o.track.ua;
  const created = Math.floor(new Date(o.created).getTime() / 1000);
  const now = Math.floor(Date.now() / 1000);
  const ev = {
    event_name: "Purchase",
    event_time: Math.min(now, Math.max(created, now - 6 * 86400)), // Meta 只收 7 天內
    event_id: "purchase-" + o.no,
    action_source: o.track?.ua ? "website" : "other",
    custom_data: {
      currency: "TWD", value: o.total, order_id: o.no, content_type: "product",
      contents: o.items.map((l) => ({ id: l.name, quantity: l.q, item_price: l.unit })),
      num_items: o.items.reduce((s, l) => s + l.q, 0),
    },
    user_data: ud,
  };
  if (o.track?.url && ev.action_source === "website") ev.event_source_url = o.track.url;
  const body = { data: [ev] };
  if (testCode) body.test_event_code = testCode;
  return body;
}

export async function sendPurchase(o, fetchImpl) {
  const pixel = process.env.META_PIXEL_ID, token = process.env.META_ACCESS_TOKEN;
  if (!pixel || !token) return { ok: false, msg: "尚未設定 META_PIXEL_ID / META_ACCESS_TOKEN" };
  const body = buildPurchase(o, { testCode: process.env.META_TEST_EVENT_CODE });
  const r = await fetchImpl(`https://graph.facebook.com/${GRAPH_VER}/${pixel}/events?access_token=${encodeURIComponent(token)}`, {
    method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body),
  });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) return { ok: false, msg: j?.error?.message || "Meta 回傳錯誤 " + r.status };
  return { ok: true, msg: "已回報 Meta（收到 " + (j.events_received ?? "?") + " 筆）" };
}

// 標記已付款並回報 Meta（後台按確認、綠界付款通知都走這裡；重複呼叫不會重複回報）
export async function markPaid(o, fetchImpl, { skipMeta } = {}) {
  if (!o.metaSent) {
    if (skipMeta) o.metaMsg = skipMeta;
    else {
      const r = await sendPurchase(o, fetchImpl);
      o.metaMsg = r.msg;
      if (r.ok) o.metaSent = new Date().toISOString();
    }
  }
  o.status = o.status === "shipped" ? "shipped" : "paid";
  o.paidAt = o.paidAt || new Date().toISOString();
  return o;
}

export async function adminAction(body, store, fetchImpl) {
  const act = body?.action;
  if (act === "list") return { status: 200, json: { orders: await listOrders(store) } };

  if (act === "add711") {
    const pr = price(body.items);
    if (!pr.lines.length) return { status: 400, json: { error: "請選擇商品" } };
    const no = newOrderNo(), now = new Date();
    const o = { no, pay: "711", status: "pending", created: now.toISOString(), items: pr.lines, subtotal: pr.subtotal, fee: pr.fee, total: Number(body.total) > 0 ? Math.round(Number(body.total)) : pr.total,
      name: clean(body.name, 40), phone: clean(body.phone, 20), store: clean(body.store, 120), note: "後台手動新增（賣貨便）", track: {} };
    const key = sortKey(now.getTime(), no);
    await store.setJSON(key, o); await store.setJSON("idx_" + no, { key });
    return { status: 200, json: { ok: true, order: o } };
  }

  const hit = await getByNo(store, clean(body?.no, 20));
  if (!hit) return { status: 404, json: { error: "找不到訂單" } };
  const o = hit.order;

  if (act === "update") { // 補手機／姓名（例如賣貨便訂單）
    for (const f of ["name", "phone", "store", "memo"]) if (f in body) o[f] = clean(body[f], f === "memo" ? 300 : 120);
  } else if (act === "paid") {
    if (o.status === "cancelled") return { status: 400, json: { error: "訂單已取消" } };
    await markPaid(o, fetchImpl);
  } else if (act === "resend") {
    const r = await sendPurchase(o, fetchImpl); o.metaMsg = r.msg; if (r.ok) o.metaSent = new Date().toISOString();
  } else if (act === "shipped") {
    o.status = "shipped"; o.shippedAt = new Date().toISOString();
  } else if (act === "cancel") {
    o.status = "cancelled";
  } else if (act === "reopen") {
    o.status = o.paidAt ? "paid" : "pending";
  } else return { status: 400, json: { error: "未知動作" } };

  await store.setJSON(hit.key, o);
  return { status: 200, json: { ok: true, order: o } };
}
