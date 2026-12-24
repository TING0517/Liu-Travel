// 這裡是所有行程的註冊表
export const trips = [
    {
        id: '2027_china',
        name: '2027杭州蘇州上海之旅',
        startDate: '2027-01-30',
        endDate: '2027-02-07',
        coverImg: './img/2027_china.svg',
        theme: 'jiangnan',
        destination: '杭州・烏鎮・蘇州・上海',
        primaryColor: '#0E6B5C',
        secondaryColor: '#D9EAD3',
        accentColor: '#C0392B',
        currency: 'CNY',
        fxRate: 4.94,
        fxOperator: 'multiply',
        icon: 'fa-fan',
        country: 'china',
        timezone: 'Asia/Shanghai',
        weatherCities: [
            { name: '杭州西湖', lat: 30.2431, lng: 120.1505 },
            { name: '烏鎮', lat: 30.745, lng: 120.491 },
            { name: '蘇州市', lat: 31.2989, lng: 120.5853 },
            { name: '上海市', lat: 31.2304, lng: 121.4737 }
        ],
        // 依旅遊日期自動切城市：1/30 杭州、1/31 烏鎮（一日遊）、2/1 杭州、
        // 2/2 蘇州（白天靈隱寺、傍晚抵蘇州，以當晚住宿城市為準）、2/3 蘇州、2/4–2/7 上海
        weatherSchedule: [
            { from: '2027-01-30', to: '2027-01-30', city: 0 },
            { from: '2027-01-31', to: '2027-01-31', city: 1 },
            { from: '2027-02-01', to: '2027-02-01', city: 0 },
            { from: '2027-02-02', to: '2027-02-03', city: 2 },
            { from: '2027-02-04', to: '2027-02-07', city: 3 }
        ],
        // 今日住宿預設設定（獨立於行程裡的住宿項目，管理者以鉛筆修改後存雲端覆寫）
        hotels: [
            { name: '漢庭飯店（杭州西湖中國美院店）', startDay: 1, endDay: 3 },
            { name: '蘇州吳宮泛太平洋酒店', startDay: 4, endDay: 5 },
            { name: '如家精選飯店（徐家匯上海體育館地鐵站店）', startDay: 6, endDay: 8 }
        ],
        flights: []
    },
    {
        id: '2026_kobe_kyoto_osaka',
        name: '2026神戶京都大阪',
        startDate: '2026-09-10',
        endDate: '2026-09-16',
        coverImg: './img/2026_kobe_kyoto_osaka.svg',
        theme: 'sakura', destination: '神戶・京都・大阪', country: 'japan',
        currency: 'JPY', fxRate: 0.21, fxOperator: 'multiply', icon: 'fa-torii-gate', timezone: 'Asia/Tokyo',
        weatherCities: [
            { name: '神戶', lat: 34.6901, lng: 135.1956 },
            { name: '京都', lat: 35.0116, lng: 135.7681 },
            { name: '大阪', lat: 34.6937, lng: 135.5023 }
        ],
        pdfUrl: './pdf/2026神戶京都大阪.pdf',
        expenseUrl: './expenses_2026_kobe.html'
    },
    {
        id: '2026_busan',
        name: '2026釜山海岸賞櫻之旅',
        startDate: '2026-03-29',
        endDate: '2026-04-04',
        coverImg: './img/鎮海櫻花.jpg',
        theme: 'coast',
        destination: '釜山・鎮海・大邱・慶州',
        country: 'korea',
        timezone: 'Asia/Seoul',
        weatherCities: [
            { name: '釜山', lat: 35.1796, lng: 129.0756 },
            { name: '鎮海', lat: 35.1576, lng: 128.6599 },
            { name: '大邱', lat: 35.8714, lng: 128.6014 },
            { name: '慶州', lat: 35.8562, lng: 129.2247 }
        ],
        primaryColor: '#0077B6', // 海岸藍
        secondaryColor: '#90E0EF',
        accentColor: '#FFB7C5',   // 櫻花粉
        currency: 'KRW',         // 目標幣別
        fxRate: 46,              // 結算匯率
        fxOperator: 'divide',    // 換算方式 (KRW用除法)
        icon: 'fa-ship',         // 主題圖示 (FontAwesome class)
        flights: [
            { type: 'dep', label: '去程 3/29 · 濟州航空 7C6164', time: '02:50 TPE → 06:10 PUS' },
            { type: 'arr', label: '回程 4/4 · 德威航空 TW663', time: '22:50 TAE → 00:25 TPE' }
        ]
    },
    {
        id: '2025_kyoto',
        name: '2025京都賞楓之旅',
        startDate: '2025-12-04',
        endDate: '2025-12-09',
        coverImg: './img/京都.jpg',
        theme: 'sakura', destination: '京都・大阪・奈良・神戶', country: 'japan',
        currency: 'JPY', fxRate: 0.21, fxOperator: 'multiply', icon: 'fa-torii-gate', timezone: 'Asia/Tokyo',
        weatherCities: [
            { name: '京都', lat: 35.0116, lng: 135.7681 },
            { name: '大阪', lat: 34.6937, lng: 135.5023 },
            { name: '奈良', lat: 34.6851, lng: 135.8048 },
            { name: '神戶', lat: 34.6901, lng: 135.1956 }
        ],
        pdfUrl: './pdf/2025京都、大阪旅遊手冊.pdf'
    },
    {
        id: '2025_seoul',
        name: '2025首爾賞櫻之旅',
        startDate: '2025-04-04',
        endDate: '2025-04-09',
        coverImg: './img/首爾櫻花.jpg',
        theme: 'coast', destination: '首爾・仁川・水原・江陵', country: 'korea',
        currency: 'KRW', fxRate: 46, fxOperator: 'divide', icon: 'fa-ship', timezone: 'Asia/Seoul',
        weatherCities: [
            { name: '首爾', lat: 37.5665, lng: 126.978 },
            { name: '仁川', lat: 37.4563, lng: 126.7052 },
            { name: '水原', lat: 37.2636, lng: 127.0286 },
            { name: '江陵', lat: 37.7519, lng: 128.8761 }
        ],
        pdfUrl: './pdf/2025首爾旅遊手冊.pdf'
    },
    {
        id: '2024_nagoya',
        name: '2024名古屋大阪之旅',
        startDate: '2024-08-28',
        endDate: '2024-09-02',
        coverImg: './img/名古屋.jpg',
        theme: 'sakura', destination: '名古屋・大阪・京都・神戶', country: 'japan',
        currency: 'JPY', fxRate: 0.21, fxOperator: 'multiply', icon: 'fa-torii-gate', timezone: 'Asia/Tokyo',
        weatherCities: [
            { name: '名古屋', lat: 35.1815, lng: 136.9066 },
            { name: '大阪', lat: 34.6937, lng: 135.5023 },
            { name: '京都', lat: 35.0116, lng: 135.7681 },
            { name: '神戶', lat: 34.6901, lng: 135.1956 }
        ],
        pdfUrl: './pdf/2024日本名古屋、大阪旅遊手冊.pdf'
    },
    {
        id: '2023_osaka',
        name: '2023京都大阪之旅',
        startDate: '2023-09-06',
        endDate: '2023-09-12',
        coverImg: './img/大阪.jpg',
        theme: 'sakura', destination: '大阪・京都・奈良・神戶', country: 'japan',
        currency: 'JPY', fxRate: 0.21, fxOperator: 'multiply', icon: 'fa-torii-gate', timezone: 'Asia/Tokyo',
        weatherCities: [
            { name: '大阪', lat: 34.6937, lng: 135.5023 },
            { name: '京都', lat: 35.0116, lng: 135.7681 },
            { name: '奈良', lat: 34.6851, lng: 135.8048 },
            { name: '神戶', lat: 34.6901, lng: 135.1956 }
        ],
        pdfUrl: './pdf/2023大阪旅遊手冊.pdf'
    }
];

