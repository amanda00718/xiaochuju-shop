// 綠界 ECPay 全方位金流（AioCheckOut V5）：建立付款、驗證付款通知
import { createHash, timingSafeEqual } from "node:crypto";
import { getByNo, createOrder, prepareOrder, trackOf, markPaid, clean } from "./core.mjs";

// 測試環境用綠界官方公開的測試商店；正式環境一定要自己填環境變數
const TEST = { id: "3002607", key: "pwFHCqoQZGmho4w6", iv: "EkRm7iFT261dpevs" };

export function ecConfig(env = process.env) {
  const t = (v) => String(v || "").trim(); // 自動去掉貼上時多出來的空格、換行
  const prod = t(env.ECPAY_ENV).toLowerCase() === "prod";
  const id = t(env.ECPAY_MERCHANT_ID) || (prod ? "" : TEST.id);
  const key = t(env.ECPAY_HASH_KEY) || (prod ? "" : TEST.key);
  const iv = t(env.ECPAY_HASH_IV) || (prod ? "" : TEST.iv);
  // 付款方式：預設只開信用卡、ATM、超商代碼（不送 Apple Pay、微信、無卡分期等沒申請的方式）
  const choose = t(env.ECPAY_CHOOSE) || "ALL";
  const ignore = env.ECPAY_IGNORE !== undefined ? t(env.ECPAY_IGNORE) : "WeiXin#ApplePay#BNPL#TWQR#JKOPay#iPassPay#GWPay#WebATM#BARCODE";
  return {
    prod, id, key, iv, choose, ignore,
    ok: !!(id && key && iv),
    action: prod ? "https://payment.ecpay.com.tw/Cashier/AioCheckOut/V5" : "https://payment-stage.ecpay.com.tw/Cashier/AioCheckOut/V5",
  };
}

