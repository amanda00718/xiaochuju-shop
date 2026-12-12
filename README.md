# 小雛菊のお花屋さん 自架商店 部署說明（Netlify）

```
src/index.html               前台購物頁（原始檔，要改文字或價格改這個）
public/admin.html            訂單後台（網址：你的網站/admin.html）
public/img/                  所有商品照片、分享圖
netlify/functions/           後端：接收訂單、後台確認收款 → 回報 Meta 購買
netlify/lib/core.mjs         商品價格、運費、回報 Meta 的邏輯
build.mjs                    部署時自動執行：填入網址、像素 ID，產生 sitemap / robots
netlify.toml / package.json  Netlify 設定
```


> 這版有後端程式，**不能用 Netlify Drop 拖曳上傳**，要用下面的 GitHub＋Netlify 方式。

---

## 第一步：把檔案放上 GitHub（約 5 分鐘，用電腦）

1. 到 github.com 登入 → 右上角「＋」→「New repository」。名稱填 `xiaochuju-shop`，選 **Private（私人）**，按「Create repository」。
2. 點「uploading an existing file」，把解壓縮後資料夾**裡面的所有東西**一起拖進去，按「Commit changes」。
   - 用 Chrome 或 Edge 可以直接拖資料夾。
   - 上傳後確認看得到 `netlify/functions/order.mjs`、`public/img/og.jpg` 這種路徑。

## 第二步：用 Netlify 架站（約 5 分鐘）

1. 到 app.netlify.com 登入 →「Add new project」→「Import an existing project」→「GitHub」，選 `xiaochuju-shop`。
2. 設定會自動讀 `netlify.toml`，直接按「Deploy」。
3. 等 1～2 分鐘，會拿到一個 `xxx.netlify.app` 網址。

## 第三步：設定密碼和 Meta 金鑰

Netlify 網站後台：**Project configuration → Environment variables → Add a variable**：

| 名稱 | 值 | 說明 |
|---|---|---|
| `ADMIN_PASSWORD` | 自己設一組至少 6 碼的密碼 | 登入訂單後台用 |
| `META_PIXEL_ID` | 像素 ID（一串數字） | **填這裡就好，前台會自動帶入，不用改程式** |
| `META_ACCESS_TOKEN` | 轉換 API 存取權杖 | Meta 事件管理工具 → 你的資料集 →「設定」→「轉換 API」→「產生存取權杖」 |
| `META_TEST_EVENT_CODE` | （選填）測試代碼 | 只在測試時填，測完要刪掉 |

設定完到 **Deploys → Trigger deploy → Deploy site** 重新部署一次才會生效。

## 第三之二步：接綠界（信用卡／ATM／超商代碼）

結帳頁第一個選項「刷卡／ATM／超商」就是綠界。客人付款成功後，綠界會自動通知網站 → 訂單自動變成「待出貨」→ 自動回報 Meta（不用你按確認）。

**先用測試模式（不需要任何金鑰）**
1. 什麼都不用填就是測試模式，會自動使用綠界官方的測試商店（商店代號 3002607）。
2. 網站上選商品 → 刷卡／ATM／超商 → 前往安全付款，在綠界測試頁用測試卡 `4311-9522-2222-2222`、安全碼 `222`、有效期限填未來的月/年，完成付款。
3. 回到後台，這筆訂單應該自動出現在「待出貨」，備註會寫「綠界測試模式：未回報 Meta」。
   （測試模式不會把資料送給 Meta，避免汙染廣告數據；若想測 Meta 流程，填 `META_TEST_EVENT_CODE` 即可送到「測試事件」。）

**切到正式收款（開賣前一定要做）**

到 Netlify → Site configuration → Environment variables 新增這四個，然後重新部署：

| 名稱 | 填什麼 |
|---|---|
| `ECPAY_ENV` | `prod` |
| `ECPAY_MERCHANT_ID` | 綠界廠商後台的「特店編號」 |
| `ECPAY_HASH_KEY` | 廠商後台 → 系統開發管理 → 系統介接設定 → HashKey |
| `ECPAY_HASH_IV` | 同一頁的 HashIV |

