// --- WEATHER LOGIC ---
// 天氣地區跟著進行中旅程切換：內建旅程用 config 的 weatherCities；
// 自訂旅程依目的地文字拆城市，用 Open-Meteo geocoding 查座標（快取 localStorage），
// 查不到/沒填目的地時顯示提示。上方地點切換列點擊切換下方詳情。
import { getCurrentTripId, findTrip, resolveTheme, resolveCountry } from './data/config.js';
import { loaderMarkup } from './data/theme-manager.js';

const tripId = getCurrentTripId();
const currentTrip = findTrip(tripId);
const theme = resolveTheme(currentTrip);
const CITY_ACCENTS = [theme.primary, theme.accent, theme.deep, '#8a7a52'];
const cityNamesField = (currentTrip.weatherCityNames || []).filter(Boolean);
const configCities = currentTrip.weatherCities || [];
const withAccent = list => list.map((c, i) => ({ ...c, accent: CITY_ACCENTS[i % CITY_ACCENTS.length] }));
// 欄位城市先對照 config 已知座標（名稱相同或互為前綴，如「蘇州」對「蘇州市」），
// 對得上就直接用，不必 geocoding——「杭州西湖」「烏鎮」這類名字 geocoding 查不到，
// 之前修改旅程把預填城市存成覆寫後，天氣就只剩 geocoding 查得到的那一個。
function configCityFor(name) {
    return configCities.find(c => c.name === name)
        || configCities.find(c => c.name.startsWith(name) || name.startsWith(c.name.replace(/市$/, '')))
        || null;
}
let CITIES = [];
let citiesReady = false;
let citiesError = '';
if (!cityNamesField.length) {
    CITIES = withAccent(configCities);
    citiesReady = CITIES.length > 0;
} else if (cityNamesField.every(name => configCityFor(name))) {
    CITIES = withAccent(cityNamesField.map(name => ({ ...configCityFor(name), name })));
    citiesReady = true;
}

const COUNTRY_CODES = { china: 'CN', japan: 'JP', korea: 'KR', thailand: 'TH', vietnam: 'VN' };
async function geocodeCity(name) {
    // 原名查不到再試去掉「市」或景點後綴的寫法；結果優先挑旅程所在國家
    // （「上海市」geocoding 第一個結果在美國，不挑國家會查錯地方）
    const variants = [...new Set([name, name.replace(/市$/, ''), name.replace(/(西湖|東湖|南湖|北湖)$/, '')])]
        .filter(v => v.length >= 2);
    const wantCode = COUNTRY_CODES[resolveCountry(currentTrip)];
    for (const variant of variants) {
        try {
            const res = await fetch(`https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(variant)}&count=5&language=zh&format=json`);
            const data = await res.json();
            const results = (data && data.results) || [];
            const r = (wantCode && results.find(x => x.country_code === wantCode)) || results[0];
            if (r) return { name, lat: r.latitude, lng: r.longitude, timezone: r.timezone };
        } catch (e) { console.error(`Geocoding ${name} failed`, e); }
    }
    return null;
}

async function resolveCustomCities() {
    if (citiesReady) return;
    const names = cityNamesField.length ? cityNamesField
        : String(currentTrip.destination || '')
            .split(/[・、,，/／\s]+/).map(x => x.trim()).filter(Boolean);
    if (!names.length) { citiesError = 'no-destination'; return; }
    const cacheKey = `weatherCities_${tripId}`;
    try {
        const cached = JSON.parse(localStorage.getItem(cacheKey) || 'null');
        // 快取必須涵蓋全部城市才用；之前部分城市查不到也存了快取，會永遠只剩查得到的那幾個
        if (cached && cached.names.join('|') === names.join('|') && cached.cities.length === names.length) {
            CITIES = cached.cities; citiesReady = true; return;
        }
    } catch (e) { /* 快取壞掉就重查 */ }
    const found = [];
    for (const name of names) {
        const known = configCityFor(name);
        const city = known ? { ...known, name } : await geocodeCity(name);
        if (city) found.push(city); // 查不到的城市略過，不讓其他城市消失
    }
    if (found.length) {
        CITIES = withAccent(found);
        citiesReady = true;
        if (found.length === names.length) {
            try { localStorage.setItem(cacheKey, JSON.stringify({ names, cities: CITIES })); } catch (e) { /* 忽略 */ }
        }
    } else if (configCities.length) {
        CITIES = withAccent(configCities); // 欄位城市全查不到時退回 config 預設城市
        citiesReady = true;
    } else {
        citiesError = 'not-found';
    }
}

