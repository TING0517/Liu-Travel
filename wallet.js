// --- CALCULATOR LOGIC ---
// 預設幣別依進行中旅程設定（中國 CNY、釜山 KRW、日本 JPY、自訂依其設定），排最前面並預選；
// 即時抓 Frankfurter 匯率，保留手動修改（localStorage）
import { getCurrentTripId, findTrip } from './data/config.js';
const currentTrip = findTrip(getCurrentTripId());

const currencies = {
    'CNY': { label: '人民幣', op: 'multiply', defaultRate: 4.94, promptInfo: '1 人民幣 = ? 台幣 (例如 4.94)' },
    'JPY': { label: '日幣', op: 'multiply', defaultRate: 0.21, promptInfo: '1 日幣 = ? 台幣 (例如 0.21)' },
    'KRW': { label: '韓元', op: 'divide', defaultRate: 46, promptInfo: '1 台幣 = ? 韓元 (例如 46)' },
    'THB': { label: '泰銖', op: 'multiply', defaultRate: 0.95, promptInfo: '1 泰銖 = ? 台幣 (例如 0.95)' },
    'VND': { label: '越盾', op: 'divide', defaultRate: 800, promptInfo: '1 台幣 = ? 越盾 (例如 800)' },
    'USD': { label: '美金', op: 'multiply', defaultRate: 31.5, promptInfo: '1 美金 = ? 台幣 (例如 31.5)' }
};

const tripCurrency = currentTrip.currency || currentTrip.mainCurrency || 'CNY';
// 旅程幣別是台幣時計算機改預設美金（換算外幣用）
const defaultCurrency = (tripCurrency && tripCurrency !== 'TWD') ? tripCurrency : 'USD';
let activeCurrency = defaultCurrency;
let liveRates = JSON.parse(localStorage.getItem('wallet_live_rates') || '{}');
let liveDate = localStorage.getItem('wallet_live_date') || '';
let manualRates = JSON.parse(localStorage.getItem('wallet_manual_rates') || '{}');
if (!currencies[defaultCurrency]) {
    currencies[defaultCurrency] = { label: defaultCurrency, op: 'multiply', defaultRate: 1, promptInfo: `1 ${defaultCurrency} = ? 台幣` };
}
let swapMode = false;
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

function currentRate(code) {
    if (manualRates[code] > 0) return manualRates[code];
    if (liveRates[code] > 0) return liveRates[code];
    return currencies[code].defaultRate;
}
function isManual(code) { return manualRates[code] > 0; }

async function fetchLiveRates() {
    try {
        const symbols = Object.keys(currencies).join(',');
        const res = await fetch(`https://api.frankfurter.dev/v2/rates?base=TWD&quotes=${symbols}`);
        const data = await res.json();
        if (!Array.isArray(data) || data.length === 0) throw new Error('no rates');
        const ratesByCode = {};
        data.forEach(r => { ratesByCode[r.quote] = r.rate; });
        // ratesByCode[code] = 1 台幣換多少外幣
        Object.keys(currencies).forEach(code => {
            const perTwd = ratesByCode[code];
            if (!(perTwd > 0)) return;
            liveRates[code] = currencies[code].op === 'divide'
                ? Math.round(perTwd * 10000) / 10000
                : Math.round((1 / perTwd) * 10000) / 10000;
        });
        liveDate = data[0]?.date || new Date().toISOString().split('T')[0];
        localStorage.setItem('wallet_live_rates', JSON.stringify(liveRates));
        localStorage.setItem('wallet_live_date', liveDate);
        setCurrency(activeCurrency);
    } catch (e) {
        console.warn('即時匯率抓取失敗，使用已存/預設匯率', e);
        renderFxInfo();
    }
    hideLoading();
}

function renderFxInfo() {
    const fxDisplay = document.getElementById('fx-rate-display');
    if (fxDisplay) fxDisplay.innerText = `匯率 ${activeCurrency} : ${Number(currentRate(activeCurrency)).toFixed(2)}`;
    const note = document.getElementById('fx-rate-note');
    if (note) {
        note.innerText = isManual(activeCurrency)
            ? '手動匯率（點匯率可修改）'
            : (liveDate ? `即時匯率 ${liveDate}（點匯率可手動修改）` : '預設匯率（點匯率可手動修改）');
    }
    document.getElementById('fx-reset-btn')?.classList.toggle('hidden', !isManual(activeCurrency));
}

