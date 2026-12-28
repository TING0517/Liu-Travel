import { initializeApp } from 'https://www.gstatic.com/firebasejs/11.4.0/firebase-app.js';
import { getFirestore, collection, onSnapshot, query, orderBy, limit, updateDoc, setDoc, deleteDoc, doc, Timestamp } from 'https://www.gstatic.com/firebasejs/11.4.0/firebase-firestore.js';
import { firebaseConfig } from './firebase-config.js';
import { initAppCheck } from './data/appcheck.js';
import { trips, getCurrentTripId, findTrip, getMapLinks, openMapLink, isAdmin, normalizeHotels, hotelForDay, mergeHotelEntries, normalizeImportant, importantForDate } from './data/config.js';
import { runOnce, isBusy, newDocId } from './data/busy.js';
import { pushState, pushStateText, enablePush, publishNotification } from './data/push.js';

let db;
try {
    const app = initializeApp(firebaseConfig); initAppCheck(app);
    db = getFirestore(app);
} catch (e) {
    console.error("Firebase Initialization Failed", e);
}

let currentDay = 1;
let itineraryItems = [];
// 今日住宿設定（獨立於行程住宿項目）：管理者鉛筆填寫，存 app_trips/__hotels_<tripId>
let hotelEntries = null; // null=尚未讀到雲端，先用快取/config 預設
function defaultHotels() {
    try {
        const cache = JSON.parse(localStorage.getItem(`hotels_${getCurrentTripId()}`) || 'null');
        if (Array.isArray(cache)) return normalizeHotels(cache);
    } catch (e) { /* 忽略 */ }
    return normalizeHotels(findTrip(getCurrentTripId()).hotels);
}
function currentHotels() { return hotelEntries !== null ? hotelEntries : defaultHotels(); }
function cacheHotels(entries) {
    try { localStorage.setItem(`hotels_${tripId}`, JSON.stringify(entries)); } catch (e) { /* 忽略 */ }
}
// 重要資訊：管理者在歷史頁發布，存 app_trips/__important_<tripId>，指定日期主頁醒目顯示
let importantEntries = null; // null=尚未讀到雲端，先用快取
function currentImportant() {
    if (importantEntries !== null) return importantEntries;
    try {
        const cache = JSON.parse(localStorage.getItem(`important_${getCurrentTripId()}`) || 'null');
        if (Array.isArray(cache)) return normalizeImportant(cache);
    } catch (e) { /* 忽略 */ }
    return [];
}
function dateStrOfDay(day) {
    const d = dateOfDay(day);
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}
let pendingItineraryId = null; // 新增行程固定文件 ID，失敗重試不重複新增
const tripId = getCurrentTripId();
const currentTrip = findTrip(tripId);
const mapLinks = getMapLinks(currentTrip); // 中國=高德(App深連結)+Google美食，韓國=Naver，其他=Google
const getItineraryPath = () => `${tripId}_itineraries`;

const TYPE_INFO = {
    spot: { label: '景點', icon: 'fa-camera', dot: 'bg-sky-500' },
    food: { label: '美食', icon: 'fa-utensils', dot: 'bg-emerald-500' },
    transport: { label: '交通', icon: 'fa-train', dot: 'bg-violet-500' },
    hotel: { label: '住宿', icon: 'fa-bed', dot: 'bg-indigo-500' },
    shopping: { label: '購物', icon: 'fa-bag-shopping', dot: 'bg-pink-500' },
    other: { label: '其他', icon: 'fa-star', dot: 'bg-slate-400' },
    normal: { label: '其他', icon: 'fa-star', dot: 'bg-slate-400' }
};

function tripDaysCount() {
    const start = new Date(currentTrip.startDate + 'T00:00:00');
    const end = new Date(currentTrip.endDate + 'T00:00:00');
    return Math.max(1, Math.floor((end - start) / 86400000) + 1);
}
function dateOfDay(day) {
    const d = new Date(currentTrip.startDate + 'T00:00:00');
    d.setDate(d.getDate() + day - 1);
    return d;
}
function esc(s) {
    return String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}
// 載入畫面最短顯示 1.3 秒：載入太快也看得到燈籠動畫，載入慢不額外拖延
const LOADING_MIN_MS = 1300;
let loadingHideTimer = null;
function hideLoading() {
    const overlay = document.getElementById('loading-overlay');
    if (!overlay || overlay.classList.contains('hidden')) return;
    const wait = Math.max(0, LOADING_MIN_MS - performance.now());
    clearTimeout(loadingHideTimer);
    loadingHideTimer = setTimeout(() => overlay.classList.add('hidden'), wait);
}
// 載入失敗：留在載入畫面顯示貼切提示與重試（已載入成功後才出錯則不蓋回去）
function showLoadingError(msg) {
    const overlay = document.getElementById('loading-overlay');
    if (!overlay || overlay.classList.contains('hidden')) return;
    clearTimeout(loadingHideTimer);
    const err = overlay.querySelector('.loading-error');
    const errText = overlay.querySelector('.loading-error-text');
    if (errText) errText.innerHTML = msg;
    err?.classList.remove('hidden');
}