// 使用者新增的旅程（存 localStorage 快取，並同步到 Firestore app_trips）
export function getCustomTrips() {
    try { return JSON.parse(localStorage.getItem('customTrips') || '[]'); } catch (e) { return []; }
}
export function saveCustomTrips(list) {
    localStorage.setItem('customTrips', JSON.stringify(list));
}
// 內建旅程可被使用者修改：修改內容以同 id 覆寫存 customTrips / app_trips，
// 讀取時覆寫欄位優先，其餘（封面、天氣城市、行程/記帳 collection 對應 id）
// 仍用 config 預設值，不改壞內建資料。
const TRIP_OVERRIDE_FIELDS = ['name', 'startDate', 'endDate', 'destination', 'currency',
    'theme', 'country', 'timezone', 'fxRate', 'fxOperator', 'weatherCities', 'weatherSchedule', 'weatherCityNames', 'coverImg', 'pdfUrl', 'albumUrl', 'expenseUrl', 'updatedAt'];
export function getAllTrips() {
    const stored = getCustomTrips().filter(t => t && t.id && !t.deleted);
    const overrides = new Map(stored.filter(t => trips.some(x => x.id === t.id)).map(t => [t.id, t]));
    const custom = stored.filter(t => !trips.some(x => x.id === t.id));
    const mergedBuiltins = trips.map(base => {
        const o = overrides.get(base.id);
        if (!o) return base;
        const merged = { ...base };
        TRIP_OVERRIDE_FIELDS.forEach(f => {
            if (o[f] === undefined) return;
            // 舊版修改旅程曾把 weatherCities 存成空陣列、timezone 存成空字串，
            // 空值覆寫會蓋掉 config 已知座標，導致天氣城市只剩 geocoding 查得到的。
            if (f === 'weatherCities' && (!Array.isArray(o[f]) || !o[f].length)) return;
            if (f === 'timezone' && !o[f]) return;
            merged[f] = o[f];
        });
        return merged;
    });
    return [...custom, ...mergedBuiltins];
}
export function findTrip(id) {
    return getAllTrips().find(t => t.id === id) || trips[0];
}
export function getCurrentTripId() {
    const saved = localStorage.getItem('currentTripId');
    if (saved && getAllTrips().some(t => t.id === saved)) return saved;
    return trips[0].id;
}
export function setCurrentTripId(id) {
    localStorage.setItem('currentTripId', id);
}