// 綠界規定的 URL encode：encode → 空白變 + → 全部小寫
export function ecEncode(s) {
  return encodeURIComponent(s).replace(/%20/g, "+").replace(/~/g, "%7e").replace(/'/g, "%27").toLowerCase();
}

export function checkMac(params, key, iv) {
  const keys = Object.keys(params).filter((k) => k !== "CheckMacValue").sort((a, b) => {
    const x = a.toLowerCase(), y = b.toLowerCase();
    return x < y ? -1 : x > y ? 1 : 0;
  });
  const raw = `HashKey=${key}&` + keys.map((k) => `${k}=${params[k]}`).join("&") + `&HashIV=${iv}`;
  return createHash("sha256").update(ecEncode(raw)).digest("hex").toUpperCase();
}

export function verifyMac(params, key, iv) {
  const got = String(params.CheckMacValue || "").toUpperCase();
  const want = checkMac(params, key, iv);
  if (got.length !== want.length) return false;
  return timingSafeEqual(Buffer.from(got), Buffer.from(want));
}

// 綠界的 MerchantTradeNo 只能英數、最多 20 字：XC1211-AB12 → XC1211AB12 + 兩位嘗試次數
export const toTradeNo = (no, attempt) => no.replace("-", "") + String(attempt).padStart(2, "0");
export const fromTradeNo = (t) => (/^XC\d{4}[0-9A-Z]{4}\d{2}$/.test(t || "") ? t.slice(0, 6) + "-" + t.slice(6, 10) : "");

const twDate = (d) => {
  const t = new Date(d.getTime() + 8 * 3600e3), p = (n) => String(n).padStart(2, "0");
  return `${t.getUTCFullYear()}/${p(t.getUTCMonth() + 1)}/${p(t.getUTCDate())} ${p(t.getUTCHours())}:${p(t.getUTCMinutes())}:${p(t.getUTCSeconds())}`;
};

export function buildAio(o, { site, tradeNo, cfg, now = new Date() }) {
  const names = o.items.map((l) => `${l.name} x${l.q}`);
  if (o.fee) names.push("運費 x1");
  const params = {
    MerchantID: cfg.id,
    MerchantTradeNo: tradeNo,
    MerchantTradeDate: twDate(now),
    PaymentType: "aio",
    TotalAmount: String(o.total),
    TradeDesc: "小雛菊毛根DIY材料包",
    ItemName: names.join("#").slice(0, 380),
    ReturnURL: site + "/api/ecpay/notify",
    ChoosePayment: cfg.choose || "ALL",
    ClientBackURL: site + "/thanks.html?no=" + o.no,
    OrderResultURL: site + "/api/ecpay/return",
    CustomField1: o.no,
    EncryptType: "1",
    NeedExtraPaidInfo: "N",
  };
  if ((cfg.choose || "ALL") === "ALL" && cfg.ignore) params.IgnorePayment = cfg.ignore;
  params.CheckMacValue = checkMac(params, cfg.key, cfg.iv);
  return params;
}

// 前台按「前往付款」：建立（或沿用）訂單，回傳要送去綠界的表單欄位
export async function ecpayCreate(body, meta, store, site, env = process.env) {
  const cfg = ecConfig(env);
  if (!cfg.ok) return { status: 503, json: { error: "綠界尚未設定完成，請改用其他付款方式" } };

  // 同一張訂單重複按（返回再付）→ 沿用訂單，換新的綠界交易編號
  let hit = null;
  const wanted = clean(body?.orderNo, 20);
  if (/^XC\d{4}-[0-9A-Z]{4}$/.test(wanted)) hit = await getByNo(store, wanted);
  let o;
  if (hit && hit.order.pay === "ecpay" && hit.order.status === "pending") {
    const v = prepareOrder({ ...body, pay: "ecpay" });
    if (v.err) return v.err;
    o = hit.order;
    Object.assign(o, { items: v.pr.lines, subtotal: v.pr.subtotal, fee: v.pr.fee, total: v.pr.total, name: v.name, phone: v.phone, store: v.store711, note: clean(body.note, 300) });
    o.track = { ...o.track, ...trackOf(body, meta) };
  } else {
    const r = await createOrder({ ...body, pay: "ecpay" }, meta, store);
    if (r.status !== 200) return r;
    hit = await getByNo(store, r.json.no);
    o = hit.order;
  }
  o.ecAttempts = (o.ecAttempts || 0) + 1;
  if (o.ecAttempts > 99) return { status: 400, json: { error: "重試次數過多，請重新整理後再試" } };
  const tradeNo = toTradeNo(o.no, o.ecAttempts);
  await store.setJSON(hit.key, o);
  return { status: 200, json: { ok: true, no: o.no, action: cfg.action, fields: buildAio(o, { site, tradeNo, cfg, now: meta.now || new Date() }) } };
}

// 綠界付款通知（ReturnURL，伺服器對伺服器）。回傳字串："1|OK" 才代表我們收到了
export async function ecpayNotify(params, store, fetchImpl, env = process.env) {
  const cfg = ecConfig(env);
  if (!cfg.ok) return "0|not configured";
  if (!verifyMac(params, cfg.key, cfg.iv)) return "0|CheckMacValue error";
  if (params.MerchantID !== cfg.id) return "0|merchant mismatch";
  const no = fromTradeNo(params.MerchantTradeNo) || clean(params.CustomField1, 20);
  const hit = no ? await getByNo(store, no) : null;
  if (!hit) return "0|order not found";
  const o = hit.order;
  if (Number(params.TradeAmt) !== o.total) return "0|amount mismatch";

  o.ec = {
    tradeNo: clean(params.MerchantTradeNo, 30), ecTradeNo: clean(params.TradeNo, 30),
    type: clean(params.PaymentType, 40), rtnCode: clean(params.RtnCode, 10), rtnMsg: clean(params.RtnMsg, 100),
    payDate: clean(params.PaymentDate, 30), simulate: params.SimulatePaid === "1",
  };
  if (params.RtnCode === "1") {
    if (o.ec.simulate && cfg.prod) {
      o.metaMsg = "綠界模擬付款（正式環境忽略，不算真的付款）";
    } else if (o.status === "pending" || o.status === "paid") {
      // 測試模式不回報正式廣告資料，除非你有設定 Meta 的測試事件代碼
      const skipMeta = !cfg.prod && !env.META_TEST_EVENT_CODE ? "綠界測試模式：未回報 Meta" : null;
      await markPaid(o, fetchImpl, { skipMeta });
      o.payVia = "ecpay";
    }
  } else if (o.status === "pending") {
    o.metaMsg = "綠界付款失敗：" + o.ec.rtnMsg;
  }
  await store.setJSON(hit.key, o);
  return "1|OK";
}