function renderDaySelector() {
    const container = document.getElementById('day-selector');
    if (!container) return;
    let html = '';
    for (let i = 1; i <= tripDaysCount(); i++) {
        const d = dateOfDay(i);
        html += `<button onclick="switchDay(${i})" data-day="${i}"
            class="day-btn snap-center flex-shrink-0 bg-white border border-slate-100 font-bold text-center ${i === currentDay ? 'active-day' : ''}">
            <span class="block text-[12px] opacity-50 uppercase mb-1">Day${i}</span>${d.getMonth() + 1}/${String(d.getDate()).padStart(2, '0')}
        </button>`;
    }
    container.innerHTML = html;
    const daySelect = document.getElementById('event-day');
    if (daySelect) {
        daySelect.innerHTML = Array.from({ length: tripDaysCount() }, (_, i) => {
            const d = dateOfDay(i + 1);
            return `<option value="${i + 1}">Day${i + 1}（${d.getMonth() + 1}/${d.getDate()}）</option>`;
        }).join('');
    }
}

function switchDay(day) {
    currentDay = Math.min(Math.max(1, day), tripDaysCount());
    const label = document.getElementById('current-day-label');
    if (label) label.innerText = currentDay;
    document.querySelectorAll('.day-btn').forEach(btn =>
        btn.classList.toggle('active-day', parseInt(btn.dataset.day) === currentDay));
    renderItinerary();
}
window.switchDay = switchDay;

function fetchItinerary() {
    if (!db) { showLoadingError('行程暫時讀不到，<br>請檢查網路後重新載入。'); return; }
    onSnapshot(query(collection(db, getItineraryPath())), (snapshot) => {
        itineraryItems = snapshot.docs.map(d => ({ id: d.id, ...d.data() }));
        renderItinerary();
        hideLoading();
    }, (err) => {
        console.error("Fetch itinerary failed", err);
        showLoadingError('行程暫時讀不到，<br>請檢查網路後重新載入。');
        const c = document.getElementById('itinerary-container');
        if (c) c.innerHTML = `<div class="glass-card p-10 rounded-[2.5rem] text-center text-red-400"><p class="font-bold">行程讀取失敗<br><span class="text-xs opacity-70">請確認網路與 Firestore 規則。</span></p></div>`;
    });
}


function autoGrowRemark() {
    const r = document.getElementById('event-remark');
    if (!r) return;
    r.style.height = 'auto';
    r.style.height = Math.min(Math.max(r.scrollHeight, 104), 240) + 'px';
}

window.openItineraryModal = function (eventId = null) {
    if (!isAdmin()) return; // 行程新增/修改只有管理者
    const modal = document.getElementById('itinerary-modal');
    const content = document.getElementById('itinerary-modal-content');
    const form = document.getElementById('itinerary-form');
    const title = document.getElementById('itinerary-modal-title');
    const delBtn = document.getElementById('event-delete-btn');
    form.reset();
    pendingItineraryId = eventId ? null : newDocId('event');
    document.getElementById('event-id').value = '';
    document.getElementById('event-day').value = currentDay;
    if (eventId) {
        const item = itineraryItems.find(i => i.id === eventId);
        if (item) {
            title.innerText = "編輯行程內容";
            document.getElementById('event-id').value = item.id;
            document.getElementById('event-day').value = item.day || currentDay;
            document.getElementById('event-time').value = item.time || '';
            document.getElementById('event-text').value = item.text || '';
            document.getElementById('event-stay').value = item.stay || '';
            document.getElementById('event-type').value = TYPE_INFO[item.type] ? item.type : 'other';
            document.getElementById('event-remark').value = item.remark || '';
            document.getElementById('event-highlight').checked = !!item.highlight;
            delBtn.classList.remove('hidden');
        }
    } else {
        title.innerText = "新增行程項目";
        delBtn.classList.add('hidden');
    }
    modal.classList.remove('hidden');
    const remarkEl = document.getElementById('event-remark');
    if (remarkEl) remarkEl.oninput = autoGrowRemark;
    requestAnimationFrame(autoGrowRemark);
    setTimeout(() => content.classList.remove('translate-y-full'), 10);
};

