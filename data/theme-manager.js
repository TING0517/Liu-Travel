import { getCurrentTripId, findTrip, resolveTheme } from './config.js';

/**
 * 主題依進行中旅程切換：
 * 中國行=江南春節（青綠朱紅、燈籠梅花水波）；釜山/韓國=海岸藍海浪；
 * 日本=櫻花粉/靛藍；自訂旅程依目的地/幣別判斷，判斷不出用中性藍。
 * 配色變數、頁首動態、載入動畫、燈籠/裝飾、標題文字都跟著旅程走。
 */

// 各主題載入動畫 markup（塞進 .travel-loader 容器）
export function loaderMarkup(theme) {
    switch (theme.loader) {
        case 'wave': // 海岸：太陽＋海鷗＋海浪
            return `<div class="loader-wave" aria-hidden="true">
                <span class="loader-sun"></span>
                <span class="loader-gull loader-gull-1"></span>
                <span class="loader-gull loader-gull-2"></span>
                <span class="loader-sea loader-sea-1"></span>
                <span class="loader-sea loader-sea-2"></span>
                <span class="loader-sea loader-sea-3"></span>
            </div>`;
        case 'sakura': // 日本：櫻花飄落＋鳥居剪影
            return `<div class="loader-sakura" aria-hidden="true">
                <span class="loader-torii"></span>
                <span class="loader-petal loader-petal-1"></span>
                <span class="loader-petal loader-petal-2"></span>
                <span class="loader-petal loader-petal-3"></span>
                <span class="loader-petal loader-petal-4"></span>
                <span class="loader-petal loader-petal-5"></span>
                <span class="loader-ground"></span>
            </div>`;
        case 'thai': // 泰國：金色寺廟塔尖＋蓮花＋金粉
            return `<div class="loader-thai" aria-hidden="true">
                <span class="loader-temple"></span>
                <span class="loader-lotus"><span></span><span></span><span></span><span></span><span></span></span>
                <span class="loader-sparkle loader-sparkle-1"></span>
                <span class="loader-sparkle loader-sparkle-2"></span>
                <span class="loader-sparkle loader-sparkle-3"></span>
            </div>`;
        case 'vietnam': // 越南：斗笠＋會安彩色燈籠
            return `<div class="loader-vietnam" aria-hidden="true">
                <span class="loader-conical-hat"></span>
                <span class="loader-hoian loader-hoian-1"></span>
                <span class="loader-hoian loader-hoian-2"></span>
                <span class="loader-hoian loader-hoian-3"></span>
                <div class="loader-ripples loader-ripples-vn"><span></span><span></span><span></span></div>
            </div>`;
        case 'plane': // 中性：飛機沿虛線航線飛＋雲朵
            return `<div class="loader-plane" aria-hidden="true">
                <span class="loader-route"></span>
                <i class="fas fa-plane loader-plane-icon"></i>
                <span class="loader-cloud loader-cloud-1"></span>
                <span class="loader-cloud loader-cloud-2"></span>
            </div>`;
        default: // 江南：福字燈籠＋西湖波紋
            return `<div class="loader-lantern" aria-hidden="true">
                <span class="lantern-string"></span><span class="lantern-cap"></span><span class="lantern-body">福</span><span class="lantern-cap"></span><span class="lantern-tassel"></span>
            </div>
            <div class="loader-ripples" aria-hidden="true"><span></span><span></span><span></span></div>`;
    }
}

let appliedTripId = null;

