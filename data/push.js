// ===== 管理者推播通知（網站端）=====
// 只有管理人員發布通知，不做行程前自動推播。
// 每台裝置點「開啟通知」後，向 FCM 註冊並把 token 存進 Firestore push_tokens；
// 管理者發布時寫入 notifications collection，由 Cloud Function 群發（見 functions/）。
import { initializeApp, getApps } from 'https://www.gstatic.com/firebasejs/11.4.0/firebase-app.js';
import { getFirestore, doc, setDoc, collection, addDoc, Timestamp } from 'https://www.gstatic.com/firebasejs/11.4.0/firebase-firestore.js';
import { getMessaging, getToken, isSupported } from 'https://www.gstatic.com/firebasejs/11.4.0/firebase-messaging.js';
import { firebaseConfig } from '../firebase-config.js';

// Web Push 憑證公開金鑰（VAPID public key）：
// Firebase 主控台 → 專案設定 → Cloud Messaging → Web configuration →
// Web Push certificates → Generate Key Pair，產生的公開金鑰貼在這裡。
// 未填時「開啟通知」會顯示未設定提示，不會壞掉。
export const VAPID_PUBLIC_KEY = 'BEKEaEEha0L6S8l0_OhCRlQYoE-A2CRfyj2BizeN5ptL3hYvt6rjplJZ4CsxdTURiVdBAL8jdZnEKVd_HBtalHY';

function getDb() {
    const app = getApps().length ? getApps()[0] : initializeApp(firebaseConfig);
    return { app, db: getFirestore(app) };
}

// 目前這台裝置的通知狀態：'unsupported' | 'unconfigured' | 'denied' | 'granted' | 'default'
export function pushState() {
    if (!('Notification' in window) || !('serviceWorker' in navigator)) return 'unsupported';
    if (!VAPID_PUBLIC_KEY) return 'unconfigured';
    return Notification.permission; // 'granted' | 'denied' | 'default'
}

export function pushStateText(state) {
    switch (state) {
        case 'unsupported': return '這台裝置或瀏覽器不支援推播通知（iPhone 請從桌面圖示開啟，iOS 16.4 以上）。';
        case 'unconfigured': return '推播尚未設定完成（缺 VAPID 金鑰），設定後就能開啟通知。';
        case 'denied': return '通知已被封鎖，請到手機設定裡允許這個 App 的通知後再試。';
        case 'granted': return localStorage.getItem('pushToken') ? '通知已開啟，管理者發布消息時這台手機會收到。' : '已允許通知，請點「開啟通知」完成註冊。';
        default: return '點「開啟通知」並允許，管理者發布消息時這台手機就會收到。';
    }
}

// 開啟通知：必須由使用者點按觸發（iPhone 尤其如此）。
// 成功回傳 { ok:true }，失敗回傳 { ok:false, message }。
export async function enablePush() {
    const state = pushState();
    if (state === 'unsupported' || state === 'unconfigured' || state === 'denied') {
        return { ok: false, message: pushStateText(state) };
    }
    try {
        if (!(await isSupported())) return { ok: false, message: pushStateText('unsupported') };
        const permission = await Notification.requestPermission();
        if (permission !== 'granted') return { ok: false, message: pushStateText('denied') };
        const { app, db } = getDb();
        const messaging = getMessaging(app);
        // FCM 背景 SW 用獨立 scope 註冊，與現有 sw.js（快取）並存不互搶
        const registration = await navigator.serviceWorker.register('./firebase-messaging-sw.js', {
            scope: './firebase-cloud-messaging-push-scope',
        });
        const token = await getToken(messaging, {
            vapidKey: VAPID_PUBLIC_KEY,
            serviceWorkerRegistration: registration,
        });
        if (!token) return { ok: false, message: '註冊推播失敗，請稍後再試一次。' };
        // token 當文件 id，同一台裝置重複開啟只更新同一筆
        await setDoc(doc(db, 'push_tokens', token), {
            token,
            userAgent: navigator.userAgent,
            platform: navigator.platform || '',
            updatedAt: Date.now(),
        }, { merge: true });
        try { localStorage.setItem('pushToken', token); } catch (e) { /* 忽略 */ }
        return { ok: true, message: pushStateText('granted') };
    } catch (err) {
        console.error(err);
        return { ok: false, message: '開啟通知失敗：' + (err && (err.code || err.message) || err) };
    }
}

// 管理者發布通知：寫入 notifications，Cloud Function 收到新增就群發到全部裝置，
// 並抓取附帶連結的預覽（og 標題/描述/縮圖）回寫 linkPreviews。
export async function publishNotification(title, body, links) {
    const t = String(title || '').trim();
    const b = String(body || '').trim();
    if (!t || !b) return { ok: false, message: '標題和內容都要填。' };
    const cleanLinks = [];
    for (const raw of (Array.isArray(links) ? links : [])) {
        const link = String(raw || '').trim();
        if (!link) continue;
        let url;
        try { url = new URL(link); } catch (e) { return { ok: false, message: '連結格式不正確：' + link }; }
        if (url.protocol !== 'http:' && url.protocol !== 'https:') {
            return { ok: false, message: '連結只支援 http/https：' + link };
        }
        if (!cleanLinks.includes(url.href)) cleanLinks.push(url.href);
    }
    if (cleanLinks.length > 10) return { ok: false, message: '連結最多 10 個。' };
    try {
        const { db } = getDb();
        await addDoc(collection(db, 'notifications'), {
            title: t,
            body: b,
            // Firestore TTL：30 天後自動刪除（後台需對 notifications 的 expireAt 啟用 TTL）
            expireAt: Timestamp.fromMillis(Date.now() + 30 * 24 * 60 * 60 * 1000),
            ...(cleanLinks.length ? { links: cleanLinks } : {}),
            createdAt: Date.now(),
        });
        return { ok: true, message: '通知已發布，Cloud Function 會群發到所有已開啟通知的裝置。' };
    } catch (err) {
        console.error(err);
        return { ok: false, message: '發布失敗：' + (err && (err.code || err.message) || err) };
    }
}