window.closeItineraryModal = function () {
    if (isBusy('itinerary-save')) return; // 儲存中不關閉，避免重開重複操作
    const modal = document.getElementById('itinerary-modal');
    const content = document.getElementById('itinerary-modal-content');
    content.classList.add('translate-y-full');
    setTimeout(() => modal.classList.add('hidden'), 300);
};

async function handleItinerarySubmit(e) {
    e.preventDefault();
    if (!isAdmin() || isBusy('itinerary-save')) return;
    if (!db) { alert("Firebase 尚未設定完成。"); return; }
    const id = document.getElementById('event-id').value;
    const data = {
        day: parseInt(document.getElementById('event-day').value) || currentDay,
        time: document.getElementById('event-time').value,
        text: document.getElementById('event-text').value.trim(),
        stay: document.getElementById('event-stay').value.trim(),
        type: document.getElementById('event-type').value,
        remark: document.getElementById('event-remark').value.trim(),
        highlight: document.getElementById('event-highlight').checked,
        updatedAt: Timestamp.now()
    };
    const result = await runOnce('itinerary-save', [
        { el: document.getElementById('itinerary-submit-btn'), label: '儲存中…' },
        { el: document.getElementById('event-delete-btn') },
    ], async () => {
        try {
            if (id) await updateDoc(doc(db, getItineraryPath(), id), data);
            else {
                if (!pendingItineraryId) pendingItineraryId = newDocId('event');
                data.createdAt = Timestamp.now();
                await setDoc(doc(db, getItineraryPath(), pendingItineraryId), data, { merge: true });
            }
            return true;
        } catch (err) {
            console.error("Save itinerary failed", err);
            alert("儲存失敗，請檢查網路或 Firebase 規則。");
            return false;
        }
    });
    if (!result.skipped && result.value) {
        pendingItineraryId = null;
        window.closeItineraryModal();
        switchDay(data.day);
    }
}

window.deleteItineraryItem = async function () {
    if (!isAdmin() || isBusy('itinerary-save')) return;
    const id = document.getElementById('event-id').value;
    if (!id || !confirm("確定要刪除這項行程嗎？")) return;
    const result = await runOnce('itinerary-save', [
        { el: document.getElementById('event-delete-btn'), label: '刪除中…' },
        { el: document.getElementById('itinerary-submit-btn') },
    ], async () => {
        try {
            await deleteDoc(doc(db, getItineraryPath(), id));
            return true;
        } catch (err) {
            console.error("Delete failed", err);
            alert("刪除失敗，請檢查網路或 Firebase 規則。");
            return false;
        }
    });
    if (!result.skipped && result.value) window.closeItineraryModal();
};

// 今日住宿名稱完整顯示：字體明顯放大，太長時自動縮小到兩行內放得下，不截斷
function fitHotelName(el) {
    el.style.fontSize = '19px';
    let size = 19;
    while (size > 14 && el.scrollHeight > el.clientHeight + 2) {
        size -= 1;
        el.style.fontSize = size + 'px';
    }
}

// 今日住宿框：只顯示住宿設定，沒設定不顯示；管理者沒設定時顯示新增入口
function renderHotel() {
    const entry = hotelForDay(currentHotels(), currentDay);
    const box = document.getElementById('hotel-box');
    const addBtn = document.getElementById('btn-add-hotel');
    if (box) {
        box.classList.toggle('hidden', !entry);
        box.classList.toggle('flex', !!entry);
    }
    if (addBtn) addBtn.classList.toggle('hidden', !!entry || !isAdmin());
    const editBtn = document.getElementById('btn-edit-hotel');
    if (editBtn) editBtn.classList.toggle('hidden', !isAdmin());
    const hotelEl = document.getElementById('hotel-name');
    if (entry && hotelEl) { hotelEl.innerText = entry.name; fitHotelName(hotelEl); }
}
// 重要資訊：顯示在日期列與行程表之間，當天多則依序排列，紅框醒目；沒有就不顯示
function renderImportant() {
    const section = document.getElementById('important-section');
    if (!section) return;
    const importants = importantForDate(currentImportant(), dateStrOfDay(currentDay));
    section.classList.toggle('hidden', importants.length === 0);
    section.innerHTML = importants.map(info => `
        <div class="bg-white border-[3px] border-red-500 rounded-3xl px-4 py-3 mb-3 shadow-lg">
            <div class="flex items-center gap-2 mb-1">
                <span class="bg-red-500 text-white text-xs font-black px-2.5 py-1 rounded-full shrink-0"><i class="fas fa-triangle-exclamation mr-1"></i>重要</span>
                <span class="font-black text-slate-900 text-lg leading-snug break-words min-w-0">${esc(info.title)}</span>
            </div>
            ${info.body ? `<p class="text-slate-700 font-bold whitespace-pre-wrap break-words leading-relaxed">${esc(info.body)}</p>` : ''}
        </div>`).join('');
}
// 讀雲端重要資訊：文件存在以它為準（空陣列＝已全刪），快取供離線/先顯示
function fetchImportant() {
    if (!db) return;
    onSnapshot(doc(db, 'app_trips', `__important_${tripId}`), (snap) => {
        importantEntries = snap.exists() ? normalizeImportant(snap.data().entries) : [];
        try { localStorage.setItem(`important_${tripId}`, JSON.stringify(importantEntries)); } catch (e) { /* 忽略 */ }
        renderImportant();
    }, (err) => console.error("Fetch important failed", err));
}