export function applyTheme(tripId) {
    const trip = findTrip(tripId);
    const theme = resolveTheme(trip);
    appliedTripId = trip.id;
    const root = document.documentElement;

    root.style.setProperty('--primary-color', theme.primary);
    root.style.setProperty('--secondary-color', theme.secondary);
    root.style.setProperty('--accent-color', theme.accent);
    root.style.setProperty('--theme-primary', theme.primary);
    root.style.setProperty('--theme-deep', theme.deep);
    root.style.setProperty('--theme-secondary', theme.secondary);
    root.style.setProperty('--theme-accent', theme.accent);

    document.body.classList.remove('theme-jiangnan', 'theme-coast', 'theme-sakura', 'theme-thai', 'theme-vietnam', 'theme-neutral');
    document.body.classList.add(`theme-${theme.id}`, 'theme-ready');
    document.body.dataset.theme = theme.id;

    const metaThemeColor = document.querySelector('meta[name="theme-color"]');
    if (metaThemeColor) metaThemeColor.setAttribute('content', theme.primary);

    // 頁首背景大圖示跟主題走
    const decoEl = document.getElementById('header-decoration');
    if (decoEl) decoEl.innerHTML = `<i class="fas ${trip.icon || theme.icon}"></i>`;

    // 標題文字依旅程：data-trip-name 顯示旅程名稱、data-trip-destination 顯示目的地
    document.querySelectorAll('[data-trip-name]').forEach(el => { el.innerText = trip.name; });
    document.querySelectorAll('[data-trip-destination]').forEach(el => {
        el.innerText = trip.destination || trip.name;
    });
    document.querySelectorAll('[data-current-trip-label]').forEach(el => {
        el.innerText = `目前進行中：${trip.name}`;
    });

    const titleEl = document.querySelector('header h1');
    if (titleEl && !titleEl.hasAttribute('data-no-auto-title') && !titleEl.id) {
        titleEl.innerText = trip.name;
    }

    const dayLabels = document.querySelectorAll('.day-label-highlight');
    dayLabels.forEach(el => {
        el.style.backgroundColor = `${theme.primary}15`;
        el.style.color = theme.primary;
    });

    const currencyLabels = document.querySelectorAll('[data-currency-label]');
    currencyLabels.forEach(el => {
        el.innerText = el.innerText.replace(/CNY|KRW|JPY|THB|VND|TWD/g, trip.currency || 'TWD');
    });

    // 載入動畫跟主題走（全屏 overlay 與卡片內小 loader 都換）
    document.querySelectorAll('.travel-loader').forEach(el => {
        el.innerHTML = loaderMarkup(theme);
    });
    // 載入文案：天氣頁用主題天氣文案，副文案用主題文案（標 data-keep-sub 的不動）
    const isWeather = /weather\.html$/.test(location.pathname);
    document.querySelectorAll('#loading-overlay .loading-text, .weather-loading-text').forEach(el => {
        if (isWeather) el.innerText = theme.weatherLoadingText;
    });
    document.querySelectorAll('.loading-sub:not([data-keep-sub])').forEach(el => {
        el.innerText = isWeather
            ? (trip.destination || trip.name)
            : theme.loadingSub;
    });

    // 首頁頁首封面圖（有 coverImg 的旅程；無封面圖用主題漸層）
    const header = document.getElementById('main-header');
    if (header) {
        if (trip.coverImg) {
            header.style.backgroundImage =
                `linear-gradient(180deg, rgba(10,30,40,.35), rgba(10,30,40,.78)), url("${trip.coverImg}")`;
            header.style.backgroundSize = 'cover';
            header.style.backgroundPosition = 'center 35%';
        } else {
            header.style.backgroundImage = '';
        }
    }
    return { trip, theme };
}

function currentPageTripId() {
    const urlParams = new URLSearchParams(window.location.search);
    return urlParams.get('tripId') || getCurrentTripId();
}

// module deferred 執行時 body 已存在，立即套用避免載入畫面閃到舊主題
applyTheme(currentPageTripId());

// 切換進行中旅程後，頁面喚醒/重開要套新主題：
// 若進行中旅程已變更（且本頁不是指定 tripId 的歷史頁），重新載入整頁讓資料與主題一起切換
function checkTripChanged() {
    const urlParams = new URLSearchParams(window.location.search);
    if (urlParams.get('tripId')) return;
    if (appliedTripId && getCurrentTripId() !== appliedTripId) location.reload();
}
window.addEventListener('pageshow', checkTripChanged);
document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') checkTripChanged();
});