window.setCurrency = function (code) {
    if (!currencies[code]) code = defaultCurrency;
    activeCurrency = code;
    Object.keys(currencies).forEach(c => {
        const btn = document.getElementById(`tab-${c}`);
        if (btn) {
            btn.className = c === code
                ? "flex-1 py-2 rounded-xl text-sm font-bold bg-white shadow-sm text-theme transition-all"
                : "flex-1 py-2 rounded-xl text-sm font-bold text-slate-400 transition-all";
        }
    });
    updateDisplayLabels();
    renderFxInfo();
    const display = document.getElementById('calc-display');
    if (display && display.innerText !== '0') handleCalcInput();
    else updateTwdResult(0);
};

window.toggleSwap = function () {
    swapMode = !swapMode;
    const display = document.getElementById('calc-display');
    if (display) display.innerText = '0';
    updateDisplayLabels();
    updateTwdResult(0);
};

function updateDisplayLabels() {
    const resLabel = document.getElementById('res-currency-label');
    const resUnit = document.getElementById('res-unit');
    if (swapMode) {
        if (resLabel) resLabel.innerText = activeCurrency;
        if (resUnit) resUnit.innerText = currencies[activeCurrency].label;
    } else {
        if (resLabel) resLabel.innerText = 'TWD';
        if (resUnit) resUnit.innerText = '元';
    }
}

window.appendCalc = function (val) {
    const display = document.getElementById('calc-display');
    if (!display) return;
    if (display.innerText === '0' && val !== '.') display.innerText = val;
    else display.innerText += val;
    handleCalcInput();
};

window.clearCalc = function () {
    const display = document.getElementById('calc-display');
    if (display) display.innerText = '0';
    updateTwdResult(0);
};

function handleCalcInput() {
    const input = document.getElementById('calc-display').innerText;
    const equalBtn = document.getElementById('calc-equal-btn');
    if (/[+\-*/]/.test(input.slice(1))) {
        equalBtn?.classList.remove('hidden');
        updateTwdResult(0);
    } else {
        equalBtn?.classList.add('hidden');
        const val = parseFloat(input);
        updateTwdResult(isNaN(val) ? 0 : val);
    }
}

window.performManualCalc = function () {
    const display = document.getElementById('calc-display');
    const input = display.innerText;
    if (!/^[0-9.+\-*/() ]+$/.test(input)) { alert("運算格式不正確哦"); return; }
    try {
        const result = Function('"use strict";return (' + input + ')')();
        display.innerText = Math.round(result * 10000) / 10000;
        document.getElementById('calc-equal-btn')?.classList.add('hidden');
        updateTwdResult(result);
    } catch (e) {
        alert("運算格式不正確哦");
    }
};

function updateTwdResult(val) {
    const el = document.getElementById('res-twd');
    if (!el) return;
    if (!val) { el.innerText = '0'; return; }
    const cInfo = currencies[activeCurrency];
    const rate = currentRate(activeCurrency);
    let result;
    if (!swapMode) result = cInfo.op === 'divide' ? val / rate : val * rate;
    else result = cInfo.op === 'divide' ? val * rate : val / rate;
    el.innerText = Math.round(result).toLocaleString();
}

window.changeFxRate = function () {
    const cInfo = currencies[activeCurrency];
    const newRate = prompt(`設定 ${cInfo.label} 匯率\n${cInfo.promptInfo}`, currentRate(activeCurrency));
    if (newRate !== null && !isNaN(newRate) && newRate > 0) {
        manualRates[activeCurrency] = parseFloat(newRate);
        localStorage.setItem('wallet_manual_rates', JSON.stringify(manualRates));
        setCurrency(activeCurrency);
    }
};

window.resetFxRate = function () {
    delete manualRates[activeCurrency];
    localStorage.setItem('wallet_manual_rates', JSON.stringify(manualRates));
    setCurrency(activeCurrency);
    fetchLiveRates();
};

window.addEventListener('load', () => {
    // 旅程幣別排最前面
    const tabBtn = document.getElementById(`tab-${defaultCurrency}`);
    if (tabBtn && tabBtn.parentElement) tabBtn.parentElement.prepend(tabBtn);
    setCurrency(defaultCurrency);
    fetchLiveRates();
    setTimeout(hideLoading, 4000); // 匯率抓太久也不讓載入畫面卡住
});
