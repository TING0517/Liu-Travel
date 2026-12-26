import { initializeApp } from 'https://www.gstatic.com/firebasejs/11.4.0/firebase-app.js';
import { getFirestore, collection, onSnapshot, query, updateDoc, setDoc, deleteDoc, Timestamp, doc } from 'https://www.gstatic.com/firebasejs/11.4.0/firebase-firestore.js';
import { firebaseConfig } from './firebase-config.js';
import { initAppCheck } from './data/appcheck.js';
import { trips, findTrip, getMapLinks, openMapLink, isAdmin, normalizeHotels, hotelForDay } from './data/config.js';
import { runOnce, isBusy, newDocId } from './data/busy.js';

// --- INITIALIZE FIREBASE ---
let db;
try {
    const app = initializeApp(firebaseConfig); initAppCheck(app);
    db = getFirestore(app);
} catch (e) { console.error(e); }

// --- GET URL PARAMS ---
const urlParams = new URLSearchParams(window.location.search);
const tripId = urlParams.get('tripId');
const currentTrip = findTrip(tripId);
const mapLinks = getMapLinks(currentTrip); // 中國=高德(App深連結)+Google美食，韓國=Naver，其他=Google

// --- GLOBALS ---
let currentDay = 1;
let items = [];
// 該晚住宿與主頁同源：獨立住宿設定（雲端 __hotels_<tripId>，無則 config 預設），不抓行程住宿項目
let hotelEntries = normalizeHotels(currentTrip.hotels);
function renderHotelCard() {
    const card = document.getElementById('accommodation-card');
    const entry = hotelForDay(hotelEntries, currentDay);
    if (card) card.classList.toggle('hidden', !entry);
    const hotelEl = document.getElementById('hotel-name');
    if (entry && hotelEl) hotelEl.innerText = entry.name;
}
function fetchHotels() {
    if (!db || !tripId) return;
    onSnapshot(doc(db, 'app_trips', `__hotels_${tripId}`), (snap) => {
        hotelEntries = snap.exists() ? normalizeHotels(snap.data().entries) : normalizeHotels(currentTrip.hotels);
        renderHotelCard();
    }, (err) => console.error('Fetch hotels failed', err));
}
let pendingItineraryId=null; // 新增行程固定文件 ID，失敗重試不重複新增

const getItineraryPath = () => `${tripId}_itineraries`;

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


// --- UI INIT ---
function setupUI() {
    document.getElementById('trip-name').innerText = currentTrip.name;
    document.title = `${currentTrip.name} - 歷史紀錄`;

    // 初始化日期範圍顯示
    renderDateRange();

    // 底部導覽列切換連結
    const navLedger = document.getElementById('nav-link-ledger');
    if (navLedger) navLedger.href = `history_ledger.html?tripId=${tripId}`;

    // 渲染航班資訊 (Dynamic)
    renderFlights();
}

function renderDateRange() {
    const dateEl = document.getElementById('trip-date');
    if (!dateEl) return;

    const startStr = currentTrip.startDate.replace(/-/g, '.');
    const endStr = currentTrip.endDate.replace(/-/g, '.');

    dateEl.innerHTML = `<i class="fas fa-calendar-day mr-1"></i> ${startStr} - ${endStr}`;
}

function renderFlights() {
    const grid = document.getElementById('flight-grid');
    if (!grid || !currentTrip.flights) return;

    grid.innerHTML = currentTrip.flights.map(f => `
        <div class="bg-white/10 backdrop-blur-lg border border-white/20 px-4 py-2 rounded-2xl flex items-center gap-4">
            <div class="bg-white/20 w-9 h-9 rounded-xl flex items-center justify-center">
                <i class="fas fa-plane-${f.type === 'dep' ? 'departure' : 'arrival'} text-xs"></i>
            </div>
            <div class="flex-1 min-w-0">
                <span class="block opacity-60 text-[10px] font-bold uppercase tracking-wider truncate">${f.label}</span>
                <span class="font-bold text-sm truncate">${f.time}</span>
            </div>
        </div>
    `).join('');
}

async function fetchItinerary() {
    if (!db) { showLoadingError('這趟行程暫時讀不到，<br>請檢查網路後重新載入。'); return; }
    const q = query(collection(db, getItineraryPath()));

    onSnapshot(q, (snapshot) => {
        items = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
        renderDaySelector();
        renderItinerary();
        hideLoading();
    }, (err) => {
        console.error(err);
        showLoadingError('這趟行程暫時讀不到，<br>請檢查網路後重新載入。');
    });
}

