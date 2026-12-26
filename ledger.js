import { initializeApp } from 'https://www.gstatic.com/firebasejs/11.4.0/firebase-app.js';
import { getFirestore, collection, onSnapshot, updateDoc, setDoc, deleteDoc, doc, Timestamp } from 'https://www.gstatic.com/firebasejs/11.4.0/firebase-firestore.js';
import { firebaseConfig } from './firebase-config.js';
import { initAppCheck } from './data/appcheck.js';
import { trips, getCurrentTripId, findTrip } from './data/config.js';
import { runOnce, isBusy, newDocId } from './data/busy.js';

let db;
try {
    const app = initializeApp(firebaseConfig); initAppCheck(app);
    db = getFirestore(app);
} catch (e) {
    console.error("Firebase Initialization Failed", e);
}

const tripId = getCurrentTripId();
const currentTrip = findTrip(tripId);
const EXPENSE_PATH = `${tripId}_expenses`; // 讀寫統一同一 collection
// 記帳幣別只能是該旅程設定幣別與台幣，預設該國幣別
const MAIN_CURRENCY = currentTrip.currency || currentTrip.mainCurrency || 'CNY';
const CURRENCY_LABELS = { CNY: '人民幣', TWD: '台幣', KRW: '韓元', JPY: '日幣', USD: '美金', THB: '泰銖', VND: '越盾' };
const ALLOWED_CURRENCIES = MAIN_CURRENCY === 'TWD' ? ['TWD'] : [MAIN_CURRENCY, 'TWD'];

// fxRate：主要外幣匯率（fxOperator multiply=1外幣換多少台幣，divide=1台幣換多少外幣）
let fxRate = currentTrip.fxRate || 4.94;
let fxManual = localStorage.getItem(`fxManual_${tripId}`) === '1';
const savedFx = parseFloat(localStorage.getItem(`fxRate_${tripId}`));
if (savedFx > 0) fxRate = savedFx;

let expenses = [];
let pendingExpenseId = null; // 新增記帳固定文件 ID，失敗重試不重複新增
let currentCurrency = MAIN_CURRENCY;
let activeFilterDate = 'all';
let initialLoadDone = false;

const TRIP_DATES = {};
(function buildTripDates() {
    const start = new Date(currentTrip.startDate + 'T00:00:00');
    const end = new Date(currentTrip.endDate + 'T00:00:00');
    let i = 1;
    for (let d = new Date(start); d <= end; d.setDate(d.getDate() + 1), i++) {
        const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
        TRIP_DATES[key] = `Day${i}`;
    }
})();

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

function formatNumber(n) { return Math.round(n).toLocaleString(); }

// 各幣別換台幣的乘數
function rateToTwd(currency) {
    if (currency === 'TWD') return 1;
    if (currency === MAIN_CURRENCY) return currentTrip.fxOperator === 'divide' ? 1 / fxRate : fxRate;
    // 既有舊紀錄的其他幣別僅供顯示換算，新增不再提供這些選項
    const legacy = { CNY: 4.94, KRW: 1 / 46, JPY: 0.21, USD: 31.5, THB: 0.95, VND: 1 / 800 };
    return legacy[currency] ?? fxRate;
}
function entryTwd(item) {
    const ori = parseFloat(item.originalPrice);
    if (!isNaN(ori) && item.currency) return ori * rateToTwd(item.currency);
    return (parseFloat(item.price) || 0) * rateToTwd(MAIN_CURRENCY);
}

function renderFx() {
    const display = document.getElementById('fx-display');
    if (display) display.innerText = `${MAIN_CURRENCY}: ${Number(fxRate).toFixed(2)}`;
    const note = document.getElementById('fx-note');
    if (note) note.innerText = fxManual ? '手動（點按可修改）' : '即時（點按可手動修改）';
}