function renderItinerary() {
    const container = document.getElementById('itinerary-container');
    if (!container) return;
    const dayItems = itineraryItems
        .filter(item => item.day === currentDay)
        .sort((a, b) => String(a.time || '').localeCompare(String(b.time || '')));

    renderHotel();
    renderImportant();

    if (dayItems.length === 0) {
        container.innerHTML = `
            <div class="glass-card p-10 rounded-[2.5rem] text-center text-slate-400">
                <i class="fas fa-map-marker-alt text-4xl mb-4 opacity-20"></i>
                <p class="font-bold">這天還沒有安排行程喔${isAdmin() ? '<br>點「新增行程」開始編輯吧！' : ''}</p>
            </div>`;
        return;
    }

    container.innerHTML = dayItems.map(item => {
        const info = TYPE_INFO[item.type] || TYPE_INFO.other;
        const dotClass = item.highlight ? 'bg-amber-500 ring-4 ring-amber-100' : info.dot;
        return `
            <div class="relative pl-12 timeline-line pb-6 group">
                <div class="absolute left-0 top-1 w-10 h-10 flex items-center justify-center">
                    <div class="w-4 h-4 rounded-full ${dotClass} z-10"></div>
                </div>
                <div class="glass-card p-5 rounded-3xl relative">
                    <div class="flex justify-between items-start mb-2">
                        <span class="font-bold text-slate-400 tracking-wider font-mono">${esc(item.time)}</span>
                        <div class="flex items-center gap-2">
                            <span class="chip-theme text-[12px] px-3 py-1 rounded-full font-bold"><i class="fas ${info.icon} mr-1"></i>${info.label}</span>
                            ${item.stay ? `<span class="chip-theme text-[12px] px-3 py-1 rounded-full font-bold">${esc(item.stay)}</span>` : ''}
                            ${isAdmin() ? `<button onclick="openItineraryModal('${item.id}')" class="edit-btn w-8 h-8 rounded-full bg-slate-100 text-slate-400 flex items-center justify-center hover:bg-sky-100 hover:text-sky-600 transition-all" aria-label="編輯">
                                <i class="fas fa-pen text-[10px]"></i>
                            </button>` : ''}
                        </div>
                    </div>
                    <h4 class="font-bold text-slate-800 text-xl mb-1">${esc(item.text)}${item.highlight ? ' <i class="fas fa-star text-amber-400 text-sm"></i>' : ''}</h4>
                    ${item.remark ? `<p class="text-sm text-slate-400 mb-3">${esc(item.remark)}</p>` : '<div class="mb-2"></div>'}
                    <div class="flex gap-3">
                        <button onclick="openMap(this.dataset.q)" data-q="${esc(item.text)}" class="chip-theme text-xs font-bold px-4 py-2 rounded-xl">
                            <i class="fas fa-map-marker-alt mr-1"></i> ${mapLinks.mapLabel}
                        </button>
                        ${item.type === 'food' ? `
                            <button onclick="openBlog(this.dataset.q)" data-q="${esc(item.text)}" class="chip-theme-food text-xs font-bold px-4 py-2 rounded-xl">
                                <i class="fas fa-utensils mr-1"></i> ${mapLinks.foodLabel}
                            </button>` : ''}
                    </div>
                </div>
            </div>`;
    }).join('');
}

