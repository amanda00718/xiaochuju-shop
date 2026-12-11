// 前台按「前往付款」：POST /api/ecpay/create → 回傳要送去綠界的表單欄位
import { getStore } from "@netlify/blobs";
import { ecpayCreate } from "../lib/ecpay.mjs";

export default async (req, context) => {
  if (req.method !== "POST") return new Response("Method Not Allowed", { status: 405 });
  let body;
  try { body = await req.json(); } catch { return Response.json({ error: "資料格式錯誤" }, { status: 400 }); }
  const site = (process.env.SITE_URL || new URL(req.url).origin).replace(/\/+$/, "");
  let r;
  try {
    r = await ecpayCreate(body, { ip: context.ip, ua: req.headers.get("user-agent"), referer: req.headers.get("referer"), now: new Date() },
      getStore({ name: "orders", consistency: "strong" }), site);
  } catch (e) { console.error(e); return Response.json({ error: "伺服器忙碌，請稍後再試" }, { status: 500 }); }
  return Response.json(r.json, { status: r.status });
};

export const config = { path: "/api/ecpay/create" };