注意：
- 金鑰只填在 Netlify，不要貼到聊天室、LINE 或 GitHub。
- 正式環境缺任何一項，結帳頁會顯示「綠界尚未設定完成」，客人仍可用其他方式付款。
- 若出現錯誤代碼 10200141，通常是正式／測試金鑰混用。
- 網站必須是 https 網址，綠界才能通知付款結果（用 Netlify 網址就可以）。
- 正式上線後，先自己用信用卡買一筆最低金額確認整條流程，再到綠界後台確認有收到款，後台訂單有自動變「待出貨」、Meta 事件管理工具有看到 Purchase。
- 你的綠界額度上限是 200,000，請到廠商後台確認是單月還是累計；額度快滿時，結帳頁的其他付款方式（賣貨便、TWQR、轉帳）會繼續可用。
- ATM、超商代碼是客人晚點才付款：付款前訂單是「待確認收款」，付款後才會自動變「待出貨」，這時才會回報 Meta。
- 綠界撥款、手續費、發票規則以綠界合約為準。

## 第四步：接自己的網域（強烈建議）

Netlify → **Domain management → Add a domain**，照畫面到網域商設定 DNS。
設定好後**再重新部署一次**，網站的分享圖、Google 用的網址、sitemap 會自動改成你的網域。

## 第五步：Email 新訂單通知（選做）

Netlify → **Forms → Enable form detection**，重新部署。再到 **Project configuration → Notifications → Form submission notifications → Add notification → Email** 填你的信箱。

## 第六步：測試一遍再開賣

1. Meta 事件管理工具 →「測試事件」，複製測試代碼填到 `META_TEST_EVENT_CODE`，重新部署。
2. 手機打開網站下一張轉帳測試單 → 打開 `你的網站/admin.html` → 按「確認收款」。
3. Meta「測試事件」頁看到 **Purchase（購買）** 就成功。
4. 刪掉 `META_TEST_EVENT_CODE` 再重新部署，並在後台把測試單取消。

---

## 讓 Google 搜得到（上線當天做，約 10 分鐘）

1. 到 Google Search Console（search.google.com/search-console）新增你的網站，用 DNS 驗證。
2. 左側「Sitemap」→ 輸入 `sitemap.xml` → 提交。
3. 左側「網址檢查」→ 輸入首頁網址 →「要求建立索引」。
4. 想確認商品資料 Google 讀得懂：用 Google 的「複合式搜尋結果測試」貼上你的網址。

網站已經內建：關鍵字標題、商品結構化資料（6 款名稱、價格、圖片）、常見問題結構化資料、sitemap、robots.txt、圖片替代文字。

## 分享到 LINE／FB 的預覽

已內建分享預覽：貼網址會出現三款商品的大圖、標題和價格。
如果改過圖或標題，FB 預覽沒更新，用 Meta 的「分享偵錯工具」貼網址按「重新擷取」。

## 投廣告時（很重要）

1. **網域驗證**：Meta 企業管理平台 → 品牌安全 → 網域 → 新增你的網域，用 DNS TXT 驗證。
2. **廣告網址參數**：建立廣告時，在「網址參數」填：
   ```
   utm_source=fb&utm_medium=paid&utm_campaign={{campaign.name}}&utm_content={{ad.name}}
   ```
   這樣後台每張訂單會顯示是哪個廣告活動、哪支廣告帶來的，後台上方「廣告成效」會自動統計各活動的營收。
3. 廣告目標先選「轉換」→ 事件選「開始結帳」或「加入購物車」；累積一些「購買」之後，再改成以「購買」為目標。

---

## 每天怎麼用後台

- **待確認收款**：TWQR／轉帳的訂單。確認收到錢後按「確認收款」→ 自動回報 Meta「購買」。
- **賣貨便點擊**：客人點去賣貨便的紀錄。收到賣貨便訂單時，找到同時間、同商品的那筆，按「編輯」補上手機，再按「確認收款」。
- 找不到對應紀錄，就按「＋ 新增賣貨便訂單」手動補登，再按「確認收款」。
- **待出貨**：寄出後按「標記已出貨」。
- Meta 只接受 **7 天內**的購買，收款後幾天內要按確認。

## 要改價格、運費或文字時

- 價格要兩個地方一起改：`src/index.html`（搜尋 `p:580`）和 `netlify/lib/core.mjs` 最上面的 `PRODUCTS`。結構化資料裡的價格在 `src/index.html` 的 `"price":"580"` 也要改。
- 運費、免運門檻：Netlify 環境變數加 `FREE_SHIP`（預設 999）、`SHIP_FEE`（預設 60），`src/index.html` 的 `freeShip`、`shipFee` 也改成一樣。
- 最後下單日、LINE、帳號等：`src/index.html` 搜尋 `CFG=` 那一段。