// 地圖/美食依旅程國家：中國高德深連結開 App（失敗 fallback 網頁）＋Google 美食
window.openMap = (q) => openMapLink(mapLinks, q);
window.openBlog = (q) => window.open(mapLinks.foodUrl(q), '_blank');
// 今日住宿修改（管理者）：鉛筆/新增入口，存獨立住宿設定到雲端
// app_trips/__hotels_<tripId>，與行程裡的住宿項目脫鉤、互不影響。
window.openHotelModal = function () {
    if (!isAdmin()) return;
    const entry = hotelForDay(currentHotels(), currentDay);
    document.getElementById('hotel-modal-title').innerText = entry ? '修改住宿' : '新增住宿';
    document.getElementById('hotel-name-input').value = entry ? entry.name : '';
    const opts = Array.from({ length: tripDaysCount() }, (_, i) => {
        const d = dateOfDay(i + 1);
        return `<option value="${i + 1}">Day${i + 1}（${d.getMonth() + 1}/${d.getDate()}）</option>`;
    }).join('');
    const startSel = document.getElementById('hotel-start-day');
    const endSel = document.getElementById('hotel-end-day');
    startSel.innerHTML = opts; endSel.innerHTML = opts;
    startSel.value = entry ? entry.startDay : currentDay;
    endSel.value = entry ? entry.endDay : currentDay;
    document.getElementById('hotel-delete-btn').classList.toggle('hidden', !entry);
    const modal = document.getElementById('hotel-modal');
    modal.classList.remove('hidden');
    setTimeout(() => document.getElementById('hotel-modal-content').classList.remove('translate-y-full'), 10);
};
window.closeHotelModal = function () {
    if (isBusy('hotel-save')) return;
    document.getElementById('hotel-modal-content').classList.add('translate-y-full');
    setTimeout(() => document.getElementById('hotel-modal').classList.add('hidden'), 300);
};
async function saveHotelEntries(entries) {
    await setDoc(doc(db, 'app_trips', `__hotels_${tripId}`), {
        docType: 'hotels', tripId, entries, updatedAt: Date.now()
    });
    hotelEntries = entries;
    cacheHotels(entries);
    renderHotel();
}
async function handleHotelSubmit(e) {
    e.preventDefault();
    if (!isAdmin() || isBusy('hotel-save')) return;
    if (!db) { alert("Firebase 尚未設定完成。"); return; }
    const name = document.getElementById('hotel-name-input').value.trim();
    let start = parseInt(document.getElementById('hotel-start-day').value) || currentDay;
    let end = parseInt(document.getElementById('hotel-end-day').value) || start;
    if (!name) return;
    if (end < start) [start, end] = [end, start];
    const entries = mergeHotelEntries(currentHotels(), name, start, end);
    const result = await runOnce('hotel-save', [
        { el: document.getElementById('hotel-submit-btn'), label: '儲存中…' },
        { el: document.getElementById('hotel-cancel-btn') },
        { el: document.getElementById('hotel-delete-btn') },
    ], async () => {
        try { await saveHotelEntries(entries); return true; }
        catch (err) {
            console.error("Save hotel failed", err);
            alert("儲存住宿失敗，請檢查網路或 Firebase 規則。");
            return false;
        }
    });
    if (!result.skipped && result.value) window.closeHotelModal();
}
window.deleteHotelEntry = async function () {
    if (!isAdmin() || isBusy('hotel-save')) return;
    const entry = hotelForDay(currentHotels(), currentDay);
    if (!entry || !confirm(`確定要清除 Day${entry.startDay}–Day${entry.endDay} 的住宿「${entry.name}」嗎？清除後這些日子不顯示住宿。`)) return;
    const entries = mergeHotelEntries(currentHotels(), '', entry.startDay, entry.endDay);
    const result = await runOnce('hotel-save', [
        { el: document.getElementById('hotel-delete-btn'), label: '清除中…' },
        { el: document.getElementById('hotel-submit-btn') },
        { el: document.getElementById('hotel-cancel-btn') },
    ], async () => {
        try { await saveHotelEntries(entries); return true; }
        catch (err) {
            console.error("Delete hotel failed", err);
            alert("清除住宿失敗，請檢查網路或 Firebase 規則。");
            return false;
        }
    });
    if (!result.skipped && result.value) window.closeHotelModal();
};

window.openHotelMap = () => {
    const entry = hotelForDay(currentHotels(), currentDay);
    if (entry) window.openMap(entry.name);
};

// 讀雲端住宿設定：文件存在就以它為準（空陣列＝管理者已清除，不回退預設）；
// 不存在才用 config 預設（中國行三間飯店），顯示不中斷。
function fetchHotels() {
    if (!db) return;
    onSnapshot(doc(db, 'app_trips', `__hotels_${tripId}`), (snap) => {
        if (snap.exists()) {
            hotelEntries = normalizeHotels(snap.data().entries);
            cacheHotels(hotelEntries);
        } else {
            hotelEntries = normalizeHotels(currentTrip.hotels);
        }
        renderHotel();
    }, (err) => console.error("Fetch hotels failed", err));
}