// ===== 管理者模式 =====
// 只有管理者能新增/修改/刪除旅程與行程、設定進行中旅程；記帳開放所有人。
// 注意：這是前端隱藏＋密碼驗證，非真正權限控管（Firebase 規則仍開放讀寫）。
// 密碼只存 SHA-256 雜湊，介面不顯示密碼。狀態存 sessionStorage（關閉分頁/App 即登出）。
export const ADMIN_PASSWORD_HASH = '5c5da0adb40a083b2f9b38cf7830b143aff6ed436d940fa5fbdfaa65613b3444';
export function isAdmin() {
    try { return sessionStorage.getItem('liuAdmin') === '1'; } catch (e) { return false; }
}
export function setAdmin(on) {
    try {
        if (on) sessionStorage.setItem('liuAdmin', '1');
        else sessionStorage.removeItem('liuAdmin');
    } catch (e) { /* 忽略 */ }
}
export async function verifyAdminPassword(input) {
    const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(String(input || '').trim()));
    const hex = [...new Uint8Array(buf)].map(b => b.toString(16).padStart(2, '0')).join('');
    return hex === ADMIN_PASSWORD_HASH;
}
// 天氣城市欄位解析：逗號/頓號/・分隔，數量不限（3 個、5 個都可以）
export function parseWeatherCityNames(text) {
    return [...new Set(String(text || '').split(/[,，、・/／;；\n]+/).map(x => x.trim()).filter(Boolean))];
}