async function fetchLiveFx() {
    if (fxManual || MAIN_CURRENCY === 'TWD') { renderFx(); return; }
    try {
        const res = await fetch(`https://api.frankfurter.dev/v2/rates?base=${MAIN_CURRENCY}&quotes=TWD`);
        const data = await res.json();
        const rate = Array.isArray(data) ? data[0]?.rate : null; // 1 外幣 = ? 台幣
        if (rate > 0) {
            fxRate = Math.round((currentTrip.fxOperator === 'divide' ? 1 / rate : rate) * 10000) / 10000;
            localStorage.setItem(`fxRate_${tripId}`, fxRate);
            renderFx(); updateTotals(); renderExpenses();
            return;
        }
        throw new Error('no rate');
    } catch (e) {
        console.warn('即時匯率抓取失敗，使用已存匯率', e);
        renderFx();
    }
}

window.changeFxRate = function () {
    const fxHint = currentTrip.fxOperator === 'divide' ? `1 台幣 = ? ${CURRENCY_LABELS[MAIN_CURRENCY] || MAIN_CURRENCY}` : `1 ${CURRENCY_LABELS[MAIN_CURRENCY] || MAIN_CURRENCY} = ? 台幣`;
    const input = prompt(`請輸入匯率：${fxHint}（例如 ${fxRate}）\n留空或取消則不修改；輸入 0 恢復即時匯率`, fxRate);
    if (input === null || input.trim() === '') return;
    const val = parseFloat(input);
    if (val === 0) {
        fxManual = false;
        localStorage.removeItem(`fxManual_${tripId}`);
        fetchLiveFx();
        return;
    }
    if (!isNaN(val) && val > 0) {
        fxRate = val;
        fxManual = true;
        localStorage.setItem(`fxRate_${tripId}`, fxRate);
        localStorage.setItem(`fxManual_${tripId}`, '1');
        renderFx(); updateTotals(); renderExpenses();
    }
};


