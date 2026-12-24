// 管理者推播通知後端：Firestore notifications 新增一筆時，
// 群發 FCM 推播到 push_tokens 裡所有裝置（失效 token 自動清除），
// 並抓取附帶連結的預覽回寫 linkPreviews（通知中心顯示預覽卡）。
// 推播與抓預覽並行，不等預覽抓完才推。部署方式見同目錄 README.md（需 Blaze 方案）。
const { onDocumentCreated } = require('firebase-functions/v2/firestore');
const { initializeApp } = require('firebase-admin/app');
const { getFirestore, FieldValue } = require('firebase-admin/firestore');
const { getMessaging } = require('firebase-admin/messaging');
const { fetchLinkPreview } = require('./link-preview');

initializeApp();

async function sendPush(db, snap, title, body) {
  const tokensSnap = await db.collection('push_tokens').get();
  const tokens = tokensSnap.docs.map((d) => d.id).filter(Boolean);

  if (!tokens.length) {
    await snap.ref.update({ sentAt: FieldValue.serverTimestamp(), sentCount: 0, failedCount: 0 });
    return;
  }

  // sendEachForMulticast 一次最多 500 個 token，分批送
  let sentCount = 0;
  let failedCount = 0;
  const invalidTokens = [];
  for (let i = 0; i < tokens.length; i += 500) {
    const batch = tokens.slice(i, i + 500);
    const result = await getMessaging().sendEachForMulticast({
      tokens: batch,
      // 只送 data，由 firebase-messaging-sw.js 統一顯示，避免自動顯示+手動顯示重複兩則
      data: { title, body, url: './index.html' },
      webpush: {
        fcmOptions: { link: './index.html' },
      },
    });
    sentCount += result.successCount;
    failedCount += result.failureCount;
    result.responses.forEach((resp, idx) => {
      if (!resp.success) {
        const code = resp.error && resp.error.code;
        if (
          code === 'messaging/invalid-registration-token' ||
          code === 'messaging/registration-token-not-registered'
        ) {
          invalidTokens.push(batch[idx]);
        }
      }
    });
  }

  // 清除失效 token，避免之後每次都白送
  await Promise.all(
    invalidTokens.map((token) => db.collection('push_tokens').doc(token).delete())
  );

  await snap.ref.update({
    sentAt: FieldValue.serverTimestamp(),
    sentCount,
    failedCount,
    removedInvalidTokens: invalidTokens.length,
  });
}

async function writeLinkPreviews(snap, links) {
  const clean = (Array.isArray(links) ? links : [])
    .filter((l) => typeof l === 'string' && /^https?:\/\//i.test(l))
    .slice(0, 10);
  if (!clean.length) return;
  const linkPreviews = await Promise.all(clean.map((l) => fetchLinkPreview(l)));
  await snap.ref.update({ linkPreviews });
}

exports.sendAdminNotification = onDocumentCreated(
  { document: 'notifications/{notificationId}', region: 'asia-east1' },
  async (event) => {
    const snap = event.data;
    if (!snap) return;
    const { title, body, links } = snap.data() || {};
    if (!title || !body) return;

    const db = getFirestore();
    // 推播與抓連結預覽並行，互不等待；一方失敗不影響另一方
    const results = await Promise.allSettled([
      sendPush(db, snap, title, body),
      writeLinkPreviews(snap, links),
    ]);
    results.forEach((r) => {
      if (r.status === 'rejected') console.error(r.reason);
    });
  }
);
