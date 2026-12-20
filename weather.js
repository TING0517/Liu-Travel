// --- WEATHER LOGIC ---
// 上方四地點切換列（杭州西湖 / 烏鎮 / 蘇州市 / 上海市），點擊切換下方詳情
// Open-Meteo，Asia/Shanghai
const CITIES = [
    { name: '杭州西湖', lat: 30.2431, lng: 120.1505, accent: '#0e6b5c' },
    { name: '烏鎮', lat: 30.745, lng: 120.491, accent: '#5b7a8c' },
    { name: '蘇州市', lat: 31.2989, lng: 120.5853, accent: '#a85d68' },
    { name: '上海市', lat: 31.2304, lng: 121.4737, accent: '#c0392b' }
];

// 依旅遊日期自動切換城市：每趟旅程一張「日期 → 城市 index」對應表，未來旅程照格式加即可。
// 2027 中國行：1/30 杭州、1/31 烏鎮（一日遊）、2/1 杭州、2/2 蘇州（白天靈隱寺、傍晚抵蘇州，
// 以當晚住宿城市為準）、2/3 蘇州、2/4 上海（當天移往上海）、2/5–2/7 上海。
// 出發前預設第一站杭州西湖；旅程結束後停在最後一站上海市。
const TRIP_CITY_SCHEDULES = {
    '2027_china': [
        { from: '2027-01-30', to: '2027-01-30', city: 0 },
        { from: '2027-01-31', to: '2027-01-31', city: 1 },
        { from: '2027-02-01', to: '2027-02-01', city: 0 },
        { from: '2027-02-02', to: '2027-02-03', city: 2 },
        { from: '2027-02-04', to: '2027-02-07', city: 3 }
    ]
};
function autoCityIndex(today = new Date()) {
    let tripId = '2027_china';
    try { tripId = localStorage.getItem('currentTripId') || tripId; } catch (e) { /* 用預設 */ }
    const schedule = TRIP_CITY_SCHEDULES[tripId];
    if (!schedule || !schedule.length) return 0;
    const key = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`;
    if (key < schedule[0].from) return schedule[0].city;
    for (const seg of schedule) if (key >= seg.from && key <= seg.to) return seg.city;
    return schedule[schedule.length - 1].city;
}
const todayCityIndex = autoCityIndex();

// 預設依旅遊日期自動選城市；用戶本次手動切換過（sessionStorage 標記）就尊重手動選擇，不被自動蓋掉
let selectedIndex = todayCityIndex;
try {
    if (sessionStorage.getItem('weatherManualSelect') === '1') {
        const saved = parseInt(localStorage.getItem('weatherCityIndex'), 10);
        if (saved >= 0 && saved < CITIES.length) selectedIndex = saved;
    }
} catch (e) { /* 儲存不可用時用自動城市 */ }
const weatherData = new Array(CITIES.length).fill(undefined); // undefined=載入中, null=失敗
let weatherInitialLoadDone = false;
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


function renderTabs() {
    const tabs = document.getElementById('weather-tabs');
    if (!tabs) return;
    tabs.innerHTML = CITIES.map((city, i) => {
        const data = weatherData[i];
        const temp = data && data.current ? `${Math.round(data.current.temperature_2m)}°` : '--°';
        const icon = data && data.current ? getWeatherIcon(data.current.weather_code) : 'fa-cloud';
        const active = i === selectedIndex;
        return `<button type="button" role="tab" aria-selected="${active}"
            class="weather-tab${active ? ' weather-tab-active' : ''}" style="--city-accent:${city.accent}"
            onclick="selectCity(${i})">
            <span class="weather-tab-name"><i class="fas fa-location-dot weather-today-pin${i === todayCityIndex ? '' : ' weather-today-pin-hidden'}" ${i === todayCityIndex ? 'title="今日所在" aria-label="今日所在"' : 'aria-hidden="true"'}></i>${city.name}</span>
            <span class="weather-tab-temp"><i class="fas ${icon}"></i> ${temp}</span>
        </button>`;
    }).join('');
}

function selectCity(i) {
    selectedIndex = i;
    try {
        localStorage.setItem('weatherCityIndex', String(i));
        sessionStorage.setItem('weatherManualSelect', '1');
    } catch (e) { /* 忽略 */ }
    renderTabs();
    renderDetail();
}

function renderDetail() {
    const container = document.getElementById('weather-container');
    if (!container) return;
    const city = CITIES[selectedIndex];
    const data = weatherData[selectedIndex];
    if (data === undefined) {
        container.innerHTML = `<div class="glass-card p-10 rounded-[2.5rem] text-center">
            <div class="travel-loader travel-loader-sm" aria-hidden="true">
                <div class="loader-lantern"><span class="lantern-string"></span><span class="lantern-cap"></span><span class="lantern-body">福</span><span class="lantern-cap"></span><span class="lantern-tassel"></span></div>
                <div class="loader-ripples"><span></span><span></span><span></span></div>
            </div>
            <p class="loading-text">正在看${city.name}的天空…</p>
            <p class="loading-sub">雲來雲去，馬上就好</p>
        </div>`;
        return;
    }
    container.innerHTML = renderCity(city, data);
}

async function fetchWeather() {
    renderTabs();
    renderDetail();
    await Promise.all(CITIES.map(async (city, i) => {
        try {
            const url = `https://api.open-meteo.com/v1/forecast?latitude=${city.lat}&longitude=${city.lng}`
                + `&current=temperature_2m,relative_humidity_2m,apparent_temperature,weather_code`
                + `&hourly=temperature_2m,precipitation_probability,weather_code`
                + `&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max`
                + `&timezone=Asia%2FShanghai&forecast_days=8`;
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

// 依天氣狀況給詳情卡柔和色調：與江南青綠/朱紅/米白 UI 同色系，只低調區分狀況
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