function renderDaySelector() {
    const container = document.getElementById('day-selector');
    if (!container) return;
    const start = new Date(currentTrip.startDate);
    const end = new Date(currentTrip.endDate);
    const daysCount = Math.floor((end - start) / (1000 * 60 * 60 * 24)) + 1;

    let html = '';
    for (let i = 1; i <= daysCount; i++) {
        const d = new Date(start);
        d.setDate(d.getDate() + (i - 1));
        const dateStr = `${d.getMonth() + 1}/${d.getDate().toString().padStart(2, '0')}`;
        html += `
            <button onclick="window.switchDay(${i})" data-day="${i}"
                class="day-btn snap-center flex-shrink-0 bg-white border border-slate-100 font-bold text-center ${i === currentDay ? 'active-day' : ''}">
                <span class="block text-[12px] opacity-50 uppercase mb-1">Day${i}</span>
                ${dateStr}
            </button>
        `;
    }
    container.innerHTML = html;
}

window.switchDay = function (day) {
    currentDay = day;
    // 更新天數標籤
    const label = document.getElementById('current-day-label');
    if (label) label.innerText = day;

    // 不再隨天數切換更新 Header 日期，保持顯示完整範圍
    // updateHeaderDate(day);

    document.querySelectorAll('.day-btn').forEach(btn => btn.classList.toggle('active-day', parseInt(btn.dataset.day) === day));
    renderItinerary();
}