// ===== 今日住宿設定（獨立於行程住宿項目）=====
// 管理者在主頁以鉛筆修改，存 Firestore app_trips/__hotels_<tripId>（docType:'hotels'）
// entries: [{ name, startDay, endDay }]；沒設定該天就不顯示住宿框。
export function normalizeHotels(list) {
    if (!Array.isArray(list)) return [];
    return list
        .filter(h => h && String(h.name || '').trim() && Number(h.startDay) >= 1 && Number(h.endDay) >= Number(h.startDay))
        .map(h => ({ name: String(h.name).trim(), startDay: Number(h.startDay), endDay: Number(h.endDay) }))
        .sort((a, b) => a.startDay - b.startDay);
}
export function hotelForDay(hotels, day) {
    return normalizeHotels(hotels).find(h => day >= h.startDay && day <= h.endDay) || null;
}
// 把 name 套用到 startDay–endDay：既有設定與範圍重疊的部分被切掉（跨界的保留界外段）
// ===== 重要資訊（管理者發布，指定日期主頁醒目顯示）=====
// 存 Firestore app_trips/__important_<tripId>（docType:'important'），沿用 app_trips
// 已開放規則免新增規則；entries: [{ id, date:'YYYY-MM-DD', title, body, updatedAt }]
export function normalizeImportant(list) {
    if (!Array.isArray(list)) return [];
    return list
        .filter(x => x && /^\d{4}-\d{2}-\d{2}$/.test(String(x.date || '')) && String(x.title || '').trim())
        .map(x => ({
            id: String(x.id || ''),
            date: String(x.date),
            title: String(x.title).trim(),
            body: String(x.body || '').trim(),
            updatedAt: Number(x.updatedAt) || 0,
        }))
        .sort((a, b) => a.date.localeCompare(b.date) || a.updatedAt - b.updatedAt);
}
export function importantForDate(list, dateStr) {
    return normalizeImportant(list).filter(x => x.date === dateStr);
}
export function mergeHotelEntries(hotels, name, startDay, endDay) {
    const kept = [];
    normalizeHotels(hotels).forEach(h => {
        if (h.endDay < startDay || h.startDay > endDay) { kept.push(h); return; }
        if (h.startDay < startDay) kept.push({ ...h, endDay: startDay - 1 });
        if (h.endDay > endDay) kept.push({ ...h, startDay: endDay + 1 });
    });
    if (String(name || '').trim()) kept.push({ name: String(name).trim(), startDay, endDay });
    return normalizeHotels(kept);
}


// 跨裝置同步合併（含刪除墓碑）：
// - 雲端 deleted:true 文件＝墓碑，其他裝置看到就移除本機該旅程、不再推回。
// - 本機刪除紀錄（localDeleted: id→刪除時間）比雲端旅程新時不復活，並回傳需補推的墓碑。
// - 曾同步過（syncedIds 有紀錄）但雲端已完全不存在的自訂旅程，視為舊版在其他裝置
//   直接刪文件造成的刪除，本機一併移除並補推墓碑；從未同步過的本機旅程保留不動。
// - 內建旅程覆寫永不被墓碑刪除。
export function mergeTripSync({ local = [], cloud = [], localDeleted = {}, syncedIds = [], builtinIds = [], now = Date.now() } = {}) {
    const builtin = new Set(builtinIds);
    const cloudLive = new Map(), cloudTomb = new Map();
    cloud.filter(t => t && t.id && t.docType !== 'settings' && t.docType !== 'hotels' && t.docType !== 'important' && t.id !== '__settings' && !String(t.id).startsWith('__hotels_') && !String(t.id).startsWith('__important_')).forEach(t => (t.deleted ? cloudTomb : cloudLive).set(t.id, t));
    const localMap = new Map(local.filter(t => t && t.id && !t.deleted && t.docType !== 'settings' && t.docType !== 'hotels' && t.docType !== 'important' && t.id !== '__settings' && !String(t.id).startsWith('__hotels_') && !String(t.id).startsWith('__important_')).map(t => [t.id, t]));
    const deletedMap = { ...localDeleted };
    const merged = [], removedIds = [], pushTombstones = [];
    const ids = new Set([...localMap.keys(), ...cloudLive.keys(), ...cloudTomb.keys(), ...Object.keys(deletedMap)]);
    ids.forEach(id => {
        const lt = localMap.get(id), ct = cloudLive.get(id);
        const trip = lt && ct ? ((ct.updatedAt || 0) > (lt.updatedAt || 0) ? ct : lt) : (ct || lt);
        const tripTime = trip ? (trip.updatedAt || 0) : -1;
        let tombTime = Math.max(cloudTomb.get(id)?.updatedAt || 0, deletedMap[id] || 0);
        // 舊版硬刪除對帳：曾同步、雲端全無、本機還在的自訂旅程
        if (!builtin.has(id) && lt && !ct && !cloudTomb.has(id) && !tombTime && syncedIds.includes(id)) {
            tombTime = Math.max(now, tripTime + 1);
        }
        if (!builtin.has(id) && tombTime && tombTime >= tripTime) {
            deletedMap[id] = tombTime;
            if (lt) removedIds.push(id);
            if ((cloudTomb.get(id)?.updatedAt || 0) < tombTime) pushTombstones.push({ id, deleted: true, updatedAt: tombTime });
            return;
        }
        if (trip) {
            delete deletedMap[id]; // 旅程比墓碑新（刪除後重建/修改），以旅程為準
            merged.push(trip);
        }
    });
    const nextSynced = [...new Set([...syncedIds, ...cloudLive.keys(), ...cloudTomb.keys(),
        ...pushTombstones.map(t => t.id)])];
    return { merged, deletedMap, syncedIds: nextSynced, pushTombstones, removedIds };
}