// 依旅遊日期自動切換城市：有 weatherSchedule 照表；沒有就把旅程天數平均分給各城市。
// 出發前預設第一站；旅程結束後停在最後一站。
function autoCityIndex(today = new Date()) {
    if (!CITIES.length) return 0;
    const key = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`;
    const schedule = currentTrip.weatherSchedule;
    if (schedule && schedule.length) {
        const clamp = i => Math.max(0, Math.min(CITIES.length - 1, i));
        if (key < schedule[0].from) return clamp(schedule[0].city);
        for (const seg of schedule) if (key >= seg.from && key <= seg.to) return clamp(seg.city);
        return clamp(schedule[schedule.length - 1].city);
    }
    if (key < currentTrip.startDate) return 0;
    if (key > currentTrip.endDate) return CITIES.length - 1;
    const start = new Date(currentTrip.startDate + 'T00:00:00');
    const end = new Date(currentTrip.endDate + 'T00:00:00');
    const totalDays = Math.max(1, Math.round((end - start) / 86400000) + 1);
    const dayIndex = Math.floor((new Date(key + 'T00:00:00') - start) / 86400000);
    return Math.min(CITIES.length - 1, Math.floor(dayIndex / totalDays * CITIES.length));
}
let todayCityIndex = 0;
let selectedIndex = 0;
function initSelection() {
    todayCityIndex = autoCityIndex();
    selectedIndex = todayCityIndex;
    // 用戶本次手動切換過（sessionStorage 標記，依旅程分開）就尊重手動選擇
    try {
        if (sessionStorage.getItem(`weatherManualSelect_${tripId}`) === '1') {
            const saved = parseInt(localStorage.getItem(`weatherCityIndex_${tripId}`), 10);
            if (saved >= 0 && saved < CITIES.length) selectedIndex = saved;
        }
    } catch (e) { /* 儲存不可用時用自動城市 */ }
}

let weatherData = []; // undefined=載入中, null=失敗（城市確定後初始化）
let weatherInitialLoadDone = false;
// 載入畫面最短顯示 1.3 秒：載入太快也看得到主題動畫，載入慢不額外拖延
const LOADING_MIN_MS = 1300;
let loadingHideTimer = null;
function hideLoading() {
    const overlay = document.getElementById('loading-overlay');
    if (!overlay || overlay.classList.contains('hidden')) return;
    const wait = Math.max(0, LOADING_MIN_MS - performance.now());
    clearTimeout(loadingHideTimer);
    loadingHideTimer = setTimeout(() => overlay.classList.add('hidden'), wait);
}


function renderTabs() {
    const tabs = document.getElementById('weather-tabs');
    if (!tabs) return;
    tabs.dataset.count = CITIES.length;
    tabs.innerHTML = CITIES.map((city, i) => {
        const data = weatherData[i];
        const temp = data && data.current ? `${Math.round(data.current.temperature_2m)}°` : '--°';
        const icon = data && data.current ? getWeatherIcon(data.current.weather_code) : 'fa-cloud';
        const active = i === selectedIndex;
        return `<button type="button" role="tab" aria-selected="${active}"
            class="weather-tab${active ? ' weather-tab-active' : ''}" style="--city-accent:${city.accent}"
            onclick="selectCity(${i})">
            <span class="weather-tab-name"><i class="fas fa-location-dot weather-today-pin${i === todayCityIndex ? '' : ' weather-today-pin-hidden'}" ${i === todayCityIndex ? 'title="今日所在" aria-label="今日所在"' : 'aria-hidden="true"'}></i><span>${city.name}</span><i class="fas fa-location-dot weather-today-pin weather-today-pin-hidden" aria-hidden="true"></i></span>
            <span class="weather-tab-temp"><i class="fas ${icon}"></i> ${temp}</span>
        </button>`;
    }).join('');
}

window.selectCity = function (i) {
    selectedIndex = i;
    try {
        localStorage.setItem(`weatherCityIndex_${tripId}`, String(i));
        sessionStorage.setItem(`weatherManualSelect_${tripId}`, '1');
    } catch (e) { /* 忽略 */ }
    renderTabs();
    renderDetail();
};

function renderDetail() {
    const container = document.getElementById('weather-container');
    if (!container) return;
    const city = CITIES[selectedIndex];
    const data = weatherData[selectedIndex];
    if (data === undefined) {
        container.innerHTML = `<div class="glass-card p-10 rounded-[2.5rem] text-center">
            <div class="travel-loader travel-loader-sm" aria-hidden="true">${loaderMarkup(theme)}</div>
            <p class="loading-text">正在看${city.name}的天空…</p>
            <p class="loading-sub" data-keep-sub>雲來雲去，馬上就好</p>
        </div>`;
        return;
    }
    container.innerHTML = renderCity(city, data);
}

async function fetchWeather() {
    await resolveCustomCities();
    if (!citiesReady) {
        renderTabs();
        const container = document.getElementById('weather-container');
        if (container) container.innerHTML = `<section class="weather-detail wx-cloudy text-white rounded-[2.5rem] p-6 shadow-xl">
            <h2 class="text-2xl font-black mb-2">${currentTrip.name}</h2>
            <p class="text-sky-100 font-medium mb-4">${citiesError === 'no-destination'
                ? '這趟旅程還沒填天氣城市，管理者填了之後就能看當地天氣。'
                : '天氣城市座標查不到，請確認城市名稱後再試一次。'}</p>
            <a href="history.html" class="loading-retry-btn inline-block">去歷史旅程</a>
        </section>`;
        if (!weatherInitialLoadDone) { weatherInitialLoadDone = true; hideLoading(); }
        return;
    }
    if (weatherData.length !== CITIES.length) {
        weatherData = new Array(CITIES.length).fill(undefined);
        initSelection();
    }
    renderTabs();
    renderDetail();
    await Promise.all(CITIES.map(async (city, i) => {
        try {
            const url = `https://api.open-meteo.com/v1/forecast?latitude=${city.lat}&longitude=${city.lng}`
                + `&current=temperature_2m,relative_humidity_2m,apparent_temperature,weather_code`
                + `&hourly=temperature_2m,precipitation_probability,weather_code`
                + `&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max`
                + `&timezone=${encodeURIComponent(city.timezone || currentTrip.timezone || 'auto')}&forecast_days=8`;
            const res = await fetch(url);
            if (!res.ok) throw new Error(res.status);
            weatherData[i] = await res.json();
        } catch (e) {
            console.error(`Weather for ${city.name} failed`, e);
            weatherData[i] = null;
        }
        renderTabs();
        if (i === selectedIndex) renderDetail();
    }));
    // 首次載入完成才收全屏載入畫面（最短顯示時間由 hideLoading 處理）；之後切換地點/重試不再蓋全屏
    if (!weatherInitialLoadDone) { weatherInitialLoadDone = true; hideLoading(); }
}

