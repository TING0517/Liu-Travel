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
        case 'wave': // 海岸：太陽＋海鷗＋全寬海浪（波浪填滿畫面寬度、融入背景，無方形邊界）
            return `<div class="loader-wave" aria-hidden="true">
                <svg class="loader-sky" viewBox="0 0 300 120" preserveAspectRatio="xMidYMax meet">
                    <circle class="loader-sun-svg" cx="150" cy="62" r="27" fill="#FFB703"/>
                    <circle cx="150" cy="62" r="38" fill="none" stroke="rgba(255,183,3,.35)" stroke-width="7"/>
                    <path class="loader-gull-svg g1" d="M52 44 q11-11 22 0 q11-11 22 0" fill="none" stroke="#0077B6" stroke-width="4" stroke-linecap="round"/>
                    <path class="loader-gull-svg g2" d="M206 30 q9-9 18 0 q9-9 18 0" fill="none" stroke="#0096C7" stroke-width="3.5" stroke-linecap="round"/>
                    <path class="loader-gull-svg g3" d="M232 66 q7-7 14 0 q7-7 14 0" fill="none" stroke="#48CAE4" stroke-width="3" stroke-linecap="round"/>
                </svg>
                <div class="loader-sea-full">
                    <svg class="loader-sea-layer sea-a" viewBox="0 0 1200 120" preserveAspectRatio="none"><path d="M0 55 Q75 25 150 55 T300 55 T450 55 T600 55 T750 55 T900 55 T1050 55 T1200 55 V120 H0 Z" fill="rgba(0,180,216,.40)"/></svg>
                    <svg class="loader-sea-layer sea-b" viewBox="0 0 1200 120" preserveAspectRatio="none"><path d="M0 65 Q75 35 150 65 T300 65 T450 65 T600 65 T750 65 T900 65 T1050 65 T1200 65 V120 H0 Z" fill="rgba(0,119,182,.55)"/></svg>
                    <svg class="loader-sea-layer sea-c" viewBox="0 0 1200 120" preserveAspectRatio="none"><path d="M0 78 Q75 50 150 78 T300 78 T450 78 T600 78 T750 78 T900 78 T1050 78 T1200 78 V120 H0 Z" fill="#0077B6"/></svg>
                </div>
            </div>`;
        case 'sakura': { // 日本：鳥居＋櫻花枝，花瓣散布全畫面自然飄落（不同位置/大小/速度/搖擺）
            const petals = [
                [4,9,11,0],[12,14,8.5,-3.2],[20,8,12,-6.5],[29,16,9.5,-1.8],[38,10,13,-8.1],
                [47,13,8,-4.6],[56,9,11.5,-2.4],[64,15,9,-7.3],[73,8,12.5,-5.5],[81,12,8.8,-.9],
                [89,10,11,-6.9],[95,14,9.8,-3.8],[16,11,10.5,-9.4],[68,9,12,-1.2]
            ].map(([left,size,dur,delay],i)=>
                `<span class="loader-petal" style="left:${left}%;width:${size}px;height:${size}px;animation-duration:${dur}s;animation-delay:${delay}s;opacity:${.65+(i%4)*.1}"></span>`).join('');
            return `<div class="loader-sakura" aria-hidden="true">
                <div class="loader-petals">${petals}</div>
                <svg class="loader-scene" viewBox="0 0 300 170" preserveAspectRatio="xMidYMax meet">
                    <path d="M300 6 Q238 26 196 58" fill="none" stroke="#6B4A3A" stroke-width="7" stroke-linecap="round"/>
                    <path d="M252 22 Q226 20 206 34" fill="none" stroke="#6B4A3A" stroke-width="4" stroke-linecap="round"/>
                    <g fill="#F6B8CC"><circle cx="286" cy="14" r="17"/><circle cx="258" cy="24" r="14"/><circle cx="228" cy="40" r="12"/><circle cx="202" cy="56" r="10"/><circle cx="272" cy="38" r="11"/></g>
                    <g fill="#FBDCE6"><circle cx="280" cy="10" r="9"/><circle cx="250" cy="20" r="8"/><circle cx="220" cy="36" r="7"/></g>
                    <g class="loader-torii-svg">
                        <path d="M82 52 Q150 38 218 52 L214 66 Q150 54 86 66 Z" fill="#C94F6D"/>
                        <rect x="98" y="82" width="104" height="9" rx="3" fill="#C94F6D"/>
                        <rect x="104" y="62" width="13" height="88" rx="4" fill="#A83A56"/>
                        <rect x="183" y="62" width="13" height="88" rx="4" fill="#A83A56"/>
                        <rect x="144" y="60" width="12" height="24" rx="3" fill="#A83A56"/>
                    </g>
                    <ellipse cx="150" cy="154" rx="105" ry="13" fill="rgba(243,198,211,.75)"/>
                    <g fill="#F28BB0" opacity=".8"><ellipse cx="92" cy="152" rx="9" ry="4"/><ellipse cx="138" cy="158" rx="11" ry="4"/><ellipse cx="196" cy="152" rx="8" ry="4"/></g>
                </svg>
            </div>`;
        }
        case 'thai': // 泰國：金色佛塔群（中央高塔＋兩側小塔）＋蓮花池，一眼看出泰式寺廟
            return `<div class="loader-thai" aria-hidden="true">
                <svg class="loader-scene" viewBox="0 0 300 175" preserveAspectRatio="xMidYMax meet">
                    <defs><linearGradient id="thaiGold" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0" stop-color="#F7DC8A"/><stop offset=".55" stop-color="#D9A93B"/><stop offset="1" stop-color="#A87B1E"/>
                    </linearGradient></defs>
                    <circle cx="150" cy="58" r="42" fill="rgba(245,214,123,.35)"/>
                    <g class="loader-wat">
                        <path d="M66 138 L74 96 L80 78 L86 96 L94 138 Z" fill="url(#thaiGold)"/>
                        <path d="M80 52 L84 78 L76 78 Z" fill="#8A6D1F"/>
                        <path d="M206 138 L214 96 L220 78 L226 96 L234 138 Z" fill="url(#thaiGold)"/>
                        <path d="M220 52 L224 78 L216 78 Z" fill="#8A6D1F"/>
                        <path d="M118 142 L128 92 L138 66 L146 40 L150 16 L154 40 L162 66 L172 92 L182 142 Z" fill="url(#thaiGold)"/>
                        <path d="M150 4 L154 20 L146 20 Z" fill="#8A6D1F"/>
                        <g fill="none" stroke="rgba(122,84,10,.55)" stroke-width="3">
                            <path d="M136 72 Q150 80 164 72"/><path d="M131 94 Q150 103 169 94"/><path d="M125 118 Q150 128 175 118"/>
                        </g>
                        <path d="M104 142 Q150 128 196 142 L204 152 L96 152 Z" fill="#7A5410"/>
                        <rect x="88" y="150" width="124" height="8" rx="3" fill="#5B2A86"/>
                    </g>
                    <g class="loader-lotus-svg">
                        <ellipse cx="150" cy="166" rx="112" ry="9" fill="rgba(14,124,134,.28)"/>
                        <path d="M150 146 Q162 160 150 168 Q138 160 150 146Z" fill="#F4A4C2"/>
                        <path d="M132 150 Q146 158 140 168 Q126 164 132 150Z" fill="#E87FA9"/>
                        <path d="M168 150 Q174 164 160 168 Q154 158 168 150Z" fill="#E87FA9"/>
                        <ellipse cx="104" cy="166" rx="20" ry="6" fill="#2E9E7B"/>
                        <ellipse cx="198" cy="166" rx="20" ry="6" fill="#2E9E7B"/>
                    </g>
                    <g class="loader-sparkles" fill="#C99700"><circle cx="52" cy="52" r="3"/><circle cx="248" cy="44" r="3.5"/><circle cx="228" cy="92" r="2.5"/><circle cx="70" cy="102" r="2.5"/></g>
                </svg>
            </div>`;
        case 'vietnam': // 越南：會安古鎮黃牆店屋＋彩色燈籠串＋河面小船，形狀清楚
            return `<div class="loader-vietnam" aria-hidden="true">
                <svg class="loader-scene" viewBox="0 0 300 175" preserveAspectRatio="xMidYMax meet">
                    <g>
                        <rect x="38" y="66" width="62" height="76" fill="#E3B34E"/>
                        <rect x="104" y="54" width="92" height="88" fill="#D9A441"/>
                        <rect x="200" y="70" width="62" height="72" fill="#EBC26A"/>
                        <path d="M30 68 L69 44 L108 68 Z" fill="#8A5A2B"/>
                        <path d="M96 56 L150 28 L204 56 Z" fill="#7C4A1E"/>
                        <path d="M192 72 L231 50 L270 72 Z" fill="#8A5A2B"/>
                        <g fill="#6B4A12"><rect x="56" y="92" width="26" height="50" rx="12"/><rect x="132" y="86" width="36" height="56" rx="16"/><rect x="218" y="96" width="26" height="46" rx="12"/></g>
                        <g fill="#FFF3D6" opacity=".9"><rect x="48" y="76" width="14" height="12" rx="2"/><rect x="112" y="64" width="16" height="13" rx="2"/><rect x="172" y="64" width="16" height="13" rx="2"/><rect x="238" y="80" width="14" height="12" rx="2"/></g>
                    </g>
                    <g class="loader-lantern-string">
                        <path d="M14 26 Q150 58 286 22" fill="none" stroke="#7C4A1E" stroke-width="2.5"/>
                        <g class="vn-lantern" style="transform-origin:52px 36px"><line x1="52" y1="34" x2="52" y2="44" stroke="#7C4A1E" stroke-width="2"/><ellipse cx="52" cy="58" rx="13" ry="16" fill="#C0392B"/><path d="M46 74 l3 10 M52 75 v11 M58 74 l-3 10" stroke="#C0392B" stroke-width="2.5"/></g>
                        <g class="vn-lantern" style="transform-origin:112px 46px;animation-delay:.5s"><line x1="112" y1="44" x2="112" y2="54" stroke="#7C4A1E" stroke-width="2"/><ellipse cx="112" cy="68" rx="13" ry="16" fill="#E8A13C"/><path d="M106 84 l3 10 M112 85 v11 M118 84 l-3 10" stroke="#E8A13C" stroke-width="2.5"/></g>
                        <g class="vn-lantern" style="transform-origin:172px 46px;animation-delay:1s"><line x1="172" y1="44" x2="172" y2="54" stroke="#7C4A1E" stroke-width="2"/><ellipse cx="172" cy="68" rx="13" ry="16" fill="#2E8B74"/><path d="M166 84 l3 10 M172 85 v11 M178 84 l-3 10" stroke="#2E8B74" stroke-width="2.5"/></g>
                        <g class="vn-lantern" style="transform-origin:232px 34px;animation-delay:1.5s"><line x1="232" y1="32" x2="232" y2="42" stroke="#7C4A1E" stroke-width="2"/><ellipse cx="232" cy="56" rx="13" ry="16" fill="#D96B9B"/><path d="M226 72 l3 10 M232 73 v11 M238 72 l-3 10" stroke="#D96B9B" stroke-width="2.5"/></g>
                    </g>
                    <path d="M0 150 Q40 140 80 150 T160 150 T240 150 T320 150 V175 H0Z" fill="rgba(31,111,91,.55)"/>
                    <g class="loader-boat">
                        <path d="M104 152 L196 152 L182 166 L118 166 Z" fill="#7C4A1E"/>
                        <path d="M150 128 L172 152 L128 152 Z" fill="#E3C26A"/>
                        <path d="M150 128 L150 152" stroke="#A87B1E" stroke-width="2"/>
                        <circle cx="196" cy="144" r="6" fill="#C0392B"/>
                    </g>
                </svg>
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
