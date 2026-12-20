import { trips, getCurrentTripId, findTrip } from './config.js';

/**
 * 套用指定行程的主題樣式
 * 中國行（theme: 'jiangnan'）套江南水鄉／春節風：青綠、朱紅、米白、粉牆黛瓦；
 * 其他旅程（釜山等）維持各自原風格。
 */
export function applyTheme(tripId) {
    const trip = findTrip(tripId);
    const root = document.documentElement;

    root.style.setProperty('--primary-color', trip.primaryColor || '#0077B6');
    root.style.setProperty('--secondary-color', trip.secondaryColor || '#90E0EF');
    root.style.setProperty('--accent-color', trip.accentColor || '#E63946');

    document.body.classList.toggle('theme-jiangnan', trip.theme === 'jiangnan');

    const decoEl = document.getElementById('header-decoration');
    if (decoEl && trip.icon) {
        decoEl.innerHTML = `<i class="fas ${trip.icon}"></i>`;
    }

    const titleEl = document.querySelector('header h1');
    if (titleEl && !titleEl.hasAttribute('data-no-auto-title')) {
        titleEl.innerText = trip.name;
    }

    const metaThemeColor = document.querySelector('meta[name="theme-color"]');
    if (metaThemeColor) {
        metaThemeColor.setAttribute('content', trip.primaryColor || '#0077B6');
    }

    const dayLabels = document.querySelectorAll('.day-label-highlight');
    dayLabels.forEach(el => {
        el.style.backgroundColor = `${trip.primaryColor}15`;
        el.style.color = trip.primaryColor;
    });

    const currencyLabels = document.querySelectorAll('[data-currency-label]');
    currencyLabels.forEach(el => {
        el.innerText = el.innerText.replace(/CNY|KRW|JPY|THB|TWD/g, trip.currency || 'KRW');
    });

    // 首頁頁首封面圖（有 coverImg 的旅程）
    const header = document.getElementById('main-header');
    if (header && trip.coverImg) {
        header.style.backgroundImage =
            `linear-gradient(180deg, rgba(10,46,40,.35), rgba(10,46,40,.78)), url("${trip.coverImg}")`;
        header.style.backgroundSize = 'cover';
        header.style.backgroundPosition = 'center 35%';
    }
}

document.addEventListener('DOMContentLoaded', () => {
    const urlParams = new URLSearchParams(window.location.search);
    const tripId = urlParams.get('tripId') || getCurrentTripId();
    applyTheme(tripId);
});