// ===== 主題系統：依進行中旅程切換 =====
// jiangnan=江南春節（青綠朱紅、燈籠梅花水波）；coast=海岸藍海浪；
// sakura=櫻花粉/靛藍日式；thai=泰國金紫孔雀藍；vietnam=越南翠綠朱紅會安燈籠；
// neutral=中性藍（判斷不出目的地時）
export const THEMES = {
    jiangnan: {
        id: 'jiangnan', label: '江南春節風',
        primary: '#0E6B5C', deep: '#0A3D34', secondary: '#B7D3C5', accent: '#C0392B',
        icon: 'fa-fan', loader: 'lantern',
        loadingSub: '西湖燈籠亮起中，馬上出發',
        weatherLoadingText: '正在看江南的天空…'
    },
    coast: {
        id: 'coast', label: '海岸藍海浪風',
        primary: '#0077B6', deep: '#03045E', secondary: '#90E0EF', accent: '#FF8FAB',
        icon: 'fa-ship', loader: 'wave',
        loadingSub: '海浪拍岸中，馬上出發',
        weatherLoadingText: '正在看海邊的天空…'
    },
    sakura: {
        id: 'sakura', label: '櫻花靛藍日式風',
        primary: '#3D4E8F', deep: '#232C52', secondary: '#F3C6D3', accent: '#E56B8C',
        icon: 'fa-torii-gate', loader: 'sakura',
        loadingSub: '櫻花飄落中，馬上出發',
        weatherLoadingText: '正在看櫻花樹下的天空…'
    },
    thai: {
        id: 'thai', label: '泰國金紫寺廟風',
        primary: '#5B2A86', deep: '#2E1065', secondary: '#F5D67B', accent: '#C99700',
        icon: 'fa-gopuram', loader: 'thai',
        loadingSub: '蓮花綻放中，馬上出發',
        weatherLoadingText: '正在看泰國的天空…'
    },
    vietnam: {
        id: 'vietnam', label: '越南會安黃牆燈籠風',
        primary: '#B7791F', deep: '#8A5A1B', secondary: '#F3D9A4', accent: '#C0392B',
        icon: 'fa-umbrella', loader: 'vietnam',
        loadingSub: '會安燈籠亮起中，馬上出發',
        weatherLoadingText: '正在看越南的天空…'
    },
    neutral: {
        id: 'neutral', label: '中性藍旅行風',
        primary: '#2563EB', deep: '#1E3A5F', secondary: '#BFDBFE', accent: '#F59E0B',
        icon: 'fa-plane', loader: 'plane',
        loadingSub: '行李打包中，馬上出發',
        weatherLoadingText: '正在看目的地的天空…'
    }
};

const CHINA_KEYWORDS = ['中國', '杭州', '烏鎮', '蘇州', '上海', '北京', '廣州', '深圳', '成都', '重慶', '西安', '南京', '廈門', '青島', '大連', '哈爾濱', '昆明', '桂林', '張家界', '黃山', '西湖', '江南'];
const KOREA_KEYWORDS = ['韓國', '釜山', '首爾', '濟州', '大邱', '仁川', '慶州', '鎮海', '江陵', '水原', '全州'];
const THAILAND_KEYWORDS = ['泰國', '曼谷', '清邁', '普吉', '芭達雅', '華欣', '蘇梅', '甲米', '大城', '清萊', '拜縣', '象島'];
const VIETNAM_KEYWORDS = ['越南', '河內', '胡志明', '峴港', '會安', '下龍灣', '芽莊', '富國島', '順化', '大叻', '沙壩', '寧平', '美奈'];
const JAPAN_KEYWORDS = ['日本', '東京', '大阪', '京都', '名古屋', '北海道', '沖繩', '福岡', '神戶', '奈良', '橫濱', '札幌', '仙台', '廣島', '九州', '關西', '關東'];

