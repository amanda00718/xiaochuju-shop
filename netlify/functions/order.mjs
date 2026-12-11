// 前台下單：POST /api/order
import { getStore } from "@netlify/blobs";
import { createOrder } from "../lib/core.mjs";

export default async (req, context) => {
  if (req.method !== "POST") return new Response("Method Not Allowed", { status: 405 });
  let body;
  try { body = await req.json(); } catch { return Response.json({ error: "資料格式錯誤" }, { status: 400 }); }
  let r;
  try {
    const store = getStore({ name: "orders", consistency: "strong" });
    r = await createOrder(body, {
      ip: context.ip, ua: req.headers.get("user-agent"), referer: req.headers.get("referer"), now: new Date(),
    }, store);
  } catch (e) { console.error(e); return Response.json({ error: "伺服器忙碌，請稍後再試" }, { status: 500 }); }
  return Response.json(r.json, { status: r.status });
};

export const config = { path: "/api/order" };