// 總額數字滾動動畫（尊重減少動態偏好時直接顯示）
const numberAnimState = new WeakMap();
function animateNumber(el, target) {
    if (!el) return;
    const reduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const from = numberAnimState.get(el) || 0;
    numberAnimState.set(el, target);
    if (reduced || from === target) { el.innerText = formatNumber(target); return; }
    const start = performance.now(), dur = 600;
    const tick = (now) => {
        const k = Math.min(1, (now - start) / dur);
        const eased = 1 - Math.pow(1 - k, 3);
        el.innerText = formatNumber(from + (target - from) * eased);
        if (k < 1 && numberAnimState.get(el) === target) requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
}

function updateTotals() {
    let total = 0, behalf = 0;
    expenses.forEach(item => {
        const twd = entryTwd(item);
        total += twd;
        if (item.isOnBehalf) behalf += twd;
    });
    animateNumber(document.getElementById('total-twd'), total);
    animateNumber(document.getElementById('behalf-twd'), behalf);
}

function renderExpenses() {
    const container = document.getElementById('expense-container');
    if (!container) return;
    const filtered = activeFilterDate === 'all' ? expenses : expenses.filter(i => i.date === activeFilterDate);
    if (filtered.length === 0) {
        container.innerHTML = `
            <div class="glass-card p-10 rounded-3xl text-center text-slate-400">
                <i class="fas fa-receipt text-5xl mb-4 opacity-20"></i>
                <p class="font-bold">${activeFilterDate === 'all' ? '目前還沒有任何支出喔' : '此日期尚無支出項目喔'}<br>點擊上方按鈕開始記帳吧！</p>
            </div>`;
        updateTotals();
        return;
    }
    const groups = {};
    filtered.forEach(item => { (groups[item.date] ||= []).push(item); });
    const sortedDates = Object.keys(groups).sort();
    container.innerHTML = sortedDates.map(date => {
        const dayTotal = groups[date].reduce((sum, i) => sum + entryTwd(i), 0);
        return `
        <div class="mb-6">
            <div class="flex items-center gap-3 mb-3 ml-2">
                <span class="text-sm font-black text-slate-400 uppercase tracking-widest">${esc(date.replace(/-/g, '/'))}${TRIP_DATES[date] ? ' · ' + TRIP_DATES[date] : ''}</span>
                <div class="h-px bg-slate-200 flex-1"></div>
                <span class="text-sm font-black text-slate-400">NT$ ${formatNumber(dayTotal)}</span>
            </div>
            <div class="space-y-3">
                ${groups[date].map(item => `
                    <div onclick="window.openExpenseDetail('${item.id}')" role="button" tabindex="0" class="glass-card expense-card p-5 rounded-[2rem] flex items-center justify-between border-white/40 shadow-sm cursor-pointer">
                        <div class="flex items-center gap-4 flex-1 min-w-0">
                            <div class="min-w-0">
                                ${item.isOnBehalf ? `<div class="inline-flex items-center px-2 py-0.5 rounded-md bg-indigo-50 text-indigo-500 text-[10px] font-black uppercase tracking-wider mb-1.5 border border-indigo-100/50"><i class="fas fa-hand-holding-dollar mr-1"></i> 代付</div>` : ''}
                                <h4 class="font-bold text-slate-800 text-lg break-words">${esc(item.name)}</h4>
                                ${item.remark ? `<p class="text-xs text-slate-400 break-words">${esc(item.remark)}</p>` : ''}
                            </div>
                        </div>
                        <div class="text-right ml-4 shrink-0">
                            <div>
                                <div class="font-black ${item.isOnBehalf ? 'text-indigo-600' : 'text-slate-800'} text-xl">
                                    <span class="text-xs text-slate-400 font-bold mr-1">TWD</span> ${formatNumber(entryTwd(item))}
                                </div>
                                ${item.currency && item.currency !== 'TWD' ? `<div class="text-sm font-bold text-slate-400">${formatNumber(item.originalPrice)} <span class="text-[10px] uppercase font-bold">${esc(item.currency)}</span></div>` : ''}
                            </div>
                        </div>
                    </div>`).join('')}
            </div>
        </div>`;
    }).join('');
    updateTotals();
}

function renderDaySelector() {
    const selector = document.getElementById('day-selector');
    if (!selector) return;
    const allDates = [...new Set([...Object.keys(TRIP_DATES), ...expenses.map(i => i.date)])].sort();
    let html = `
        <button onclick="setFilterDate('all')" class="ledger-day-btn snap-center flex-shrink-0 bg-white border border-slate-100 font-bold text-center ${activeFilterDate === 'all' ? 'active-day' : ''}" data-date="all">
            <span class="block text-[12px] opacity-50 uppercase mb-1">ALL</span>全部
        </button>`;
    allDates.forEach(date => {
        const parts = date.split('-');
        html += `
            <button onclick="setFilterDate('${date}')" class="ledger-day-btn snap-center flex-shrink-0 bg-white border border-slate-100 font-bold text-center ${activeFilterDate === date ? 'active-day' : ''}" data-date="${date}">
                <span class="block text-[12px] opacity-50 uppercase mb-1">${TRIP_DATES[date] || 'EXTRA'}</span>${parseInt(parts[1])}/${parseInt(parts[2])}
            </button>`;
    });
    selector.innerHTML = html;
}

window.openModal = function () {
    const modal = document.getElementById('expense-modal');
    const content = document.getElementById('modal-content');
    document.getElementById('expense-form').reset();
    pendingExpenseId = newDocId('expense');
    document.getElementById('entry-id').value = '';
    const today = new Date();
    const todayKey = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`;
    document.getElementById('entry-date').value = TRIP_DATES[todayKey] ? todayKey : currentTrip.startDate;
    document.getElementById('modal-title').innerText = "新增支出項目";
    document.getElementById('delete-btn').classList.add('hidden');
    document.getElementById('entry-behalf').checked = false;
    window.setCurrency(MAIN_CURRENCY);
    modal.classList.remove('hidden');
    setTimeout(() => content.classList.remove('translate-y-full'), 10);
};

window.openEditModal = function (id) {
    const item = expenses.find(e => e.id === id);
    if (!item) return;
    window.openModal();
    document.getElementById('modal-title').innerText = "編輯支出內容";
    pendingExpenseId = null;
    document.getElementById('entry-id').value = item.id;
    document.getElementById('entry-date').value = item.date;
    document.getElementById('entry-name').value = item.name || '';
    document.getElementById('entry-price').value = item.originalPrice ?? item.price ?? '';
    document.getElementById('entry-remark').value = item.remark || '';
    document.getElementById('entry-behalf').checked = !!item.isOnBehalf;
    document.getElementById('delete-btn').classList.remove('hidden');
    window.setCurrency(item.currency || MAIN_CURRENCY);
};

window.closeModal = function () {
    if (isBusy('expense-save')) return;
    const modal = document.getElementById('expense-modal');
    const content = document.getElementById('modal-content');
    content.classList.add('translate-y-full');
    setTimeout(() => modal.classList.add('hidden'), 300);
};

function renderCurrencyToggle() {
    const toggle = document.getElementById('currency-toggle');
    if (!toggle) return;
    toggle.innerHTML = ALLOWED_CURRENCIES.map(c =>
        `<button type="button" onclick="setCurrency('${c}')" id="btn-${c.toLowerCase()}" class="currency-btn${c === currentCurrency ? ' active' : ''}">${c} (${CURRENCY_LABELS[c] || c})</button>`
    ).join('');
}

window.setCurrency = function (cur) {
    currentCurrency = cur;
    ALLOWED_CURRENCIES.forEach(c => {
        document.getElementById(`btn-${c.toLowerCase()}`)?.classList.toggle('active', c === cur);
    });
    const label = document.getElementById('price-label');
    if (label) label.innerText = `金額 (${cur})`;
};

window.setFilterDate = function (date) {
    activeFilterDate = date;
    document.querySelectorAll('.ledger-day-btn').forEach(btn =>
        btn.classList.toggle('active-day', btn.dataset.date === date));
    renderExpenses();
};

async function saveEntry(e) {
    e.preventDefault();
    if (isBusy('expense-save')) return;
    if (!db) { alert("Firebase 尚未設定完成。"); return; }
    const id = document.getElementById('entry-id').value;
    const inputPrice = parseFloat(document.getElementById('entry-price').value);
    if (isNaN(inputPrice) || inputPrice < 0) { alert("請輸入正確金額。"); return; }
    // price 統一存主要外幣金額，供歷史頁換算
    const priceMain = inputPrice * rateToTwd(currentCurrency) / rateToTwd(MAIN_CURRENCY);
    const data = {
        date: document.getElementById('entry-date').value,
        name: document.getElementById('entry-name').value.trim(),
        currency: currentCurrency,
        originalPrice: inputPrice,
        price: Math.round(priceMain * 100) / 100,
        remark: document.getElementById('entry-remark').value.trim(),
        isOnBehalf: document.getElementById('entry-behalf').checked,
        updatedAt: Timestamp.now()
    };
    const result = await runOnce('expense-save', [
        { el: document.getElementById('expense-submit-btn'), label: '儲存中…' },
        { el: document.getElementById('delete-btn') },
    ], async () => {
        try {
            if (id) await updateDoc(doc(db, EXPENSE_PATH, id), data);
            else {
                if (!pendingExpenseId) pendingExpenseId = newDocId('expense');
                data.createdAt = Timestamp.now();
                await setDoc(doc(db, EXPENSE_PATH, pendingExpenseId), data, { merge: true });
            }
            return true;
        } catch (err) {
            console.error("Save failed", err);
            alert("資料儲存失敗，請檢查網路與 Firestore 規則。");
            return false;
        }
    });
    if (!result.skipped && result.value) { pendingExpenseId = null; window.closeModal(); }
}

let detailExpenseId = null;
window.openExpenseDetail = function (id) {
    const item = expenses.find(e => e.id === id);
    if (!item) return;
    detailExpenseId = id;
    document.getElementById('detail-name').innerText = item.name || '';
    document.getElementById('detail-date').innerText = `${String(item.date || '').replace(/-/g, '/')}${TRIP_DATES[item.date] ? ' · ' + TRIP_DATES[item.date] : ''}`;
    document.getElementById('detail-amount').innerText = `NT$ ${formatNumber(entryTwd(item))}`;
    const orig = document.getElementById('detail-original');
    if (item.currency && item.currency !== 'TWD') {
        orig.innerText = `${formatNumber(item.originalPrice)} ${item.currency}`;
        orig.classList.remove('hidden');
    } else orig.classList.add('hidden');
    document.getElementById('detail-behalf').classList.toggle('hidden', !item.isOnBehalf);
    const remark = document.getElementById('detail-remark');
    remark.innerText = item.remark || '';
    remark.parentElement.classList.toggle('hidden', !item.remark);
    const modal = document.getElementById('expense-detail-modal');
    modal.classList.remove('hidden');
    setTimeout(() => document.getElementById('detail-content').classList.remove('translate-y-full'), 10);
};
window.closeExpenseDetail = function () {
    if (isBusy('expense-save')) return;
    document.getElementById('detail-content').classList.add('translate-y-full');
    setTimeout(() => document.getElementById('expense-detail-modal').classList.add('hidden'), 300);
};
window.editFromDetail = function () {
    const id = detailExpenseId;
    document.getElementById('expense-detail-modal').classList.add('hidden');
    if (id) window.openEditModal(id);
};
window.deleteFromDetail = function () {
    if (detailExpenseId) window.deleteEntry(detailExpenseId);
};

window.deleteEntry = async function (directId) {
    if (isBusy('expense-save')) return;
    const id = directId || document.getElementById('entry-id').value;
    if (!id || !confirm("確定要刪除這筆支出嗎？")) return;
    const result = await runOnce('expense-save', [
        { el: document.getElementById('delete-btn'), label: '刪除中…' },
        { el: document.getElementById('detail-delete-btn'), label: '刪除中…' },
        { el: document.getElementById('expense-submit-btn') },
        { el: document.getElementById('detail-edit-btn') },
    ], async () => {
        try {
            await deleteDoc(doc(db, EXPENSE_PATH, id));
            return true;
        } catch (err) {
            console.error("Delete failed", err);
            alert("刪除失敗，請檢查網路與 Firestore 規則。");
            return false;
        }
    });
    if (!result.skipped && result.value) { window.closeModal(); window.closeExpenseDetail(); }
};

function init() {
    renderCurrencyToggle();
    window.setCurrency(MAIN_CURRENCY);
    renderFx();
    fetchLiveFx();
    document.getElementById('expense-form')?.addEventListener('submit', saveEntry);
    if (!db) {
        showLoadingError('記帳本暫時打不開，<br>請檢查網路後重新載入。');
        document.getElementById('expense-container').innerHTML = `
            <div class="glass-card p-10 rounded-3xl text-center text-amber-500">
                <p class="font-bold text-lg mb-2">Firebase 還沒設定</p>
                <p class="text-xs opacity-70">請檢查 firebase-config.js。</p>
            </div>`;
        return;
    }
    onSnapshot(collection(db, EXPENSE_PATH), (snapshot) => {
        expenses = snapshot.docs.map(d => ({ id: d.id, ...d.data() }));
        expenses.sort((a, b) => {
            const c = String(a.date).localeCompare(String(b.date));
            if (c !== 0) return c;
            return (a.createdAt?.toMillis?.() || 0) - (b.createdAt?.toMillis?.() || 0);
        });
        renderDaySelector();
        renderExpenses();
        hideLoading();
        if (!initialLoadDone) {
            initialLoadDone = true;
            const today = new Date();
            const key = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`;
            if (document.querySelector(`[data-date="${key}"]`)) window.setFilterDate(key);
        }
    }, (err) => {
        console.error("Fetch failed", err);
        showLoadingError('記帳本暫時打不開，<br>請檢查網路後重新載入。');
        document.getElementById('expense-container').innerHTML = `
            <div class="glass-card p-10 rounded-3xl text-center text-red-400">
                <i class="fas fa-exclamation-triangle text-4xl mb-4"></i>
                <p class="font-bold">資料讀取失敗<br><span class="text-xs opacity-70">請確認 Firestore 規則已開放 ${EXPENSE_PATH}。</span></p>
            </div>`;
    });
}

window.addEventListener('load', init);
