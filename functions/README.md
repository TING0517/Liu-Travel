# 管理者推播通知：部署說明

只有管理人員發布通知，不做行程前自動推播。
流程：每台裝置在網站歷史頁點「開啟通知」註冊 → token 存 Firestore `push_tokens`；
管理者登入後在歷史頁「發布通知」寫入 `notifications` → Cloud Function 群發到全部裝置。

## 你要先做的三件事（Firebase 後台）

### 1. 產生 VAPID 公開金鑰
Firebase 主控台 → 專案設定（齒輪）→ Cloud Messaging → Web configuration →
Web Push certificates → **Generate Key Pair**，複製產生的公開金鑰，
貼到網站 `data/push.js` 的 `VAPID_PUBLIC_KEY`（或把金鑰給臭狗貼）。
沒填金鑰前，網站「開啟通知」會顯示未設定提示，不會壞掉。

### 2. 升級 Blaze 方案
Cloud Functions 在免費 Spark 方案不能部署，要升級 **Blaze** 並綁定 Cloud Billing 付款方式。
Blaze 保留免費額度（Cloud Functions 每月 200 萬次呼叫內不收費），這個用量極小，
預期在免費額度內；但 Blaze 是用多少付多少、沒有自動停損上限，
建議在 Google Cloud 主控台 → 計費 → 預算與快訊 設一個預算提醒（例如每月 100 元）。

### 3. Firestore 規則加兩段
Firebase 主控台 → Firestore Database → 規則，在現有規則的 `match /databases/{database}/documents { ... }`
裡面加上下面兩段後按「發布」：

```
    match /push_tokens/{doc} {
      allow read, write: if true;
    }
    match /notifications/{doc} {
      allow read, write: if true;
    }
```

注意：這跟現有旅程資料一樣是開放讀寫（網站沒有登入系統），
知道網站的人理論上能寫入通知觸發群發；管理者密碼只是前端控制，不是真正權限控管。

## 部署 Cloud Function（電腦上執行一次）

需要 Node.js 20 與 Firebase CLI：

```bash
npm install -g firebase-tools
firebase login
cd <這個 repo 目錄>
cd functions && npm install && cd ..
firebase deploy --only functions
```

部署成功會看到 `sendAdminNotification` 函式建立完成（區域 asia-east1）。

之後改 `functions/index.js` 要再跑一次 `firebase deploy --only functions`；
網站檔案照常推 GitHub Pages 即可，兩邊互不影響。

## 測試
1. 手機從桌面圖示開啟網站（iPhone 需 iOS 16.4 以上，Safari 分頁不能訂閱推播）。
2. 歷史頁點「開啟通知」並允許，看到「通知已開啟」。
3. 管理者登入 → 發布一則測試通知，鎖定畫面應收到。
4. 同行者每台手機都要自己點一次「開啟通知」，沒點的收不到。

## 注意
- 中國大陸能否收到 FCM 推播未保證（FCM 在中國大陸受限），旅途中重要消息建議另有備援。
- 失效的裝置 token 會在群發時自動清除。
- 發布紀錄在 Firestore `notifications`，每筆會回寫 `sentCount`／`failedCount`。
