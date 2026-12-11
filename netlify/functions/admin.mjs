// 管理後台 API：POST /api/admin（需要密碼）
import { getStore } from "@netlify/blobs";
import { adminAction, checkAdmin } from "../lib/core.mjs";

export default async (req) => {
  if (req.method !== "POST") return new Response("Method Not Allowed", { status: 405 });
  if (!checkAdmin(req)) return Response.json({ error: "密碼錯誤" }, { status: 401 });
  let body;
  try { body = await req.json(); } catch { return Response.json({ error: "資料格式錯誤" }, { status: 400 }); }
  let r;
  try { r = await adminAction(body, getStore({ name: "orders", consistency: "strong" }), fetch); }
  catch (e) { console.error(e); return Response.json({ error: "伺服器錯誤：" + (e.message || e) }, { status: 500 }); }
  return Response.json(r.json, { status: r.status });
};

export const config = { path: "/api/admin" };
