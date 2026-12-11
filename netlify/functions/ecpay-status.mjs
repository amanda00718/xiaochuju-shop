// 感謝頁查詢付款狀態：GET /api/ecpay/status?no=XC1211-AB12（只回傳狀態與金額）
import { getStore } from "@netlify/blobs";
import { getByNo } from "../lib/core.mjs";
import { ecConfig } from "../lib/ecpay.mjs";

export default async (req) => {
  const no = new URL(req.url).searchParams.get("no") || "";
  if (!/^XC\d{4}-[0-9A-Z]{4}$/.test(no)) return Response.json({ status: "unknown" }, { status: 400 });
  try {
    const hit = await getByNo(getStore({ name: "orders", consistency: "strong" }), no);
    if (!hit) return Response.json({ status: "unknown" }, { status: 404, headers: { "Cache-Control": "no-store" } });
    const o = hit.order;
    return Response.json({
      status: o.status, paid: o.status === "paid" || o.status === "shipped", total: o.total,
      items: o.items.map((l) => ({ name: l.name, q: l.q, unit: l.unit })), payType: o.ec?.type || "", test: !ecConfig().prod,
    }, { headers: { "Cache-Control": "no-store" } });
  } catch (e) { console.error(e); return Response.json({ status: "error" }, { status: 500 }); }
};

export const config = { path: "/api/ecpay/status" };