function renderCity(city, data) {
    if (!data || !data.current) {
        return `<section class="weather-detail wx-cloudy text-white rounded-[2.5rem] p-6 shadow-xl">
            <h2 class="text-2xl font-black mb-2">${city.name}</h2>
            <p class="text-sky-100 font-medium mb-4">天氣資料暫時抓不到，<br>請檢查網路後再試一次。</p>
            <button type="button" class="loading-retry-btn" onclick="retryWeather()">重新載入天氣</button>
        </section>`;
    }
    const cur = data.current;
    const hourly = data.hourly;
    const daily = data.daily;
    const now = new Date();
    let hourlyHtml = '';
    let shown = 0;
    for (let i = 0; i < hourly.time.length && shown < 24; i++) {
        const t = new Date(hourly.time[i]);
        if (t < new Date(now.getTime() - 60 * 60 * 1000)) continue;
        shown++;
        const label = t.getHours() === 0 ? `${t.getMonth() + 1}/${t.getDate()}` : `${t.getHours()}:00`;
        hourlyHtml += `
            <div class="flex-shrink-0 flex flex-col items-center bg-white/10 backdrop-blur-md rounded-2xl py-4 px-3 min-w-[70px] border border-white/5">
                <span class="text-[11px] font-bold text-white/70 mb-2">${label}</span>
                <i class="fas ${getWeatherIcon(hourly.weather_code[i])} text-lg text-white mb-2"></i>
                <span class="text-base font-black text-white mb-1">${Math.round(hourly.temperature_2m[i])}°</span>
                <span class="text-[10px] text-sky-200 font-bold"><i class="fas fa-droplet"></i> ${hourly.precipitation_probability?.[i] ?? 0}%</span>
            </div>`;
    }
    const dailyHtml = daily.time.map((dateStr, i) => {
        const d = new Date(dateStr + 'T00:00:00');
        const weekday = ['日', '一', '二', '三', '四', '五', '六'][d.getDay()];
        return `
            <div class="flex items-center justify-between py-2.5 border-b border-white/10 last:border-0">
                <span class="font-bold w-24">${i === 0 ? '今天' : `週${weekday}`} ${d.getMonth() + 1}/${d.getDate()}</span>
                <span class="flex items-center gap-2 text-sky-100"><i class="fas ${getWeatherIcon(daily.weather_code[i])}"></i>${getWmoWeatherDesc(daily.weather_code[i])}</span>
                <span class="text-sky-200 text-sm font-bold"><i class="fas fa-droplet"></i> ${daily.precipitation_probability_max?.[i] ?? 0}%</span>
                <span class="font-black">${Math.round(daily.temperature_2m_min[i])}° ~ ${Math.round(daily.temperature_2m_max[i])}°</span>
            </div>`;
    }).join('');

    return `
    <section class="weather-detail ${getWeatherThemeClass(cur.weather_code)} text-white rounded-[2.5rem] p-6 shadow-xl relative overflow-hidden">
        <div class="flex items-start justify-between gap-4 mb-1">
            <div>
                <h2 class="text-2xl font-black">${city.name}</h2>
                <p class="text-sky-100 font-medium">${getWmoWeatherDesc(cur.weather_code)}</p>
            </div>
            <span class="text-6xl font-black tracking-tighter">${Math.round(cur.temperature_2m)}<sup class="text-3xl ml-1">°C</sup></span>
        </div>
        <p class="text-sm text-sky-100 font-medium mb-5">體感 ${Math.round(cur.apparent_temperature)}°C · 濕度 ${cur.relative_humidity_2m}% · 今日降雨機率 ${daily.precipitation_probability_max?.[0] ?? 0}%</p>
        <div class="pt-4 border-t border-white/20">
            <span class="text-xs font-black text-white/50 uppercase tracking-[0.2em]">今日逐小時</span>
            <div class="flex overflow-x-auto gap-3 pb-3 pt-3 hide-scrollbar">${hourlyHtml}</div>
        </div>
        <div class="pt-4 border-t border-white/20">
            <span class="text-xs font-black text-white/50 uppercase tracking-[0.2em]">未來 8 天</span>
            <div class="pt-2">${dailyHtml}</div>
        </div>
    </section>`;
}

