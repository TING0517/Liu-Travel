// 儲存防連點：同一操作進行中時，後續點擊/送出直接略過，
// 按鈕立即停用並顯示處理中文字；完成或失敗後一律恢復，可重試。
const busyKeys = new Set();

export function isBusy(key) {
    return busyKeys.has(key);
}

// controls: [{ el, label }]，label 為處理中顯示文字（不填只停用不改字）
// 回傳 { skipped: true } 表示已在進行中、這次沒有執行；
// 否則 { skipped: false, value }，value 為 task 的回傳值。
export async function runOnce(key, controls, task) {
    if (busyKeys.has(key)) return { skipped: true };
    busyKeys.add(key);
    const states = (controls || [])
        .filter(c => c && c.el)
        .map(c => ({
            el: c.el,
            label: c.label,
            innerHTML: c.el.innerHTML,
            disabled: !!c.el.disabled,
        }));
    states.forEach(s => {
        s.el.disabled = true;
        s.el.setAttribute?.('aria-busy', 'true');
        s.el.classList?.add('is-busy');
        if (s.label) s.el.innerHTML = s.label;
    });
    try {
        const value = await task();
        return { skipped: false, value };
    } finally {
        states.forEach(s => {
            s.el.disabled = s.disabled;
            s.el.removeAttribute?.('aria-busy');
            s.el.classList?.remove('is-busy');
            if (s.label) s.el.innerHTML = s.innerHTML;
        });
        busyKeys.delete(key);
    }
}

// 新增資料的固定文件 ID：同一次新增失敗重試時寫同一份文件，不會重複新增
export function newDocId(prefix) {
    const rand = globalThis.crypto?.randomUUID
        ? globalThis.crypto.randomUUID()
        : `${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 10)}`;
    return `${prefix}_${rand}`;
}