// 依旅程判斷國家：country 欄位優先，其次幣別，再看名稱/目的地關鍵字
export function resolveCountry(trip) {
    if (!trip) return '';
    if (trip.country) return trip.country;
    const text = `${trip.name || ''} ${trip.destination || ''} ${(trip.weatherCityNames || []).join(' ')} ${(trip.weatherCities || []).map(c => c.name).join(' ')}`;
    if (CHINA_KEYWORDS.some(k => text.includes(k))) return 'china';
    if (KOREA_KEYWORDS.some(k => text.includes(k))) return 'korea';
    if (JAPAN_KEYWORDS.some(k => text.includes(k))) return 'japan';
    if (THAILAND_KEYWORDS.some(k => text.includes(k))) return 'thailand';
    if (VIETNAM_KEYWORDS.some(k => text.includes(k))) return 'vietnam';
    const cur = trip.currency || trip.mainCurrency;
    if (cur === 'CNY') return 'china';
    if (cur === 'KRW') return 'korea';
    if (cur === 'JPY') return 'japan';
    if (cur === 'THB') return 'thailand';
    if (cur === 'VND') return 'vietnam';
    return '';
}

// 依旅程判斷主題：theme 欄位優先，其次國家/幣別，判斷不出用中性藍
export function resolveTheme(trip) {
    if (trip && trip.theme && THEMES[trip.theme]) return THEMES[trip.theme];
    const country = resolveCountry(trip);
    if (country === 'china') return THEMES.jiangnan;
    if (country === 'korea') return THEMES.coast;
    if (country === 'japan') return THEMES.sakura;
    if (country === 'thailand') return THEMES.thai;
    if (country === 'vietnam') return THEMES.vietnam;
    return THEMES.neutral;
}

// 地圖/美食連結：中國用高德（深連結開 App，失敗 fallback 網頁版）＋Google 美食搜尋、
// 韓國用 Naver Map＋Naver 搜尋、日本、泰國、越南與其他國家用 Google Maps＋Google 食記搜尋
export function getMapLinks(trip) {
    const country = resolveCountry(trip);
    if (country === 'korea') {
        return {
            mapLabel: 'Naver 地圖',
            foodLabel: 'Naver 美食',
            mapUrl: q => `https://map.naver.com/p/search/${encodeURIComponent(q)}`,
            foodUrl: q => `https://m.search.naver.com/search.naver?query=${encodeURIComponent(q)}`
        };
    }
    if (country === 'china') {
        return {
            mapLabel: '高德地圖',
            foodLabel: 'Google 美食',
            mapUrl: q => `https://uri.amap.com/search?keyword=${encodeURIComponent(q)}`,
            // 高德 App 深連結：iOS iosamap://、Android androidamap://，依平台選 scheme
            mapAppUrl: q => {
                const ua = (typeof navigator !== 'undefined' && navigator.userAgent) || '';
                if (/iPhone|iPad|iPod/i.test(ua)) return `iosamap://poi?sourceApplication=LiuTravel&name=${encodeURIComponent(q)}&dev=0`;
                if (/Android/i.test(ua)) return `androidamap://poi?sourceApplication=LiuTravel&keywords=${encodeURIComponent(q)}&dev=0`;
                return null;
            },
            foodUrl: q => `https://www.google.com/search?q=${encodeURIComponent(q + ' 美食推薦')}`
        };
    }
    return {
        mapLabel: 'Google 地圖',
        foodLabel: '食記推薦',
        mapUrl: q => `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(q)}`,
        foodUrl: q => `https://www.google.com/search?q=${encodeURIComponent(q + ' 食記推薦')}`
    };
}

// 開地圖：有 App 深連結（中國高德）先試開 App，1.5 秒內頁面沒被切到背景
// （代表 App 沒開起來/未安裝）就 fallback 網頁版；其他國家直接開網頁版
export function openMapLink(mapLinks, q) {
    const appUrl = mapLinks && mapLinks.mapAppUrl ? mapLinks.mapAppUrl(q) : null;
    if (!appUrl) { window.open(mapLinks.mapUrl(q), '_blank'); return; }
    let hidden = false;
    const onVis = () => { if (document.hidden) hidden = true; };
    document.addEventListener('visibilitychange', onVis);
    window.location.href = appUrl;
    setTimeout(() => {
        document.removeEventListener('visibilitychange', onVis);
        if (!hidden && !document.hidden) window.open(mapLinks.mapUrl(q), '_blank');
    }, 1500);
}
