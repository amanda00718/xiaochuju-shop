// 綠界付款通知（伺服器對伺服器）：POST /api/ecpay/notify，必須回覆純文字 1|OK
import { getStore } from "@netlify/blobs";
import { ecpayNotify } from "../lib/ecpay.mjs";

export default async (req) => {
  if (req.method !== "POST") return new Response("Method Not Allowed", { status: 405 });
  let out;
  try {
    const params = Object.fromEntries(new URLSearchParams(await req.text()));
    out = await ecpayNotify(params, getStore({ name: "orders", consistency: "strong" }), fetch);
  } catch (e) { console.error(e); out = "0|server error"; } // 回非 1|OK，綠界會稍後重送
  return new Response(out, { status: 200, headers: { "Content-Type": "text/plain; charset=utf-8" } });
};

export const config = { path: "/api/ecpay/notify" };