function renderItinerary() {
    renderHotelCard();
    const container = document.getElementById('itinerary-container');
    if (!container) return;
    const dayItems = items.filter(item => item.day === currentDay).sort((a, b) => a.time.localeCompare(b.time));
    if (dayItems.length === 0) {
        container.innerHTML = `<div class="glass-card p-10 rounded-[2rem] text-center text-slate-400">目前尚無歷史行程資料</div>`;
        return;
    }
    container.innerHTML = dayItems
        .map(item => {
            const dotClass = item.highlight ? 'bg-amber-500 ring-4 ring-amber-100' : (item.type === 'food' ? 'bg-emerald-500' : 'bg-sky-500');
            return `
            <div class="relative pl-12 timeline-line pb-6">
                <div class="absolute left-0 top-1 w-10 h-10 flex items-center justify-center">
                    <div class="w-4 h-4 rounded-full ${dotClass} z-10"></div>
                </div>
                <div class="glass-card p-5 rounded-[1.8rem]">
                    <div class="flex justify-between items-start mb-1">
                        <span class="font-bold text-slate-400 tracking-wider font-mono text-sm">${item.time}</span>
                        ${item.stay ? `<span class="text-[10px] bg-white/50 px-3 py-1 rounded-full text-slate-500 font-bold"> ${item.stay}</span>` : ''}
                    </div>
                    <div class="flex justify-between items-start gap-2">
                        <h4 class="font-bold text-slate-800 text-lg">${String(item.text??'').replace(/</g,'&lt;')}${item.highlight?' <i class="fas fa-star text-amber-400 text-sm"></i>':''}</h4>
                        ${isAdmin()?`<button onclick="openItineraryModal('${item.id}')" class="edit-btn w-8 h-8 shrink-0 rounded-full bg-slate-100 text-slate-400 flex items-center justify-center" aria-label="編輯"><i class="fas fa-pen text-[10px]"></i></button>`:''}
                    </div>
                    ${item.remark ? `<p class="text-sm text-slate-400">${String(item.remark).replace(/</g,'&lt;')}</p>` : ''}
                    <div class="flex gap-3 mt-3">
                        <button onclick="openMap(this.dataset.q)" data-q="${String(item.text??'').replace(/"/g,'&quot;')}" class="chip-theme text-xs font-bold px-4 py-2 rounded-xl"><i class="fas fa-map-marker-alt mr-1"></i> ${mapLinks.mapLabel}</button>
                        ${item.type==='food'?`<button onclick="openBlog(this.dataset.q)" data-q="${String(item.text??'').replace(/"/g,'&quot;')}" class="chip-theme-food text-xs font-bold px-4 py-2 rounded-xl"><i class="fas fa-utensils mr-1"></i> ${mapLinks.foodLabel}</button>`:''}
                    </div>
                </div>
            </div>
        `;
        }).join('');
}


// --- 行程編輯（新增／修改／刪除）---
window.openMap=(q)=>openMapLink(mapLinks,q);
window.openBlog=(q)=>window.open(mapLinks.foodUrl(q),'_blank');
function tripDaysCount(){
    const start=new Date(currentTrip.startDate+'T00:00:00');
    const end=new Date(currentTrip.endDate+'T00:00:00');
    return Math.max(1,Math.floor((end-start)/86400000)+1);
}
function autoGrowRemark(){const r=document.getElementById('event-remark');if(!r)return;r.style.height='auto';r.style.height=Math.min(Math.max(r.scrollHeight,104),240)+'px';}
window.openItineraryModal=function(eventId=null){
    if(!isAdmin())return; // 行程新增/修改只有管理者
    const form=document.getElementById('itinerary-form');
    form.reset();
    pendingItineraryId=eventId?null:newDocId('event');
    document.getElementById('event-id').value='';
    const daySelect=document.getElementById('event-day');
    daySelect.innerHTML=Array.from({length:tripDaysCount()},(_,i)=>`<option value="${i+1}">Day${i+1}</option>`).join('');
    daySelect.value=currentDay;
    const delBtn=document.getElementById('event-delete-btn');
    if(eventId){
        const item=items.find(i=>i.id===eventId);
        if(item){
            document.getElementById('itinerary-modal-title').innerText='編輯行程內容';
            document.getElementById('event-id').value=item.id;
            daySelect.value=item.day||currentDay;
            document.getElementById('event-time').value=item.time||'';
            document.getElementById('event-text').value=item.text||'';
            document.getElementById('event-stay').value=item.stay||'';
            document.getElementById('event-type').value=item.type||'other';
            document.getElementById('event-remark').value=item.remark||'';
            document.getElementById('event-highlight').checked=!!item.highlight;
            delBtn.classList.remove('hidden');
        }
    }else{
        document.getElementById('itinerary-modal-title').innerText='新增行程項目';
        delBtn.classList.add('hidden');
    }
    document.getElementById('itinerary-modal').classList.remove('hidden');
    const remarkEl=document.getElementById('event-remark');if(remarkEl)remarkEl.oninput=autoGrowRemark;
    requestAnimationFrame(autoGrowRemark);
    setTimeout(()=>document.getElementById('itinerary-modal-content').classList.remove('translate-y-full'),10);
};
window.closeItineraryModal=function(){
    if(isBusy('itinerary-save'))return;
    document.getElementById('itinerary-modal-content').classList.add('translate-y-full');
    setTimeout(()=>document.getElementById('itinerary-modal').classList.add('hidden'),300);
};
async function handleItinerarySubmit(e){
    e.preventDefault();
    if(!isAdmin()||isBusy('itinerary-save'))return;
    if(!db){alert('Firebase 尚未設定完成。');return;}
    const id=document.getElementById('event-id').value;
    const data={day:parseInt(document.getElementById('event-day').value)||currentDay,
        time:document.getElementById('event-time').value,
        text:document.getElementById('event-text').value.trim(),
        stay:document.getElementById('event-stay').value.trim(),
        type:document.getElementById('event-type').value,
        remark:document.getElementById('event-remark').value.trim(),
        highlight:document.getElementById('event-highlight').checked,
        updatedAt:Timestamp.now()};
    const result=await runOnce('itinerary-save',[
        {el:document.getElementById('itinerary-submit-btn'),label:'儲存中…'},
        {el:document.getElementById('event-delete-btn')},
        {el:document.getElementById('itinerary-cancel-btn')},
    ],async()=>{
        try{
            if(id)await updateDoc(doc(db,getItineraryPath(),id),data);
            else{
                if(!pendingItineraryId)pendingItineraryId=newDocId('event');
                data.createdAt=Timestamp.now();
                await setDoc(doc(db,getItineraryPath(),pendingItineraryId),data,{merge:true});
            }
            return true;
        }catch(err){console.error(err);alert('儲存失敗，請檢查網路或 Firebase 規則（歷史旅程的 collection 目前可能唯讀）。');return false;}
    });
    if(!result.skipped&&result.value){pendingItineraryId=null;window.closeItineraryModal();window.switchDay(data.day);}
}
window.deleteItineraryItem=async function(){
    if(!isAdmin()||isBusy('itinerary-save'))return;
    const id=document.getElementById('event-id').value;
    if(!id||!confirm('確定要刪除這項行程嗎？'))return;
    const result=await runOnce('itinerary-save',[
        {el:document.getElementById('event-delete-btn'),label:'刪除中…'},
        {el:document.getElementById('itinerary-submit-btn')},
        {el:document.getElementById('itinerary-cancel-btn')},
    ],async()=>{
        try{await deleteDoc(doc(db,getItineraryPath(),id));return true;}
        catch(err){console.error(err);alert('刪除失敗，請檢查網路或 Firebase 規則。');return false;}
    });
    if(!result.skipped&&result.value)window.closeItineraryModal();
};

// --- INIT ---
window.onload = () => {
    setupUI();
    fetchHotels();
    fetchItinerary();
    const addBtn=document.getElementById('btn-add-event');if(addBtn){addBtn.classList.toggle('hidden',!isAdmin());addBtn.addEventListener('click',()=>window.openItineraryModal());}
    document.getElementById('itinerary-form')?.addEventListener('submit',handleItinerarySubmit);
};
