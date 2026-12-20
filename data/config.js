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
        flights: []
    },
    {
        id: '2026_busan',
        name: '2026釜山海岸賞櫻之旅',
        startDate: '2026-03-29',
        endDate: '2026-04-04',
        coverImg: './img/鎮海櫻花.jpg',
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
        pdfUrl: './pdf/2025京都、大阪旅遊手冊.pdf'
    },
    {
        id: '2025_seoul',
        name: '2025首爾賞櫻之旅',
        startDate: '2025-04-04',
        endDate: '2025-04-09',
        coverImg: './img/首爾櫻花.jpg',
        pdfUrl: './pdf/2025首爾旅遊手冊.pdf'
    },
    {
        id: '2024_nagoya',
        name: '2024名古屋大阪之旅',
        startDate: '2024-08-28',
        endDate: '2024-09-02',
        coverImg: './img/名古屋.jpg',
        pdfUrl: './pdf/2024日本名古屋、大阪旅遊手冊.pdf'
    },
    {
        id: '2023_osaka',
        name: '2023京都大阪之旅',
        startDate: '2023-09-06',
        endDate: '2023-09-12',
        coverImg: './img/大阪.jpg',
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
export function getAllTrips() {
    const custom = getCustomTrips().filter(t => t && t.id && !trips.some(x => x.id === t.id));
    return [...custom, ...trips];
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
