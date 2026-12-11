// 部署時自動執行：填入網站網址、Meta 像素 ID，並產生 sitemap / robots
import fs from "node:fs";

const site = (process.env.SITE_URL || process.env.URL || "http://localhost:8888").replace(/\/+$/, "");
const pixel = String(process.env.META_PIXEL_ID || "").replace(/\D/g, "");
const today = new Date().toISOString().slice(0, 10);

let html = fs.readFileSync("src/index.html", "utf8");
html = html.replaceAll("__SITE_URL__", site).replaceAll("__PIXEL_ID__", pixel);
fs.writeFileSync("public/index.html", html);
fs.writeFileSync("public/thanks.html", fs.readFileSync("src/thanks.html", "utf8").replaceAll("__PIXEL_ID__", pixel));

fs.writeFileSync("public/robots.txt", `User-agent: *\nAllow: /\nDisallow: /admin.html\nDisallow: /thanks.html\nDisallow: /api/\n\nSitemap: ${site}/sitemap.xml\n`);
fs.writeFileSync("public/sitemap.xml",
`<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">
  <url>
    <loc>${site}/</loc>
    <lastmod>${today}</lastmod>
    <image:image><image:loc>${site}/img/og.jpg</image:loc></image:image>
    <image:image><image:loc>${site}/img/p_green.webp</image:loc></image:image>
    <image:image><image:loc>${site}/img/p_pink.webp</image:loc></image:image>
    <image:image><image:loc>${site}/img/p_tree.webp</image:loc></image:image>
    <image:image><image:loc>${site}/img/p_rainbow.webp</image:loc></image:image>
    <image:image><image:loc>${site}/img/p_blue.webp</image:loc></image:image>
    <image:image><image:loc>${site}/img/p_door.webp</image:loc></image:image>
  </url>
</urlset>
`);
console.log(`[build] 網址=${site}  像素=${pixel ? "已設定" : "未設定（不會載入 Meta Pixel）"}`);
