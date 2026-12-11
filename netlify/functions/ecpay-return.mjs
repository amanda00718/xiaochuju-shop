// 客人在綠界付完款後被導回來：POST /api/ecpay/return → 轉到感謝頁
export default async (req) => {
  let no = "";
  try {
    if (req.method === "POST") no = new URLSearchParams(await req.text()).get("CustomField1") || "";
    else no = new URL(req.url).searchParams.get("no") || "";
  } catch {}
  const to = /^XC\d{4}-[0-9A-Z]{4}$/.test(no) ? "/thanks.html?no=" + no : "/thanks.html";
  return new Response(null, { status: 303, headers: { Location: to } });
};

export const config = { path: "/api/ecpay/return" };