// ===== 通知中心 =====
// 清單讀 Firestore notifications（新到舊）；未讀以 localStorage lastRead 時間判定，
// 開啟通知中心後更新 lastRead、鈴鐺數量歸零。
let notifications = [];
let notificationsLoaded = false;
let notificationsError = false;
// 本次開啟通知中心時的新通知門檻：開啟當下先記住舊的 lastRead，
// 本次檢視期間晚於門檻的通知保持醒目樣式，關閉後下次開啟才變舊通知。
let highlightAfter = null;
const LAST_READ_KEY = 'notificationsLastReadAt';
function lastReadAt() {
    try { return Number(localStorage.getItem(LAST_READ_KEY) || 0) || 0; } catch (e) { return 0; }
}
function notificationTime(n) {
    if (typeof n.createdAt === 'number') return n.createdAt;
    if (n.createdAt && typeof n.createdAt.toMillis === 'function') return n.createdAt.toMillis();
    return 0;
}
function unreadCount() {
    const last = lastReadAt();
    return notifications.filter(n => notificationTime(n) > last).length;
}
function renderNotificationBadge() {
    const badge = document.getElementById('notification-badge');
    if (!badge) return;
    const count = unreadCount();
    badge.textContent = count > 99 ? '99+' : String(count);
    badge.classList.toggle('hidden', count === 0);
    badge.classList.toggle('flex', count > 0);
    const hint = document.getElementById('notification-hint');
    if (hint) {
        document.getElementById('notification-hint-count').textContent = String(count);
        hint.classList.toggle('hidden', count === 0);
    }
}
function markNotificationsRead() {
    const latest = notifications.reduce((max, n) => Math.max(max, notificationTime(n)), 0);
    try { localStorage.setItem(LAST_READ_KEY, String(Math.max(latest, lastReadAt()))); } catch (e) { /* 忽略 */ }
    renderNotificationBadge();
}
// 連結預覽卡（像 LINE）：縮圖、標題、描述、網域，點卡片開連結，不顯示裸網址。
// 預覽由 Cloud Function 抓 og 資訊回寫 linkPreviews；還沒抓到/抓不到時 fallback 網域卡片。
function linkDomain(url) {
    try { return new URL(url).hostname.replace(/^www\./, ''); } catch (e) { return ''; }
}
function safeHttpUrl(url) {
    try {
        const u = new URL(String(url || ''));
        return (u.protocol === 'http:' || u.protocol === 'https:') ? u.href : '';
    } catch (e) { return ''; }
}
function renderLinkPreviews(n) {
    const links = Array.isArray(n.links) ? n.links : [];
    if (!links.length) return '';
    const previews = Array.isArray(n.linkPreviews) ? n.linkPreviews : [];
    const cards = links.map(link => {
        const href = safeHttpUrl(link);
        if (!href) return '';
        const p = previews.find(x => x && x.url === link) || {};
        const domain = p.domain || linkDomain(href);
        const title = p.title || domain;
        const description = p.description || '';
        const image = safeHttpUrl(p.image || '');
        return `
            <a href="${esc(href)}" target="_blank" rel="noopener noreferrer" class="flex items-stretch gap-3 bg-slate-50 border border-slate-200 rounded-2xl p-3 mt-2 active:scale-[0.99] transition-all">
                <span class="flex-1 min-w-0">
                    <span class="block font-black text-slate-800 text-sm leading-snug line-clamp-2 break-words">${esc(title)}</span>
                    ${description ? `<span class="block text-slate-500 text-xs font-bold leading-snug line-clamp-2 break-words mt-1">${esc(description)}</span>` : ''}
                    <span class="block text-slate-400 text-[11px] font-bold mt-1.5"><i class="fas fa-link mr-1"></i>${esc(domain)}</span>
                </span>
                ${image ? `<img src="${esc(image)}" alt="" loading="lazy" referrerpolicy="no-referrer" onerror="this.remove()" class="w-[72px] h-[72px] rounded-xl object-cover shrink-0 bg-slate-200">` : ''}
            </a>`;
    }).join('');
    return cards ? `<div>${cards}</div>` : '';
}
function formatNotificationTime(ms) {
    if (!ms) return '';
    return new Date(ms).toLocaleString('zh-TW', { month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit', hour12: false });
}
function renderNotificationList() {
    const list = document.getElementById('notification-list');
    if (!list) return;
    if (notificationsError) {
        list.innerHTML = '<p class="text-slate-400 font-bold text-center py-8">通知讀取失敗，請確認網路後再試。</p>';
        return;
    }
    if (!notificationsLoaded) {
        list.innerHTML = '<p class="text-slate-400 font-bold text-center py-8">通知載入中…</p>';
        return;
    }
    if (!notifications.length) {
        list.innerHTML = '<p class="text-slate-400 font-bold text-center py-8">目前還沒有通知</p>';
        return;
    }
    const threshold = highlightAfter !== null ? highlightAfter : lastReadAt();
    list.innerHTML = notifications.map(n => {
        const isNew = notificationTime(n) > threshold;
        return `
        <div class="${isNew ? 'bg-red-50 border-2 border-red-300' : 'bg-white border border-slate-100'} rounded-3xl p-4 shadow-sm">
            <div class="flex items-start justify-between gap-3">
                <div class="font-black ${isNew ? 'text-slate-900' : 'text-slate-500'} break-words min-w-0">${isNew ? '<span class="inline-block align-middle bg-red-500 text-white text-[11px] font-black px-2 py-0.5 rounded-full mr-1.5">新</span>' : ''}${esc(n.title || '')}</div>
                <div class="text-xs ${isNew ? 'text-red-500' : 'text-slate-400'} font-bold shrink-0 pt-0.5">${esc(formatNotificationTime(notificationTime(n)))}</div>
            </div>
            <p class="${isNew ? 'text-slate-700' : 'text-slate-400'} font-bold mt-1 whitespace-pre-wrap break-words">${esc(n.body || '')}</p>
            ${renderLinkPreviews(n)}
        </div>`;
    }).join('');
}
function fetchNotifications() {
    if (!db) { notificationsError = true; renderNotificationList(); return; }
    const q = query(collection(db, 'notifications'), orderBy('createdAt', 'desc'), limit(50));
    onSnapshot(q, (snap) => {
        notifications = snap.docs.map(d => ({ id: d.id, ...d.data() }));
        notificationsLoaded = true;
        notificationsError = false;
        renderNotificationList();
        // 通知中心開著時收到新通知，視為已查看，數量保持歸零
        const modal = document.getElementById('notification-modal');
        if (modal && !modal.classList.contains('hidden')) markNotificationsRead();
        else renderNotificationBadge();
    }, (err) => {
        console.error('Fetch notifications failed', err);
        notificationsError = true;
        renderNotificationList();
    });
}
// 推播開啟狀態：權限已允許且已註冊 token 才算開啟；已開啟按鈕灰色 disabled，不可點關閉
function pushEnabled() {
    try { return pushState() === 'granted' && !!localStorage.getItem('pushToken'); } catch (e) { return false; }
}
function renderPushStatus() {
    const el = document.getElementById('push-status');
    if (el) el.textContent = pushStateText(pushState());
    const btn = document.getElementById('btn-enable-push');
    if (!btn) return;
    if (pushEnabled()) {
        btn.textContent = '通知已開啟';
        btn.disabled = true;
        btn.classList.remove('btn-theme-primary', 'active:scale-95', 'text-white');
        btn.classList.add('bg-slate-200', 'text-slate-400', 'cursor-not-allowed');
    } else {
        btn.textContent = '開啟通知';
        btn.disabled = false;
        btn.classList.add('btn-theme-primary', 'active:scale-95', 'text-white');
        btn.classList.remove('bg-slate-200', 'text-slate-400', 'cursor-not-allowed');
    }
}
async function handleEnablePush() {
    if (pushEnabled()) return;
    const btn = document.getElementById('btn-enable-push');
    const result = await runOnce('enable-push', [{ el: btn, label: '開啟中…' }], () => enablePush());
    if (result.skipped) return;
    alert(result.value.message);
    renderPushStatus();
}
// 發布範本：點選帶入標題/內容，管理者再微調（X 處改成實際時間等）
const PUBLISH_TEMPLATES = [
    { name: '行程更新', title: '行程更新', body: '行程表有異動，請打開 App 查看最新行程。' },
    { name: '集合出發', title: '集合通知', body: '請大家 X 分鐘後在大廳集合，記得帶護照和房卡。' },
    { name: '出門提醒', title: '準備出門', body: '明天 X 點出發，請提前起床吃早餐，X 點大廳集合。' },
    { name: '行程異動', title: '行程異動', body: '原定行程有變動，改為……，詳細見行程頁。' },
    { name: '餐廳訂位', title: '今晚用餐', body: '今晚 X 點在餐廳用餐，請準時到場。' },
    { name: '天氣提醒', title: '天氣提醒', body: '明天氣溫約 X 度，可能下雨，請帶外套和雨具。' },
    { name: '自由活動結束', title: '集合時間', body: '自由活動到 X 點，請回到集合點，不要遲到。' },
    { name: '退房提醒', title: '退房提醒', body: '明天 X 點退房，請檢查行李，房卡記得歸還。' },
    { name: '高鐵/交通', title: '搭車提醒', body: '請準備好證件，X 點前往車站，車次資訊見行程頁。' },
];
function renderPublishTemplates() {
    const box = document.getElementById('publish-templates');
    if (!box || box.childElementCount) return;
    PUBLISH_TEMPLATES.forEach(t => {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.textContent = t.name;
        btn.className = 'text-sm font-black text-slate-600 bg-white border border-slate-200 px-3 py-1.5 rounded-full active:scale-95 transition-all';
        btn.addEventListener('click', () => {
            document.getElementById('publish-title').value = t.title;
            document.getElementById('publish-body').value = t.body;
        });
        box.appendChild(btn);
    });
}
// 附帶連結欄位：可新增多個、可刪除，空白欄位發布時忽略
function addPublishLinkField(value) {
    const box = document.getElementById('publish-links');
    if (!box) return;
    const row = document.createElement('div');
    row.className = 'flex items-center gap-2';
    const input = document.createElement('input');
    input.type = 'url';
    input.inputMode = 'url';
    input.placeholder = 'https://…';
    input.className = 'form-input publish-link-input flex-1 min-w-0';
    if (value) input.value = value;
    const del = document.createElement('button');
    del.type = 'button';
    del.setAttribute('aria-label', '刪除連結');
    del.className = 'shrink-0 w-11 h-11 rounded-2xl bg-white border border-slate-200 text-slate-400 active:scale-95 transition-all';
    del.innerHTML = '<i class="fas fa-trash-alt"></i>';
    del.addEventListener('click', () => row.remove());
    row.append(input, del);
    box.appendChild(row);
}
function collectPublishLinks() {
    return [...document.querySelectorAll('.publish-link-input')].map(i => i.value.trim()).filter(Boolean);
}
async function handlePublish() {
    if (!isAdmin()) return;
    const btn = document.getElementById('btn-publish');
    const title = document.getElementById('publish-title').value;
    const body = document.getElementById('publish-body').value;
    const links = collectPublishLinks();
    const result = await runOnce('publish-notification', [{ el: btn, label: '發布中…' }], () => publishNotification(title, body, links));
    if (result.skipped) return;
    alert(result.value.message);
    if (result.value.ok) {
        document.getElementById('publish-title').value = '';
        document.getElementById('publish-body').value = '';
        document.getElementById('publish-links').innerHTML = '';
        addPublishLinkField();
    }
}
window.openNotificationCenter = () => {
    // 先記住開啟前的 lastRead 當新通知門檻，再標記已讀歸零 badge；
    // 本次檢視期間新通知保持醒目，關閉後才變舊樣式
    highlightAfter = lastReadAt();
    renderPushStatus();
    const toggle = document.getElementById('btn-toggle-publish');
    if (toggle) {
        toggle.classList.toggle('hidden', !isAdmin());
        toggle.classList.toggle('flex', isAdmin());
    }
    if (!isAdmin()) document.getElementById('admin-publish-box')?.classList.add('hidden');
    renderNotificationList();
    document.getElementById('notification-modal').classList.remove('hidden');
    markNotificationsRead();
};
window.closeNotificationCenter = () => {
    document.getElementById('notification-modal').classList.add('hidden');
    highlightAfter = null;
    renderNotificationList();
};
window.togglePublishBox = () => {
    if (!isAdmin()) return;
    renderPublishTemplates();
    if (!document.querySelector('.publish-link-input')) addPublishLinkField();
    document.getElementById('admin-publish-box')?.classList.toggle('hidden');
};

window.addEventListener('load', () => {
    const titleEl = document.querySelector('#main-header h1');
    if (titleEl) titleEl.innerText = currentTrip.name;
    const dateEl = document.getElementById('trip-date');
    if (dateEl) dateEl.innerText = `${currentTrip.startDate.replace(/-/g, '.')} - ${currentTrip.endDate.replace(/-/g, '.')}`;
    renderDaySelector();
    const today = new Date(); today.setHours(0, 0, 0, 0);
    const start = new Date(currentTrip.startDate + 'T00:00:00');
    let day = Math.floor((today - start) / 86400000) + 1;
    if (day < 1 || day > tripDaysCount()) day = 1;
    switchDay(day);
    const addBtn=document.getElementById('btn-add-event'); if(addBtn){addBtn.classList.toggle('hidden',!isAdmin()); addBtn.addEventListener('click', () => window.openItineraryModal());}
    document.getElementById('itinerary-form')?.addEventListener('submit', handleItinerarySubmit);
    document.getElementById('hotel-form')?.addEventListener('submit', handleHotelSubmit);
    renderHotel();
    fetchHotels();
    fetchImportant();
    fetchItinerary();
    fetchNotifications();
    document.getElementById('btn-enable-push')?.addEventListener('click', handleEnablePush);
    document.getElementById('btn-publish')?.addEventListener('click', handlePublish);
    document.getElementById('btn-add-publish-link')?.addEventListener('click', () => addPublishLinkField());
});