// 依天氣狀況給詳情卡柔和色調：與進行中旅程主題同色系（CSS 變數），只低調區分狀況
function getWeatherThemeClass(code) {
    if ([0, 1].includes(code)) return 'wx-sunny';
    if ([2, 3].includes(code)) return 'wx-cloudy';
    if ([45, 48].includes(code)) return 'wx-fog';
    if ([71, 73, 75, 77, 85, 86].includes(code)) return 'wx-snow';
    if ([95, 96, 99].includes(code)) return 'wx-storm';
    return 'wx-rain';
}

function getWmoWeatherDesc(code) {
    const mapping = { 0: '晴朗', 1: '晴時多雲', 2: '多雲', 3: '陰天', 45: '霧', 48: '霧凇', 51: '毛毛雨', 53: '毛毛雨', 55: '毛毛雨', 56: '凍毛毛雨', 57: '凍毛毛雨', 61: '小雨', 63: '雨', 65: '大雨', 66: '凍雨', 67: '凍雨', 71: '小雪', 73: '雪', 75: '大雪', 77: '雪粒', 80: '陣雨', 81: '陣雨', 82: '強陣雨', 85: '陣雪', 86: '陣雪', 95: '雷雨', 96: '雷雨夾雹', 99: '雷雨夾雹' };
    return mapping[code] || '未知';
}

function getWeatherIcon(code) {
    if ([0, 1].includes(code)) return 'fa-sun';
    if ([2, 3].includes(code)) return 'fa-cloud-sun';
    if ([45, 48].includes(code)) return 'fa-smog';
    if ([71, 73, 75, 77, 85, 86].includes(code)) return 'fa-snowflake';
    if ([95, 96, 99].includes(code)) return 'fa-cloud-bolt';
    if ([51, 53, 55, 56, 57, 61, 63, 65, 66, 67, 80, 81, 82].includes(code)) return 'fa-cloud-showers-heavy';
    return 'fa-cloud';
}

window.addEventListener('load', fetchWeather);

window.retryWeather = function () {
    for (let i = 0; i < weatherData.length; i++) weatherData[i] = undefined;
    fetchWeather();
};
