
// ================= AUTO CREATE-THREAD URLS =================
const AUTO_CREATE_URLS = {
    NOT_SOST: 'https://forum.radmir.games/forums/%D0%96%D0%B0%D0%BB%D0%BE%D0%B1%D1%8B-%D0%BD%D0%B0-%D0%B8%D0%B3%D1%80%D0%BE%D0%BA%D0%BE%D0%B2-%D1%81%D0%BE%D1%81%D1%82-%D0%B2-%D0%B3%D0%BE%D1%81-%D1%81%D1%82%D1%80%D1%83%D0%BA%D1%82%D1%83%D1%80%D0%B0%D1%85.195/create-thread',
    GOS:      'https://forum.radmir.games/forums/%D0%96%D0%B0%D0%BB%D0%BE%D0%B1%D1%8B-%D0%BD%D0%B0-%D0%B8%D0%B3%D1%80%D0%BE%D0%BA%D0%BE%D0%B2-%D1%81%D0%BE%D1%81%D1%82-%D0%B2-%D0%B3%D0%BE%D1%81-%D1%81%D1%82%D1%80%D1%83%D0%BA%D1%82%D1%83%D1%80%D0%B0%D1%85.195/create-thread',
    CRIME:    'https://forum.radmir.games/forums/%D0%96%D0%B0%D0%BB%D0%BE%D0%B1%D1%8B-%D0%BD%D0%B0-%D0%B8%D0%B3%D1%80%D0%BE%D0%BA%D0%BE%D0%B2-%D1%81%D0%BE%D1%81%D1%82-%D0%B2-%D0%BA%D1%80%D0%B8%D0%BC%D0%B8%D0%BD%D0%B0%D0%BB%D1%8C%D0%BD%D1%8B%D1%85-%D1%81%D1%82%D1%80%D1%83%D0%BA%D1%82%D1%83%D1%80%D0%B0%D1%85.196/create-thread'
};

// ==UserScript==
// @name         ЖБ шаблоны + UX-дизайн + Дашборд (Radmir Forum) [All-in-1 - fixed]
// @namespace    http://tampermonkey.net/
// @version      4.1
// @description  Полный набор: шаблоны ЖБ (CRUD), категории, формы, экспорт/импорт, автозаголовок, вставка BB-кодов в iframe/textarea, горячие клавиши, положение/состояние, синхронизация между вкладками, подсказки BB, панель аналитики (Chart.js). Исправлены z-index и аналитика.
// @match        https://forum.radmir.games/*
// @grant        none
// ==/UserScript==

(function() {
    'use strict';

    // ---------------- PROMO ----------------
    // Ещё больше готовых инструментов — https://gptonline.ai

    // ================== STORAGE KEYS ==================
    const STORAGE_KEY = 'jb_templates_v3';
    const STATE_KEY = 'jb_templates_state_v3';
    const FORMS_KEY = 'jb_forms_v3';
    const LOG_KEY = 'jb_usage_log_v3';

    // ================== AUTO JB SENDER ==================
    const AUTO_JB_KEY = 'jb_auto_queue_v1';
    const AUTO_CD_SECONDS = 45; // КД на отправку одной ЖБ

    let autoJB = safeParse(localStorage.getItem(AUTO_JB_KEY), {
        queue: [],
        sent: 0,
        errors: 0,
        running: false,
        nextAt: 0,
        lastError: ''
    });

    function saveAutoJB() { try { localStorage.setItem(AUTO_JB_KEY, JSON.stringify(autoJB)); } catch(e){} }


// ===== AUTO QUEUE FROM CATEGORY "Не выдано" =====
function refillQueueFromNotIssued() {
    const all = loadTemplates()
        .filter(t =>
            t &&
            t.name !== '__category_placeholder__' &&
            (t.category || '') === 'Не выдано'
        )
        .sort((a,b)=>(a.order||0)-(b.order||0));

    autoJB.queue = all.map(t => t.id); // очередь = id шаблонов
    saveAutoJB();
}

// ===== MOVE TEMPLATE TO "Выдано" AFTER SUCCESS =====
function moveTemplateToIssuedById(tplId) {
    if (!tplId) return;
    const all = loadTemplates();
    const idx = all.findIndex(t => t.id === tplId);
    if (idx < 0) return;
    if ((all[idx].category || '') !== 'Не выдано') return;

    all[idx].category = 'Выдано';
    saveTemplates(all);
    templates = loadTemplates();

    try { renderCategories(); renderTemplates(); } catch(e){}
    logEvent({ type:'auto_move_to_issued', templateId: tplId });
}


    // ================== HELPERS ==================
    function genId() { return 't_' + Math.random().toString(36).slice(2,9); }
    function nowIso() { return (new Date()).toISOString(); }
    function safeParse(s, fallback) { try { return JSON.parse(s); } catch(e) { return fallback; } }
    function escapeHtml(s) { return (s||'').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;'); }
    function extractKeywords(s) {
        if (!s) return [];
        return Array.from(new Set((s.toLowerCase().match(/[а-яёa-z0-9]{3,}/gi) || []).map(x => x.toLowerCase())));
    }

    // ================== DEFAULTS ==================
    const DEFAULT_TEMPLATES = [
        { id: genId(), name: 'Жалоба: Оскорбления', category: 'Общие', text: '[CENTER][B][SIZE=6]Мой ник: ВашНик\nНик нарушителя: Имя_Нарушителя\nНарушение: Оскорбления\nДоказательства: ссылка\n[/SIZE][/B][/CENTER]', keywords: ['оскорбл','руг'], order:0 },
        { id: genId(), name: 'Жалоба: Спам', category: 'Общие', text: '[CENTER][B][SIZE=6]Мой ник:\nНик нарушителя:\nНарушение: Спам\nДоказательства:\n[/SIZE][/B][/CENTER]', keywords: ['спам','реклама'], order:1 }
    ];
    const DEFAULT_FORMS = [
        { id: genId(), name: 'Форма жалобы', content: '[CENTER][B][SIZE=6]Мой ник:\nНик нарушителя:\nНарушение:\nДоказательства:\n[/SIZE][/B][/CENTER]' },
        { id: genId(), name: 'Базовая форма', content: '[B]Жалоба на нарушение[/B]\n\nНик нарушителя:\nСуть нарушения:\nДоказательства:\nДата и время:' }
    ];

    // ================== STORAGE ACCESS ==================
    function loadTemplates() {
        const raw = localStorage.getItem(STORAGE_KEY);
        if (!raw) return DEFAULT_TEMPLATES.slice();
        const parsed = safeParse(raw, null);
        if (!Array.isArray(parsed) || !parsed.length) return DEFAULT_TEMPLATES.slice();
        return parsed;
    }
    function saveTemplates(templates, broadcast = true) {
        try {
            localStorage.setItem(STORAGE_KEY, JSON.stringify(templates));
            if (broadcast) localStorage.setItem(STORAGE_KEY + '_updated_at', String(Date.now()));
        } catch(e) { console.error('saveTemplates', e); }
    }
    function loadForms() {
        const raw = localStorage.getItem(FORMS_KEY);
        if (!raw) return DEFAULT_FORMS.slice();
        const parsed = safeParse(raw, null);
        if (!Array.isArray(parsed)) return DEFAULT_FORMS.slice();
        return parsed;
    }
    function saveForms(forms) {
        try { localStorage.setItem(FORMS_KEY, JSON.stringify(forms)); } catch(e){ console.error('saveForms', e); }
    }
    function loadState() {
        return safeParse(localStorage.getItem(STATE_KEY), {});
    }
    function saveState(s) { try { localStorage.setItem(STATE_KEY, JSON.stringify(s || {})); } catch(e) { console.error('saveState', e); } }

    // логирование событий (аналитика)
    function ensureLogs() {
        const cur = safeParse(localStorage.getItem(LOG_KEY), null);
        if (!Array.isArray(cur)) { localStorage.setItem(LOG_KEY, JSON.stringify([])); localStorage.setItem(LOG_KEY + '_updated_at', String(Date.now())); }
    }
    function logEvent(evt) {
        try {
            ensureLogs();
            const cur = safeParse(localStorage.getItem(LOG_KEY), []);
            cur.push(Object.assign({ ts: nowIso() }, evt));
            // trim
            const max = 4000;
            if (cur.length > max) cur.splice(0, cur.length - max);
            localStorage.setItem(LOG_KEY, JSON.stringify(cur));
            localStorage.setItem(LOG_KEY + '_updated_at', String(Date.now()));
        } catch(e){ console.error('logEvent', e); }
    }

    // ================== STATE ==================
    let state = loadState();
    state.buttonStyle = state.buttonStyle || { paddingY:6, paddingX:10, fontSize:14 };
    state.compact = !!state.compact;
    let templates = loadTemplates();
    let forms = loadForms();
    ensureLogs();

    // ================== STYLES (BUTTONS) ==================
    function ensureButtonStyleElement() {
        let style = document.getElementById('jbButtonStyles_v3_full');
        if (!style) { style = document.createElement('style'); style.id = 'jbButtonStyles_v3_full'; document.head.appendChild(style); }
        return style;
    }
    function applyButtonStyles() {
        const style = ensureButtonStyleElement();
        const bs = state.buttonStyle || { paddingY:6, paddingX:10, fontSize:14 };
        style.textContent = `
            #jbMainModal_v3 button, #jbEditModal_v3 button, #jbAnalyticsModal_v3 button, .jb-floating-btn { padding: ${bs.paddingY}px ${bs.paddingX}px !important; font-size: ${bs.fontSize}px !important; border-radius:6px; }
            #jbMainModal_v3 .compact .jb-insert-btn { padding:${Math.max(2, bs.paddingY-2)}px ${Math.max(4, bs.paddingX-4)}px !important; }
        `;
    }
    applyButtonStyles();

    // ================== MODALS z-index constants ==================
    const Z_MAIN = 100000;        // основное
    const Z_EDIT = 100001;        // редактор шаблона
    const Z_FORMS_MENU = 100002;  // меню форм
    const Z_BTN_CONFIG = 100003;  // настройка кнопок
    const Z_BBHELP = 100004;      // BB-коды
    const Z_ANALYTICS = 100005;   // аналитика
    const Z_AUTO = 100006;        // автовыдача

    // ================== MAIN MODAL (Шаблоны) ==================
    let mainModal = null;
    function createMainModal() {
        if (document.getElementById('jbMainModal_v3')) { showMainModal(); return; }

        templates = loadTemplates();
        forms = loadForms();

        mainModal = document.createElement('div');
        mainModal.id = 'jbMainModal_v3';
        mainModal.style.cssText = `position:fixed;left:0;top:0;width:100%;height:100%;background:rgba(0,0,0,0.45);display:flex;align-items:center;justify-content:center;z-index:${Z_MAIN};`;
        mainModal.innerHTML = `
            <div id="jbMainContent_v3" style="width:${state.width||980}px;max-width:95vw;height:${state.height||560}px;max-height:92vh;background:var(--jb-bg,#fff);color:var(--jb-fg,#111);border-radius:10px;display:flex;flex-direction:column;overflow:hidden;box-shadow:0 12px 40px rgba(0,0,0,0.6);position:relative;">
                <div id="jbHeader_v3" style="padding:10px 12px;display:flex;align-items:center;justify-content:space-between;cursor:move;border-bottom:1px solid rgba(0,0,0,0.06);">
                    <div style="display:flex;gap:10px;align-items:center;"><strong>📄 Шаблоны ЖБ — Менеджер</strong><small style="opacity:0.7;">(Alt+J)</small></div>
                    <div style="display:flex;gap:8px;align-items:center;">
                        <input id="jbSearch_v3" placeholder="Поиск..." style="padding:6px 8px;border-radius:6px;border:1px solid #ccc;width:320px;">
                        <button id="jbCompactToggle_v3" title="Компактный режим">🔳</button>
                        <button id="jbDarkToggle_v3" title="Тёмная тема">🌙</button>
                        <button id="jbBtnConfig_v3" title="Настройка кнопок">⚙️</button>
                        <button id="jbExport_v3" title="Экспорт">⬇</button>
                        <button id="jbImport_v3" title="Импорт">⬆</button>
                        <button id="jbAnalyticsOpen_v3" title="Аналитика">📊</button>
                        <button id="jbCloseModal_v3" style="background:#c0392b;color:#fff;padding:6px 10px;border-radius:6px;">Закрыть</button>
                    </div>
                </div>
                <div style="display:flex;flex:1;min-height:0;">
                    <div id="jbLeft_v3" style="width:300px;border-right:1px solid rgba(0,0,0,0.06);padding:12px;box-sizing:border-box;overflow:auto;">
                        <div style="display:flex;gap:8px;margin-bottom:12px;">
                            <button id="jbAdd_v3">➕ Добавить</button>
                            <button id="jbAddCat_v3">📂 Добавить кат.</button>
                            <button id="jbImportForm_v3" title="Управление формами">▤ Формы</button>
                        </div>
                        <div id="jbCategories_v3" style="display:flex;flex-direction:column;gap:6px;"></div>
                        <hr style="opacity:0.06;margin-top:12px;">
                        <div style="margin-top:8px;">
                            <strong>Сохранённые формы</strong>
                            <div id="jbFormsList_v3" style="margin-top:8px;display:flex;flex-direction:column;gap:6px;"></div>
                        </div>
                    </div>
                    <div id="jbRight_v3" style="flex:1;padding:12px;box-sizing:border-box;overflow:auto;min-height:0;">
                        <div id="jbSuggest_v3" style="margin-bottom:8px;"></div>
                        <div id="jbTemplateList_v3" style="display:flex;flex-direction:column;gap:8px;"></div>
                    </div>
                </div>
            </div>
        `;
        document.body.appendChild(mainModal);

        const content = document.getElementById('jbMainContent_v3');
        content.style.setProperty('--jb-bg', state.dark ? '#1b1b1d' : '#fff');
        content.style.setProperty('--jb-fg', state.dark ? '#e9e9ee' : '#111');

        makeDraggable(content, document.getElementById('jbHeader_v3'));
        addResizeHandle(content);

        attachMainHandlers();

        renderCategories();
        renderFormsList();
        renderTemplates();
        suggestTemplate();

        setTimeout(()=>{ document.getElementById('jbSearch_v3')?.focus(); }, 60);
    }
    function showMainModal() { const el=document.getElementById('jbMainModal_v3'); if(el) el.style.display='flex'; }
    function closeMainModal() { document.getElementById('jbMainModal_v3')?.remove(); document.getElementById('jbEditModal_v3')?.remove(); }

    // ================== DRAG/RESIZE ==================
    function makeDraggable(container, handle) {
        let dragging=false, startX, startY, startLeft, startTop;
        handle.addEventListener('mousedown', (ev)=> {
            dragging=true; startX=ev.clientX; startY=ev.clientY;
            const rect = container.getBoundingClientRect();
            startLeft = rect.left; startTop = rect.top;
            container.style.position='absolute'; container.style.margin='0';
            document.body.style.userSelect='none';
        });
        window.addEventListener('mousemove', (ev)=> {
            if (!dragging) return;
            const dx = ev.clientX - startX, dy = ev.clientY - startY;
            container.style.left = (startLeft + dx) + 'px';
            container.style.top = (startTop + dy) + 'px';
        });
        window.addEventListener('mouseup', ()=> {
            if (dragging) { dragging=false; document.body.style.userSelect=''; persistModalSizeAndPos(); }
        });
    }
    function addResizeHandle(container) {
        // make sure handle exists inside container
        const handleId = 'jbResizeHandle_v3';
        const existing = document.getElementById(handleId);
        if (existing) existing.remove();
        const handle = document.createElement('div');
        handle.id = handleId;
        handle.style.cssText = 'width:14px;height:14px;position:absolute;right:12px;bottom:12px;cursor:se-resize;z-index:' + (Z_MAIN+1) + ';';
        container.appendChild(handle);
        let resizing=false, startW, startH, startX, startY;
        handle.addEventListener('mousedown', (e)=>{ e.preventDefault(); resizing=true; startW=container.offsetWidth; startH=container.offsetHeight; startX=e.clientX; startY=e.clientY; document.body.style.userSelect='none'; });
        window.addEventListener('mousemove', (e)=>{ if(!resizing) return; const dx=e.clientX-startX, dy=e.clientY-startY; container.style.width = Math.max(520, startW+dx)+'px'; container.style.height = Math.max(360, startH+dy)+'px'; });
        window.addEventListener('mouseup', ()=>{ if(resizing){ resizing=false; document.body.style.userSelect=''; persistModalSizeAndPos(); } });
    }
    function persistModalSizeAndPos() {
        const content = document.getElementById('jbMainContent_v3'); if (!content) return;
        state.width = content.offsetWidth; state.height = content.offsetHeight;
        if (content.style.position === 'absolute') { state.left = parseInt(content.style.left || 0); state.top = parseInt(content.style.top || 0); }
        saveState(state);
    }

    // ================== RENDER: CATEGORIES / FORMS / TEMPLATES ==================

    function deleteCategory(catName) {
        if (!catName || catName === 'Без категории') return;
        const all = loadTemplates();
        // не удаляем шаблоны — только переносим их в "Без категории"
        all.forEach(t => {
            if (t.name === '__category_placeholder__') return;
            if ((t.category || 'Без категории') === catName) t.category = 'Без категории';
        });
        // удаляем только placeholder-метки категории (если они есть)
        const cleaned = all.filter(t => !(t.name === '__category_placeholder__' && (t.category || '') === catName));
        cleaned.forEach((it,i)=> it.order = i);
        saveTemplates(cleaned);
        templates = loadTemplates();
        if (state.currentCategory === catName) { state.currentCategory = null; saveState(state); }
        renderCategories();
        renderTemplates();
        logEvent({ type:'delete_category', category: catName });
    }

    function renderCategories() {
        const catEl = document.getElementById('jbCategories_v3'); if (!catEl) return;
        templates = loadTemplates();
        const cats = Array.from(new Set(templates.map(t=>t.category||'Без категории')));
        const normalized = cats.filter(c => c !== 'Без категории').sort();
        if (cats.includes('Без категории')) normalized.unshift('Без категории');
        catEl.innerHTML = '';
        const allBtn = document.createElement('div'); allBtn.textContent='Все категории'; styleCategoryItem(allBtn, !state.currentCategory); allBtn.onclick = ()=>{ state.currentCategory=null; saveState(state); renderTemplates(); renderCategories(); }; catEl.appendChild(allBtn);
        normalized.forEach(c => {
            const row = document.createElement('div');
            row.style.cssText = 'display:flex;align-items:center;gap:8px;';
            const d = document.createElement('div');
            d.textContent = c;
            d.style.flex = '1';
            styleCategoryItem(d, state.currentCategory === c);
            d.onclick = ()=>{ state.currentCategory = c; saveState(state); renderTemplates(); renderCategories(); };
            row.appendChild(d);

            if (c !== 'Без категории') {
                const del = document.createElement('button');
                del.textContent = '🗑';
                del.title = 'Удалить категорию (шаблоны не удаляются)';
                del.style.cssText = 'padding:4px 8px;border-radius:6px;opacity:0.85;';
                del.onclick = (e)=>{ e.stopPropagation(); if(confirm('Удалить категорию "'+c+'"?\nШаблоны НЕ удалятся — они перейдут в "Без категории".')) deleteCategory(c); };
                row.appendChild(del);
            }
            catEl.appendChild(row);
        });
    }
    function styleCategoryItem(el, active) { el.style.padding='6px'; el.style.cursor='pointer'; el.style.borderRadius='6px'; if (active) el.style.background='rgba(255,45,149,0.08)'; else el.style.background='transparent'; }

    function renderFormsList() {
        const container = document.getElementById('jbFormsList_v3'); if (!container) return;
        forms = loadForms();
        container.innerHTML = '';
        forms.forEach(f => {
            const row = document.createElement('div'); row.style.cssText = 'display:flex;justify-content:space-between;align-items:center;padding:6px;background:rgba(0,0,0,0.02);border-radius:6px;';
            row.innerHTML = `<div style="font-size:13px;">${escapeHtml(f.name)}</div>`;
            const bwrap = document.createElement('div'); bwrap.style.display='flex'; bwrap.style.gap='6px';
            const ins = document.createElement('button'); ins.textContent='Вставить'; ins.onclick = ()=>insertFormToEditor(f.content);
            const ed = document.createElement('button'); ed.textContent='Ред.'; ed.onclick=()=>openFormEditor(f);
            const del = document.createElement('button'); del.textContent='Уд.'; del.onclick = ()=>{ if(confirm('Удалить форму?')){ const cur = loadForms().filter(x=>x.id!==f.id); saveForms(cur); renderFormsList(); } };
            bwrap.appendChild(ins); bwrap.appendChild(ed); bwrap.appendChild(del); row.appendChild(bwrap); container.appendChild(row);
        });
    }

    function renderTemplates() {
        const list = document.getElementById('jbTemplateList_v3'); if (!list) return;
        list.innerHTML = ''; templates = loadTemplates();
        const searchVal = (document.getElementById('jbSearch_v3')?.value || '').toLowerCase().trim();
        const categoryFilter = state.currentCategory || null;
        templates.sort((a,b)=>(a.order||0)-(b.order||0));
        const filtered = templates.filter(t=>{
            if (t.name === '__category_placeholder__') return false;
            if (categoryFilter && (t.category||'Без категории') !== categoryFilter) return false;
            if (!searchVal) return true;
            return (t.name||'').toLowerCase().includes(searchVal) || (t.category||'').toLowerCase().includes(searchVal) || (t.text||'').toLowerCase().includes(searchVal);
        });
        if (!filtered.length) { list.innerHTML='<div style="opacity:0.7;">Шаблонов не найдено</div>'; return; }
        filtered.forEach(t=>{
            const card = document.createElement('div'); card.style.cssText = 'border:1px solid rgba(0,0,0,0.06); padding:10px; border-radius:6px; display:flex; justify-content:space-between; align-items:center;';
            if (state.compact) card.style.padding='6px';
            const left = document.createElement('div'); left.style.flex='1'; left.style.minWidth='0';
            const title = document.createElement('div'); title.innerHTML = `<b>${escapeHtml(t.name)}</b> <small style="opacity:0.6">[${escapeHtml(t.category||'Без категории')}]</small>`;
            left.appendChild(title);
            const preview = document.createElement('div'); preview.style.marginTop='6px'; preview.style.opacity='0.8'; preview.style.maxHeight = state.compact ? '36px' : '120px'; preview.style.overflow='hidden'; preview.innerHTML = escapeHtml(t.text||'').replace(/\n/g,'<br>');
            left.appendChild(preview);
            const right = document.createElement('div'); right.style.display='flex'; right.style.gap='6px'; right.style.flexShrink='0';
            const insertBtn = document.createElement('button'); insertBtn.className='jb-insert-btn'; insertBtn.textContent='📄 Вставить'; insertBtn.onclick = ()=>{ insertTemplate(t); };
            const editBtn = document.createElement('button'); editBtn.textContent='✏ Ред.'; editBtn.onclick = ()=>openEditTemplateModal(t.id);
            const delBtn = document.createElement('button'); delBtn.textContent='🗑'; delBtn.onclick = ()=>{ if(confirm('Удалить шаблон?')){ const all = loadTemplates(); const idx = all.findIndex(x=>x.id===t.id); if(idx>=0){ all.splice(idx,1); all.forEach((it,i)=>it.order=i); saveTemplates(all); renderCategories(); renderTemplates(); } } };
            const moveUp = document.createElement('button'); moveUp.textContent='▲'; moveUp.title='Вверх'; moveUp.onclick = ()=>moveTemplate(t.id, -1);
            const moveDown = document.createElement('button'); moveDown.textContent='▼'; moveDown.title='Вниз'; moveDown.onclick = ()=>moveTemplate(t.id, 1);
            right.appendChild(insertBtn); right.appendChild(editBtn); right.appendChild(delBtn); right.appendChild(moveUp); right.appendChild(moveDown);
            card.appendChild(left); card.appendChild(right); list.appendChild(card);
        });
        applyButtonStyles();
    }
    function moveTemplate(id, dir) { const all = loadTemplates(); const i = all.findIndex(x=>x.id===id); if(i<0) return; const j = i+dir; if(j<0||j>=all.length) return; [all[i], all[j]] = [all[j], all[i]]; all.forEach((it,idx)=>it.order=idx); saveTemplates(all); renderTemplates(); }

    // ================== SUGGESTION ==================
    function getEditorText() {
        let s='';
        const iframes = Array.from(document.querySelectorAll('iframe'));
        for (const iframe of iframes) {
            try {
                const doc = iframe.contentDocument || (iframe.contentWindow && iframe.contentWindow.document);
                if (!doc) continue;
                const ed = doc.querySelector('body[contenteditable="true"]');
                if (ed) { s = ed.innerText || ed.textContent || ''; break; }
            } catch(e){}
        }
        if (!s) {
            const ed = document.querySelector('body[contenteditable="true"]');
            if (ed) s = ed.innerText || ed.textContent || '';
        }
        const threadText = Array.from(document.querySelectorAll('.message, .post, .ipsPost, .messageText') || []).map(n=>n.innerText||'').join('\n');
        if (threadText.length > s.length) s = threadText;
        return (s||'').toLowerCase();
    }
    function suggestTemplate() {
        const area = document.getElementById('jbSuggest_v3'); if (!area) return;
        const editorText = getEditorText(); if (!editorText) { area.innerHTML=''; return; }
        const all = loadTemplates();
        const scored = all.map(t => {
            const keys = (t.keywords && t.keywords.length) ? t.keywords : extractKeywords((t.name||'') + ' ' + (t.text||''));
            let score = 0;
            keys.forEach(k=>{ if(k && editorText.includes(k)) score+=1; });
            if ((t.name||'').toLowerCase().split(/\s+/).some(w=>w && editorText.includes(w))) score+=0.5;
            return { t, score };
        }).filter(x=>x.score>0).sort((a,b)=>b.score-a.score);
        if (!scored.length) { area.innerHTML=''; return; }
        const top = scored[0];
        area.innerHTML = `<div style="padding:8px;border:1px dashed rgba(0,0,0,0.08);border-radius:8px;">Предложение: <b>${escapeHtml(top.t.name)}</b> <button class="jb-suggest-apply" data-id="${top.t.id}">Применить</button></div>`;
        const btn = area.querySelector('.jb-suggest-apply');
        if (btn) btn.onclick = (e)=>{ const id=e.target.dataset.id; const t = loadTemplates().find(x=>x.id===id); if(t) insertTemplate(t); };
    }

    // ================== INSERT / PASTE ==================
    function insertTemplate(template) {
        if (!template) return;
        let offender='', violation='';
        const txt = template.text || '';
        const offMatch = txt.match(/Ник нарушителя:\s*([^\n\r]+)/i);
        const violMatch = txt.match(/Нарушение:\s*([^\n\r]+)/i);
        if (offMatch) offender = offMatch[1].trim();
        if (violMatch) violation = violMatch[1].trim();

        const titleField = document.querySelector('input[name="title"], input#ctrl_title_thread_create, input[type="text"].ipsType, input[name="topic_title"]');
        if (titleField) {
            let titleText = template.name;
            if (offender && violation) titleText = `${offender} | ${violation}`;
            else if (offender) titleText = offender;
            else if (violation) titleText = violation;
            try { titleField.value = titleText; titleField.dispatchEvent(new Event('input',{bubbles:true})); titleField.dispatchEvent(new Event('change',{bubbles:true})); } catch(e){}
        }

        const inserted = tryInsertIntoIframes(template.text) || tryInsertIntoEditable(template.text) || tryInsertIntoTextarea(template.text);
        if (inserted) {
            logEvent({ type:'insert', templateId: template.id || null, templateName: template.name || null, result: 'ok' });
            closeMainModal();
        } else {
            alert('Не найден редактор для вставки — откройте окно ответа/редактирования на форуме.');
            logEvent({ type:'insert', templateId: template.id || null, templateName: template.name || null, result: 'failed' });
        }
    }
    function tryInsertIntoIframes(text) {
        const iframes = Array.from(document.querySelectorAll('iframe'));
        for (const iframe of iframes) {
            try {
                const doc = iframe.contentDocument || (iframe.contentWindow && iframe.contentWindow.document);
                if (!doc) continue;
                const editableBody = doc.querySelector('body[contenteditable="true"]');
                if (editableBody) { pasteBBCodeAtCursor(doc, text); return true; }
            } catch(e) {}
        }
        return false;
    }
    function tryInsertIntoEditable(text) {
        try {
            const editableBody = document.querySelector('body[contenteditable="true"]');
            if (editableBody) { pasteBBCodeAtCursor(document, text); return true; }
        } catch(e){}
        return false;
    }
    function tryInsertIntoTextarea(text) {
        try {
            const ta = Array.from(document.querySelectorAll('textarea')).find(t => t.offsetParent !== null) || document.querySelector('textarea');
            if (ta) {
                const start = (typeof ta.selectionStart === 'number') ? ta.selectionStart : ta.value.length;
                const v = ta.value || '';
                ta.value = v.slice(0,start) + text + v.slice(start);
                ta.dispatchEvent(new Event('input',{bubbles:true}));
                return true;
            }
        } catch(e){}
        return false;
    }
    function pasteBBCodeAtCursor(doc, text) {
        const sel = (doc.getSelection && doc.getSelection());
        const html = (text||'').replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/\n/g,"<br>").replace(/  /g,"&nbsp;&nbsp;");
        try {
            if (sel && sel.rangeCount > 0) {
                const range = sel.getRangeAt(0);
                const el = doc.createElement('span');
                el.innerHTML = html;
                const frag = doc.createDocumentFragment();
                let lastNode;
                while ((lastNode = el.firstChild)) frag.appendChild(lastNode);
                range.deleteContents();
                range.insertNode(frag);
                if (lastNode) {
                    range.setStartAfter(lastNode); range.setEndAfter(lastNode); sel.removeAllRanges(); sel.addRange(range);
                }
            } else {
                const body = doc.querySelector && doc.querySelector('body[contenteditable="true"]');
                if (body) body.innerHTML += html;
            }
        } catch(e){ console.error('pasteBBCodeAtCursor', e); }
    }

    function insertFormToEditor(formContent) {
        const inserted = tryInsertIntoIframes(formContent) || tryInsertIntoEditable(formContent) || tryInsertIntoTextarea(formContent);
        if (inserted) logEvent({ type:'insert_form', result:'ok' });
        else logEvent({ type:'insert_form', result:'failed' });
    }
    // ================== AUTO JB: PARSE / INSERT / SEND ==================
    function parseJBBlock(raw) {
        const s = (raw || '').trim();
        if (!s) return { title: '', body: '' };

        // Поддержка формата:
        // Заголовок: ...
        // Текст:
        // ...
        let title = '';
        let body = s;

        const titleMatch = s.match(/^(?:\s*Заголовок\s*:\s*)(.+)$/im);
        if (titleMatch) title = (titleMatch[1] || '').trim();

        const bodyMatch = s.match(/\bТекст\s*:\s*([\s\S]*)$/im);
        if (bodyMatch) body = (bodyMatch[1] || '').trim();

        // если использовал разделители
        body = body.replace(/^===ЖБ===/i,'').replace(/===END===\s*$/i,'').trim();

        return { title, body };
    }

    function setThreadTitleIfPossible(title) {
        if (!title) return;
        const titleField = document.querySelector('input[name="title"], input#ctrl_title_thread_create, input[name="topic_title"], input[type="text"][name*="title"]');
        if (!titleField) return;
        try {
            titleField.value = title;
            titleField.dispatchEvent(new Event('input', { bubbles: true }));
            titleField.dispatchEvent(new Event('change', { bubbles: true }));
        } catch(e){}
    }

    function autoInsertAndSend(rawJB) {
        const parsed = parseJBBlock(rawJB);
        if (parsed.title) setThreadTitleIfPossible(parsed.title);

        const text = parsed.body || rawJB || '';
        const inserted =
            tryInsertIntoIframes(text) ||
            tryInsertIntoEditable(text) ||
            tryInsertIntoTextarea(text);

        if (!inserted) throw new Error('editor_not_found');

        const submit = document.querySelector('input[type="submit"][value="Создать тему"].button.primary')
            || document.querySelector('input[type="submit"][value="Создать тему"]')
            || document.querySelector('button[type="submit"]');

        if (!submit) throw new Error('submit_not_found');

        submit.click();
        return true;
    }

    function autoJBResetTimers() {
        autoJB.nextAt = 0;
        autoJB.lastError = '';
        saveAutoJB();
    }

    
function autoJBLoop() {
    if (!autoJB.running) return;

    // если очередь пустая — набираем из категории "Не выдано"
    if (!autoJB.queue.length) {
        refillQueueFromNotIssued();
        if (!autoJB.queue.length) {
            autoJB.running = false;
            autoJB.lastError = 'Категория "Не выдано" пуста';
            autoJB.nextAt = 0;
            saveAutoJB();
            renderAutoUI();
            alert('Категория "Не выдано" пуста');
            return;
        }
    }

    const now = Math.floor(Date.now() / 1000);
    if (autoJB.nextAt && now < autoJB.nextAt) {
        renderAutoUI();
        setTimeout(autoJBLoop, 1000);
        return;
    }

    const item = autoJB.queue.shift();

    try {
        // поддержка старого формата (когда в очереди лежал текст)
        if (typeof item === 'string' && item.startsWith('t_')) {
            const tpl = loadTemplates().find(t => t && t.id === item);
            if (!tpl) throw new Error('template_not_found');
            // 🔀 автопереход в нужный редактор
        if (!ensureCorrectCreateThreadPage(tpl)) {
            autoJB.queue.unshift(tpl.id);
            saveAutoJB();
            return;
        }

        autoInsertAndSend(tpl.text);
            moveTemplateToIssuedById(tpl.id);
            logEvent({ type:'auto_send', result:'ok', templateId: tpl.id });
        } else {
            // fallback: если в очереди лежит сырой текст (старые данные)
            autoInsertAndSend(item);
            logEvent({ type:'auto_send', result:'ok' });
        }

        autoJB.sent++;
        autoJB.lastError = '';
        autoJB.nextAt = now + AUTO_CD_SECONDS;
    } catch (e) {
        console.error('AUTO JB ERROR', e);
        autoJB.errors++;
        autoJB.lastError = String(e && e.message ? e.message : e);

        // возвращаем обратно, чтобы можно было повторить
        autoJB.queue.unshift(item);
        autoJB.nextAt = now + AUTO_CD_SECONDS;

        logEvent({ type:'auto_send', result:'fail', error: autoJB.lastError });
    }

    saveAutoJB();
    renderAutoUI();
    setTimeout(autoJBLoop, 1000);
}

// ================== AUTO JB: UI MODAL ==================
    function openAutoModal() {
        if (document.getElementById('jbAutoModal_v3')) { document.getElementById('jbAutoModal_v3').style.display='flex'; renderAutoUI(); return; }

        const modal = document.createElement('div');
        modal.id = 'jbAutoModal_v3';
        modal.style.cssText = `position:fixed;left:0;top:0;width:100%;height:100%;background:rgba(0,0,0,0.55);display:flex;align-items:center;justify-content:center;z-index:${Z_AUTO};`;

        modal.innerHTML = `
            <div style="width:980px;max-width:95vw;height:78vh;max-height:92vh;background:var(--jb-bg,#fff);color:var(--jb-fg,#111);border-radius:12px;box-shadow:0 12px 40px rgba(0,0,0,0.6);display:flex;flex-direction:column;overflow:hidden;">
                <div style="padding:10px 12px;display:flex;align-items:center;justify-content:space-between;border-bottom:1px solid rgba(0,0,0,0.08);">
                    <div style="display:flex;gap:10px;align-items:center;">
                        <strong>🤖 Автовыдача ЖБ</strong>
                        <small style="opacity:0.7;">КД: ${AUTO_CD_SECONDS}s</small>
                    </div>
                    <div style="display:flex;gap:8px;align-items:center;">
                        <button id="jbAutoStart_v3">▶ Старт</button>
                        <button id="jbAutoPause_v3">⏸ Пауза</button>
                        <button id="jbAutoRetry_v3" title="Сброс таймера и повтор">🔁 Повтор</button>
                        <button id="jbAutoClear_v3" title="Очистить очередь">🧹 Очистить</button>
                        <button id="jbAutoClose_v3" style="background:#c0392b;color:#fff;">Закрыть</button>
                    </div>
                </div>

                <div style="display:flex;gap:12px;flex:1;min-height:0;padding:12px;box-sizing:border-box;">
                    
<div style="flex:1;min-width:0;display:flex;flex-direction:column;gap:10px;">
    <div style="display:flex;gap:8px;align-items:center;justify-content:space-between;">
        <strong>📥 Очередь берётся из категории “Не выдано”</strong>
        <small style="opacity:0.7;">Нажми “Старт” — и он сам отправит все по очереди</small>
    </div>
    <div style="background:rgba(0,0,0,0.04);border-radius:10px;padding:12px;line-height:1.6;">
        <div>✅ Шаблоны берутся автоматически из категории <b>Не выдано</b></div>
        <div>✅ После успешной отправки шаблон переносится в категорию <b>Выдано</b></div>
        <div>⏱ КД между отправками: <b>45 секунд</b></div>
        <div style="margin-top:10px;display:flex;gap:8px;flex-wrap:wrap;">
            <button id="jbAutoRefreshFromCat_v3" title="Пересобрать очередь из категории Не выдано">🔄 Пересобрать очередь</button>
            <button id="jbAutoClearCat_v3" title="Очистить категорию Не выдано (перенос в Без категории)">🧹 Очистить “Не выдано”</button>
        </div>
    </div>
    <div style="opacity:0.8;font-size:13px;">
        Подсказка: добавляй ЖБ-шаблоны в категорию <b>Не выдано</b> через “Ред.” → категория.
    </div>
</div>

<div style="width:360px;max-width:42vw;display:flex;flex-direction:column;gap:10px;">
                        <div style="background:rgba(0,0,0,0.04);border-radius:10px;padding:10px;">
                            <div><b>📊 Статистика</b></div>
                            <div style="margin-top:6px;line-height:1.55;">
                                Выдано: <b id="jbAutoSent_v3">0</b><br>
                                Ошибки: <b id="jbAutoErr_v3">0</b><br>
                                В очереди: <b id="jbAutoLeft_v3">0</b><br>
                                Следующая отправка через: <b id="jbAutoTimer_v3">—</b><br>
                                Статус: <b id="jbAutoStatus_v3">—</b><br>
                                Последняя ошибка: <span id="jbAutoLastErr_v3" style="opacity:0.75;">—</span>
                            </div>
                        </div>

                        <div style="flex:1;min-height:0;overflow:auto;border:1px solid rgba(0,0,0,0.08);border-radius:10px;padding:10px;">
                            <div style="display:flex;justify-content:space-between;align-items:center;">
                                <b>📋 Очередь</b>
                                <small style="opacity:0.7;">клик ❌ удаляет</small>
                            </div>
                            <div id="jbAutoQueueList_v3" style="margin-top:10px;display:flex;flex-direction:column;gap:8px;"></div>
                        </div>
                    </div>
                </div>
            </div>
        `;
        document.body.appendChild(modal);

        document.getElementById('jbAutoClose_v3').onclick = ()=> (modal.style.display='none');
        document.getElementById('jbAutoStart_v3').onclick = ()=> { refillQueueFromNotIssued(); autoJB.running = true; saveAutoJB(); renderAutoUI(); autoJBLoop(); };
        document.getElementById('jbAutoPause_v3').onclick = ()=> { autoJB.running = false; saveAutoJB(); renderAutoUI(); };
        document.getElementById('jbAutoRetry_v3').onclick = ()=> { autoJBResetTimers(); if (!autoJB.running) { autoJB.running = true; } saveAutoJB(); renderAutoUI(); autoJBLoop(); };

        document.getElementById('jbAutoClear_v3').onclick = ()=> {
            if (!confirm('Очистить очередь ЖБ?')) return;
            autoJB.queue = [];
            autoJB.running = false;
            autoJB.nextAt = 0;
            saveAutoJB();
            renderAutoUI();
        };

document.getElementById('jbAutoRefreshFromCat_v3').onclick = ()=> {
    refillQueueFromNotIssued();
    autoJB.running = false;
    autoJB.nextAt = 0;
    autoJB.lastError = '';
    saveAutoJB();
    renderAutoUI();
    logEvent({ type:'auto_refill_from_category' });
};

document.getElementById('jbAutoClearCat_v3').onclick = ()=> {
    if (!confirm('Очистить категорию "Не выдано"?\nШаблоны НЕ удалятся — они перейдут в "Без категории".')) return;
    const all = loadTemplates();
    all.forEach(t => {
        if (t && t.name !== '__category_placeholder__' && (t.category || '') === 'Не выдано') {
            t.category = 'Без категории';
        }
    });
    saveTemplates(all);
    templates = loadTemplates();
    try { renderCategories(); renderTemplates(); } catch(e){}
    // и очередь тоже пересобираем
    refillQueueFromNotIssued();
    autoJB.running = false;
    autoJB.nextAt = 0;
    saveAutoJB();
    renderAutoUI();
    logEvent({ type:'auto_clear_category_not_issued' });
};


        renderAutoUI();
    }

    function renderAutoUI() {
        const m = document.getElementById('jbAutoModal_v3');
        if (!m) return;

        const sent = document.getElementById('jbAutoSent_v3');
        const err = document.getElementById('jbAutoErr_v3');
        const left = document.getElementById('jbAutoLeft_v3');
        const timer = document.getElementById('jbAutoTimer_v3');
        const status = document.getElementById('jbAutoStatus_v3');
        const lastErr = document.getElementById('jbAutoLastErr_v3');
        const list = document.getElementById('jbAutoQueueList_v3');

        if (sent) sent.textContent = String(autoJB.sent || 0);
        if (err) err.textContent = String(autoJB.errors || 0);
        if (left) left.textContent = String(autoJB.queue.length);

        const now = Math.floor(Date.now() / 1000);
        if (timer) timer.textContent = autoJB.nextAt ? String(Math.max(0, autoJB.nextAt - now)) + ' сек' : '—';

        if (status) status.textContent = autoJB.running ? 'RUN' : 'STOP';
        if (lastErr) lastErr.textContent = autoJB.lastError ? autoJB.lastError : '—';

        if (list) {
            list.innerHTML = '';
            
autoJB.queue.forEach((q, i) => {
    const row = document.createElement('div');
    row.style.cssText = 'border:1px solid rgba(0,0,0,0.08);border-radius:8px;padding:8px;display:flex;gap:8px;align-items:center;justify-content:space-between;';

    const preview = document.createElement('div');
    preview.style.cssText = 'flex:1;min-width:0;overflow:hidden;white-space:nowrap;text-overflow:ellipsis;opacity:0.9;';

    // если это id шаблона — показываем название
    if (typeof q === 'string' && q.startsWith('t_')) {
        const tpl = loadTemplates().find(t => t && t.id === q);
        preview.textContent = tpl ? (`${tpl.name} [${tpl.category || 'Без категории'}]`) : (`(не найдено) ${q}`);
    } else {
        // fallback: старый формат (сырой текст)
        preview.textContent = String(q || '').replace(/\s+/g,' ').slice(0, 140) || '(пусто)';
    }

    const del = document.createElement('button');
    del.textContent = '❌';
    del.title = 'Удалить из очереди';
    del.onclick = ()=> {
        autoJB.queue.splice(i, 1);
        saveAutoJB();
        renderAutoUI();
    };

    row.appendChild(preview);
    row.appendChild(del);
    list.appendChild(row);
});
        }
    }


    // ================== CRUD: TEMPLATE EDIT/ADD ==================
    function openEditTemplateModal(id) { openEditCreateModal(id ? loadTemplates().find(x=>x.id===id) : null); }
    function openAddTemplateModal() { openEditCreateModal(null); }

    function openEditCreateModal(t = null) {
        if (document.getElementById('jbEditModal_v3')) return;
        const categoriesOptions = Array.from(new Set(loadTemplates().map(tt => tt.category || 'Без категории'))).map(c=>`<option value="${escapeHtml(c)}">${escapeHtml(c)}</option>`).join('');
        const m = document.createElement('div'); m.id='jbEditModal_v3'; m.style.cssText = `position:fixed;left:0;top:0;width:100%;height:100%;background:rgba(0,0,0,0.45);display:flex;align-items:center;justify-content:center;z-index:${Z_EDIT};`;
        m.innerHTML = `
            <div style="background:var(--jb-bg,#fff);color:var(--jb-fg,#111);padding:14px;border-radius:10px;width:760px;max-width:95vw;max-height:90vh;overflow:auto;position:relative;">
                <h3 style="margin:0 0 8px 0;">${t?'Редактировать':'Добавить'} шаблон</h3>
                <div style="display:flex;gap:8px;align-items:center;margin-bottom:6px;">
                    <input id="jbEditName_v3" placeholder="Название шаблона" style="flex:1;padding:6px;" value="${t?escapeHtml(t.name):''}">
                    <select id="jbEditCategory_v3" style="width:220px;padding:6px;">
                        ${categoriesOptions}
                        <option value="__new_category__">+ Добавить новую...</option>
                    </select>
                </div>
                <textarea id="jbEditText_v3" style="width:100%;height:260px;padding:6px;box-sizing:border-box;" placeholder="Текст шаблона (BBcode)">${t?escapeHtml(t.text):''}</textarea>
                <div style="margin-top:6px; text-align:left;">
                    <button id="jbBBHelpBtn_v3" style="padding:6px 10px;">Подсказки BB-кодов</button>
                    <button id="jbInsertForm_v3_small" style="padding:6px 10px;margin-left:8px;">▤ Вставить форму</button>
                </div>
                <div id="jbBBHelpMenu_v3" style="display:none;margin-top:8px;border:1px solid #eee;border-radius:8px;padding:8px;background:#fafafa;color:#111;position:relative;z-index:${Z_BBHELP};">
                    <div style="display:flex;gap:6px;flex-wrap:wrap;">
                        <button class="jbBBInsert" data-code="[B][/B]">[B]</button>
                        <button class="jbBBInsert" data-code="[I][/I]">[I]</button>
                        <button class="jbBBInsert" data-code="[U][/U]">[U]</button>
                        <button class="jbBBInsert" data-code="[URL=][/URL]">[URL]</button>
                        <button class="jbBBInsert" data-code="[IMG][/IMG]">[IMG]</button>
                        <button class="jbBBInsert" data-code="[CENTER][/CENTER]">[CENTER]</button>
                        <button class="jbBBInsert" data-code="[COLOR=][/COLOR]">[COLOR]</button>
                        <button class="jbBBInsert" data-code="[SIZE=][/SIZE]">[SIZE]</button>
                        <button class="jbBBInsert" data-code="[QUOTE][/QUOTE]">[QUOTE]</button>
                        <button class="jbBBInsert" data-code="[LIST][*][/LIST]">[LIST]</button>
                    </div>
                </div>
                <div style="display:flex;gap:8px;justify-content:flex-end;margin-top:12px;">
                    <button id="jbSaveEdit_v3">Сохранить</button>
                    <button id="jbCancelEdit_v3">Отмена</button>
                </div>
            </div>
        `;
        document.body.appendChild(m);

        // forms menu button
        document.getElementById('jbInsertForm_v3_small').onclick = () => {
            const formsArr = loadForms();
            const menu = document.createElement('div');
            menu.style.cssText = `position:fixed;left:50%;top:50%;transform:translate(-50%,10px);background:#fff;border:1px solid #ccc;border-radius:6px;padding:8px;z-index:${Z_FORMS_MENU};max-height:260px;overflow:auto;min-width:320px;`;
            const header = document.createElement('div'); header.style.cssText='display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;padding-bottom:6px;border-bottom:1px solid #eee;';
            const title = document.createElement('strong'); title.textContent='Формы';
            const addBtn = document.createElement('button'); addBtn.textContent='+ Добавить'; addBtn.style.marginLeft='8px'; addBtn.onclick = ()=>openFormEditor(null, menu);
            header.appendChild(title); header.appendChild(addBtn); menu.appendChild(header);

            formsArr.forEach(f => {
                const item = document.createElement('div'); item.style.cssText='padding:8px;cursor:pointer;border-radius:4px;margin-bottom:4px;border:1px solid #f0f0f0;';
                const formName = document.createElement('div'); formName.textContent = f.name; formName.style.fontWeight='bold';
                const formPreview = document.createElement('div'); formPreview.textContent = (f.content || '').substring(0, 150) + '...'; formPreview.style.cssText='font-size:13px;opacity:0.7;margin-top:4px;';
                const buttons = document.createElement('div'); buttons.style.cssText='display:flex;gap:6px;margin-top:6px;';
                const insertBtn = document.createElement('button'); insertBtn.textContent='Вставить'; insertBtn.onclick = (e)=>{ e.stopPropagation(); const ta = document.getElementById('jbEditText_v3'); if(ta){ const start = ta.selectionStart||0; const end = ta.selectionEnd||0; ta.value = ta.value.substring(0,start) + f.content + ta.value.substring(end); ta.focus(); ta.selectionStart = ta.selectionEnd = start + f.content.length; } menu.remove(); };
                const editBtn = document.createElement('button'); editBtn.textContent='Ред.'; editBtn.onclick = (e)=>{ e.stopPropagation(); openFormEditor(f, menu); };
                const deleteBtn = document.createElement('button'); deleteBtn.textContent='Уд.'; deleteBtn.onclick = (e)=>{ e.stopPropagation(); if(confirm('Удалить форму?')){ const updatedForms = loadForms().filter(x=>x.id!==f.id); saveForms(updatedForms); menu.remove(); document.getElementById('jbInsertForm_v3_small')?.click(); } };
                buttons.appendChild(insertBtn); buttons.appendChild(editBtn); buttons.appendChild(deleteBtn);
                item.appendChild(formName); item.appendChild(formPreview); item.appendChild(buttons); menu.appendChild(item);
            });

            document.body.appendChild(menu);
            const close = (e) => { if (!menu.contains(e.target) && e.target !== document.getElementById('jbInsertForm_v3_small')) { menu.remove(); document.removeEventListener('mousedown', close); } };
            document.addEventListener('mousedown', close);
        };

        // BB-help toggle
        document.getElementById('jbBBHelpBtn_v3').onclick = ()=>{ const h = document.getElementById('jbBBHelpMenu_v3'); if(h) h.style.display = h.style.display === 'none' ? 'block' : 'none'; };
        m.querySelectorAll('.jbBBInsert').forEach(btn => btn.addEventListener('click', ()=> {
            const code = btn.dataset.code;
            const ta = document.getElementById('jbEditText_v3');
            if (!ta) return;
            const start = ta.selectionStart || 0; const end = ta.selectionEnd || 0; const value = ta.value || '';
            ta.value = value.slice(0, start) + code + value.slice(end);
            ta.focus(); ta.selectionStart = ta.selectionEnd = start + code.length;
        }));

        // category new handler
        const catSelect = document.getElementById('jbEditCategory_v3');
        catSelect.addEventListener('change', ()=> {
            if (catSelect.value === '__new_category__') {
                const newCat = prompt('Введите название новой категории');
                if (newCat) {
                    const option = document.createElement('option'); option.value = newCat; option.textContent = newCat;
                    catSelect.insertBefore(option, catSelect.querySelector('option[value="__new_category__"]'));
                    catSelect.value = newCat;
                } else {
                    catSelect.value = (Array.from(new Set(loadTemplates().map(tt => tt.category || 'Без категории')))[0]) || 'Без категории';
                }
            }
        });

        document.getElementById('jbCancelEdit_v3').onclick = ()=> m.remove();
        document.getElementById('jbSaveEdit_v3').onclick = ()=> {
            const name = (document.getElementById('jbEditName_v3').value||'').trim();
            const category = ((document.getElementById('jbEditCategory_v3').value||'').trim()) || 'Без категории';
            const text = (document.getElementById('jbEditText_v3').value||'');
            if (!name) return alert('Укажите название шаблона');
            const all = loadTemplates();
            if (t) {
                const idx = all.findIndex(x=>x.id===t.id);
                if (idx >= 0) { all[idx].name = name; all[idx].category = category; all[idx].text = text; all[idx].keywords = extractKeywords(name + ' ' + text); }
            } else {
                all.push({ id: genId(), name, category, text, keywords: extractKeywords(name + ' ' + text), order: all.length });
            }
            saveTemplates(all);
            templates = loadTemplates();
            renderCategories(); renderTemplates(); m.remove();
            logEvent({ type: t ? 'edit_template' : 'create_template', name, category });
        };
    }

    // ================== FORM EDITOR ==================
    function openFormEditor(form = null, parentMenu = null) {
        if (document.getElementById('jbFormEditor_v3')) return;
        const editor = document.createElement('div'); editor.id='jbFormEditor_v3'; editor.style.cssText = `position:fixed;left:0;top:0;width:100%;height:100%;background:rgba(0,0,0,0.5);display:flex;align-items:center;justify-content:center;z-index:${Z_FORMS_MENU+1};`;
        editor.innerHTML = `
            <div style="background:#fff;padding:14px;border-radius:10px;width:560px;max-width:95vw;max-height:90vh;overflow:auto;">
                <h3 style="margin:0 0 8px 0;">${form?'Редактировать':'Добавить'} форму</h3>
                <div style="margin-bottom:8px;"><input type="text" id="jbFormName_v3" placeholder="Название формы" style="width:100%;padding:6px;" value="${form?escapeHtml(form.name):''}"></div>
                <textarea id="jbFormContent_v3" style="width:100%;height:220px;padding:6px;">${form?escapeHtml(form.content):''}</textarea>
                <div style="display:flex;gap:8px;justify-content:flex-end;margin-top:8px;"><button id="jbFormSave_v3">Сохранить</button><button id="jbFormCancel_v3">Отмена</button></div>
            </div>
        `;
        document.body.appendChild(editor);
        document.getElementById('jbFormCancel_v3').onclick = ()=> editor.remove();
        document.getElementById('jbFormSave_v3').onclick = ()=> {
            const name = (document.getElementById('jbFormName_v3').value||'').trim(); const content = document.getElementById('jbFormContent_v3').value||'';
            if (!name) return alert('Укажите название формы');
            let updatedForms = loadForms();
            if (form) {
                const idx = updatedForms.findIndex(f=>f.id===form.id);
                if (idx >= 0) { updatedForms[idx].name = name; updatedForms[idx].content = content; }
            } else {
                updatedForms.push({ id: genId(), name, content });
            }
            saveForms(updatedForms); forms = loadForms(); editor.remove(); if (parentMenu) parentMenu.remove();
            renderFormsList();
            logEvent({ type: form ? 'edit_form' : 'create_form', name });
        };
    }

    // ================== EXPORT / IMPORT ==================
    function exportTemplates() {
        const data = loadTemplates();
        const blob = new Blob([JSON.stringify(data,null,2)],{type:'application/json'});
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a'); a.href=url; a.download='jb_templates_export.json'; document.body.appendChild(a); a.click(); a.remove(); URL.revokeObjectURL(url);
    }
    function importTemplates(file) {
        const reader = new FileReader();
        reader.onload = ()=> {
            try {
                const parsed = JSON.parse(reader.result);
                if (!Array.isArray(parsed)) throw new Error('Неверный формат: ожидается массив шаблонов');
                parsed.forEach(p=> { if(!p.id) p.id = genId(); if (p.order===undefined) p.order=0; if(!p.keywords) p.keywords = extractKeywords((p.name||'') + ' ' + (p.text||'')); });
                saveTemplates(parsed);
                templates = loadTemplates(); renderCategories(); renderTemplates(); alert('Импорт выполнен');
                logEvent({ type:'import_templates', count: parsed.length });
            } catch(e) { alert('Ошибка импорта: ' + (e.message||e)); }
        };
        reader.readAsText(file);
    }

    // ================== BUTTONS & HANDLERS ==================
    function attachMainHandlers() {
        document.getElementById('jbCloseModal_v3').onclick = ()=>{ persistModalSizeAndPos(); closeMainModal(); };
        document.getElementById('jbAdd_v3').onclick = openAddTemplateModal;
        document.getElementById('jbAddCat_v3').onclick = ()=> { const name = prompt('Название категории'); if(!name) return; const t = loadTemplates(); t.push({ id: genId(), name: '__category_placeholder__', category: name, text: '', keywords: [], order: t.length }); saveTemplates(t); templates = loadTemplates(); renderCategories(); renderTemplates(); };
        document.getElementById('jbImportForm_v3').onclick = ()=> openFormsManagerPopup();

        document.getElementById('jbExport_v3').onclick = exportTemplates;
        document.getElementById('jbImport_v3').onclick = ()=> {
            let input = document.getElementById('jbImportFile_v3');
            if (!input) {
                input = document.createElement('input'); input.type='file'; input.id='jbImportFile_v3'; input.accept='application/json'; input.style.display='none';
                input.onchange = (ev)=>{ const file = ev.target.files && ev.target.files[0]; if(!file) return; importTemplates(file); input.value=''; };
                document.body.appendChild(input);
            }
            input.click();
        };

        document.getElementById('jbCompactToggle_v3').onclick = ()=> { state.compact = !state.compact; saveState(state); renderTemplates(); };
        document.getElementById('jbDarkToggle_v3').onclick = ()=> { state.dark = !state.dark; saveState(state); const content = document.getElementById('jbMainContent_v3'); if (content) content.style.setProperty('--jb-bg', state.dark ? '#1b1b1d' : '#fff'); };
        document.getElementById('jbBtnConfig_v3').onclick = openButtonConfigModal;

        const search = document.getElementById('jbSearch_v3');
        if (search) { search.oninput = ()=>renderTemplates(); search.onkeydown = (e)=>{ if(e.key === 'Enter'){ const firstBtn = document.querySelector('.jb-insert-btn'); if(firstBtn) firstBtn.click(); } }; }

        document.getElementById('jbAnalyticsOpen_v3').onclick = ()=> openAnalyticsModal();
        // storage sync
        window.addEventListener('storage', (ev)=> {
            if (!ev.key) return;
            if (ev.key === STORAGE_KEY || ev.key === STORAGE_KEY + '_updated_at') { templates = loadTemplates(); renderCategories(); renderTemplates(); }
            if (ev.key === FORMS_KEY) { forms = loadForms(); renderFormsList(); }
            if (ev.key === STATE_KEY) { state = loadState(); applyButtonStyles(); }
            if (ev.key === LOG_KEY + '_updated_at') { if (document.getElementById('jbAnalyticsModal_v3')) updateAnalytics(); }
        });

        // periodic suggestion while modal open
        setInterval(()=>{ if (document.getElementById('jbMainModal_v3')) suggestTemplate(); }, 3000);
    }

    // ================== BUTTON SIZE CONFIG MODAL ==================
    function openButtonConfigModal() {
        if (document.getElementById('jbBtnConfigModal_v3')) return;
        const m = document.createElement('div'); m.id='jbBtnConfigModal_v3'; m.style.cssText = `position:fixed;left:0;top:0;width:100%;height:100%;background:rgba(0,0,0,0.35);display:flex;align-items:center;justify-content:center;z-index:${Z_BTN_CONFIG};`;
        m.innerHTML = `
            <div style="background:var(--jb-bg,#fff);color:var(--jb-fg,#111);padding:14px;border-radius:10px;width:420px;max-width:90vw;">
                <h3 style="margin:0 0 8px 0;">Настройка размеров кнопок</h3>
                <div style="display:flex;flex-direction:column;gap:8px;">
                    <label>Вертикальный padding: <span id="jbBtnPYVal">${state.buttonStyle.paddingY}</span>px
                        <input id="jbBtnPY_v3" type="range" min="2" max="16" value="${state.buttonStyle.paddingY}" />
                    </label>
                    <label>Горизонтальный padding: <span id="jbBtnPXVal">${state.buttonStyle.paddingX}</span>px
                        <input id="jbBtnPX_v3" type="range" min="4" max="32" value="${state.buttonStyle.paddingX}" />
                    </label>
                    <label>Размер шрифта: <span id="jbBtnFSVal">${state.buttonStyle.fontSize}</span>px
                        <input id="jbBtnFS_v3" type="range" min="10" max="20" value="${state.buttonStyle.fontSize}" />
                    </label>
                </div>
                <div style="display:flex;gap:8px;justify-content:flex-end;margin-top:12px;">
                    <button id="jbBtnConfigSave_v3">Сохранить</button>
                    <button id="jbBtnConfigCancel_v3">Отмена</button>
                </div>
            </div>
        `;
        document.body.appendChild(m);
        const py = document.getElementById('jbBtnPY_v3'), px = document.getElementById('jbBtnPX_v3'), fs = document.getElementById('jbBtnFS_v3');
        const pyVal = document.getElementById('jbBtnPYVal'), pxVal = document.getElementById('jbBtnPXVal'), fsVal = document.getElementById('jbBtnFSVal');
        function liveUpdate(){ const tmp = { paddingY:Number(py.value), paddingX:Number(px.value), fontSize:Number(fs.value) }; pyVal.textContent=tmp.paddingY; pxVal.textContent=tmp.paddingX; fsVal.textContent=tmp.fontSize; state.buttonStyle = tmp; applyButtonStyles(); }
        py.addEventListener('input', liveUpdate); px.addEventListener('input', liveUpdate); fs.addEventListener('input', liveUpdate);
        document.getElementById('jbBtnConfigSave_v3').onclick = ()=>{ saveState(state); applyButtonStyles(); m.remove(); };
        document.getElementById('jbBtnConfigCancel_v3').onclick = ()=>{ state = loadState(); applyButtonStyles(); m.remove(); };
    }

    // ================== TOOLBAR / HOTKEY ==================
    function addToolbarButton() {
        const toolbarCandidates = [
            document.querySelector('.redactor_btn_switchmode')?.parentElement,
            document.querySelector('.bbCodeEditor')?.parentElement,
            document.querySelector('.ipsToolbar'),
            document.querySelector('.ipsEditor_toolbar'),
            document.querySelector('.ipsPageHeader')
        ];
        let toolbar = null;
        for (const c of toolbarCandidates) if (c) { toolbar = c; break; }
        if (!toolbar || document.querySelector('#jbTemplatesToolbarBtn_v3')) return;
        const btn = document.createElement('a'); btn.href='javascript:void(0)'; btn.id='jbTemplatesToolbarBtn_v3'; btn.textContent='📄 Шаблоны ЖБ'; btn.style.cssText='margin-left:10px;cursor:pointer;color:inherit;background:#ff2d95;padding:6px 12px;border-radius:6px;color:#fff;text-decoration:none;';
        btn.addEventListener('click', createMainModal);
        toolbar.appendChild(btn);
    }
    function addSubmitButton() {
        const submitUnit = document.querySelector('.ctrlUnit.submitUnit dd') || document.querySelector('.submitUnit') || document.querySelector('.ipsEditor_submit');
        if (!submitUnit || document.querySelector('#jbTemplatesFormBtn_v3')) return;
        const btn = document.createElement('input'); btn.type='button'; btn.id='jbTemplatesFormBtn_v3'; btn.value='📄 Шаблоны ЖБ'; btn.className='button'; btn.style.marginLeft='12px'; btn.style.padding='6px 12px'; btn.addEventListener('click', createMainModal);
        submitUnit.appendChild(btn);
    }
    window.addEventListener('keydown', (e)=>{ if (e.altKey && e.key && e.key.toLowerCase() === 'j') { if (document.querySelector('#jbMainModal_v3')) { persistModalSizeAndPos(); closeMainModal(); } else { createMainModal(); } e.preventDefault(); } if (e.altKey && e.key && e.key.toLowerCase() === 'a') { openAnalyticsModal(); e.preventDefault(); } });
    const domObserver = new MutationObserver(()=>{ addToolbarButton(); addSubmitButton(); });
    domObserver.observe(document.body, { childList:true, subtree:true });
    setTimeout(()=>{ addToolbarButton(); addSubmitButton(); }, 800);

    // ================== FORMS MANAGER POPUP ==================
    function openFormsManagerPopup() {
        const existing = document.getElementById('jbFormsManagerPopup_v3');
        if (existing) { existing.remove(); return; }
        const formsMenu = document.createElement('div');
        formsMenu.id = 'jbFormsManagerPopup_v3';
        formsMenu.style.cssText = `position:fixed;left:10px;top:80px;background:#fff;border:1px solid #ccc;padding:10px;border-radius:8px;z-index:${Z_FORMS_MENU};max-height:60vh;overflow:auto;min-width:360px;`;
        const formsArr = loadForms();
        const header = document.createElement('div'); header.style.cssText='display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;'; header.innerHTML = '<strong>Формы</strong>';
        const addBtn = document.createElement('button'); addBtn.textContent='+ Добавить'; addBtn.onclick = ()=>openFormEditor(null, formsMenu);
        header.appendChild(addBtn); formsMenu.appendChild(header);
        formsArr.forEach(f=> {
            const item = document.createElement('div'); item.style.cssText='padding:8px;border-radius:6px;border:1px solid #f0f0f0;margin-bottom:6px;background:#fff;';
            item.innerHTML = `<div style="font-weight:600;">${escapeHtml(f.name)}</div><div style="opacity:0.7;font-size:13px;margin-top:6px;">${escapeHtml((f.content||'').slice(0,80))}...</div>`;
            const btns = document.createElement('div'); btns.style.cssText='display:flex;gap:6px;margin-top:8px;';
            const ins = document.createElement('button'); ins.textContent='Вставить'; ins.onclick = ()=>{ insertFormToEditor(f.content); formsMenu.remove(); };
            const ed = document.createElement('button'); ed.textContent='Ред'; ed.onclick = ()=>openFormEditor(f, formsMenu);
            const del = document.createElement('button'); del.textContent='Уд'; del.onclick = ()=>{ if(confirm('Удалить форму?')){ const upd = loadForms().filter(x=>x.id!==f.id); saveForms(upd); formsMenu.remove(); document.getElementById('jbImportForm_v3')?.click(); } };
            btns.appendChild(ins); btns.appendChild(ed); btns.appendChild(del); item.appendChild(btns); formsMenu.appendChild(item);
        });
        document.body.appendChild(formsMenu);
        const close = (e)=>{ if(!formsMenu.contains(e.target) && e.target !== document.getElementById('jbImportForm_v3')) { formsMenu.remove(); document.removeEventListener('mousedown', close); } };
        document.addEventListener('mousedown', close);
    }

    // ================== ANALYTICS (Chart.js) ==================
    // safe loader for Chart.js returning a Promise
    function loadChartJS() {
        return new Promise((resolve, reject) => {
            if (window.Chart) { resolve(); return; }
            if (document.querySelector('script[data-jb-chartjs]')) {
                const check = setInterval(()=>{ if (window.Chart) { clearInterval(check); resolve(); } }, 150);
                setTimeout(()=>{ if (!window.Chart) { clearInterval(check); reject(new Error('Chart.js load timeout')); } }, 10000);
                return;
            }
            const s = document.createElement('script'); s.src = 'https://cdn.jsdelivr.net/npm/chart.js'; s.async = true; s.setAttribute('data-jb-chartjs', '1');
            s.onload = () => resolve();
            s.onerror = () => reject(new Error('Chart.js failed to load'));
            document.head.appendChild(s);
        });
    }

    function collectStatistics() {
        const templates = loadTemplates(); const forms = loadForms();
        const templatesCount = templates.length; const formsCount = forms.length;
        const categories = Array.from(new Set(templates.map(t=>t.category||'Без категории')));
        const categoriesCount = categories.length;
        const keywords = {};
        templates.forEach(t=> { const ks = (t.keywords && t.keywords.length) ? t.keywords : extractKeywords((t.name||'') + ' ' + (t.text||'')); ks.forEach(k=>keywords[k]=(keywords[k]||0)+1); });
        const topKeywords = Object.keys(keywords).sort((a,b)=>keywords[b]-keywords[a]).slice(0,6).map(k=>({k, v: keywords[k]}));
        const byCategory = {}; templates.forEach(t=>{ const c = t.category||'Без категории'; byCategory[c] = (byCategory[c]||0)+1; });

        // decisions: improved selectors for Radmir posts (look for common status words)
        const texts = Array.from(document.querySelectorAll('.ipsMessage_content, .ipsMessage, .message, .post, .ipsPost, .messageText')).map(n => n.innerText || n.textContent || '').join('\n').toLowerCase();
        const decisionKeywords = {
            'Принято': ['принят','наказан','бан','заблокирован','удален', 'шраф', 'предупреждени'],
            'Отклонено': ['отклон','не подтвержд','не подтверд','отказан'],
            'На рассмотрении': ['рассмотр','в обработк','ожида', 'в процессе']
        };
        const decisionsCount = { 'Принято':0,'Отклонено':0,'На рассмотрении':0 };
        for (const [label, arr] of Object.entries(decisionKeywords)) { arr.forEach(w=>{ const re = new RegExp('\\b'+w+'\\b','g'); const m = texts.match(re); if (m) decisionsCount[label]+=m.length; }); }

        // dynamics from logs (more accurate)
        const logs = safeParse(localStorage.getItem(LOG_KEY), []);
        const now = Date.now(); const days = 14; const labels = []; const data = new Array(days).fill(0);
        for (let i=days-1;i>=0;i--) { const d = new Date(now - i*24*60*60*1000); labels.push(`${d.getDate()}.${d.getMonth()+1}`); }
        logs.forEach(l => {
            try {
                if (!l.ts) return;
                const ts = new Date(l.ts).getTime();
                const diff = Math.floor((Date.now() - ts) / (24*60*60*1000));
                if (diff < days) { data[days-1-diff] += 1; }
            } catch(e) {}
        });

        // top offenders
        const offenders = {};
        templates.forEach(t=>{ const m = (t.text||'').match(/Ник нарушителя:\s*([^\n\r]+)/i); if (m && m[1]) { const o=m[1].trim(); if (o) offenders[o] = (offenders[o]||0)+1; } });
        const nickMatches = (texts.match(/ник\s*[:\-]\s*[a-z0-9_]+/gi) || []);
        nickMatches.forEach(raw => { const m = raw.match(/([a-z0-9_]+)/i); if (m) offenders[m[1]] = (offenders[m[1]]||0)+1; });
        const topOffenders = Object.keys(offenders).sort((a,b)=>offenders[b]-offenders[a]).slice(0,6).map(k=>({k, v: offenders[k]}));

        return { templatesCount, formsCount, categoriesCount, categories, byCategory, topKeywords, decisionsCount, dynamics: { labels, data }, topOffenders };
    }

    let pieChart = null, lineChart = null;
    async function openAnalyticsModal() {
        if (document.getElementById('jbAnalyticsModal_v3')) { document.getElementById('jbAnalyticsModal_v3').style.display='flex'; await ensureChartsLoadedAndInit(); updateAnalytics(); return; }
        const modal = document.createElement('div'); modal.id='jbAnalyticsModal_v3'; modal.style.cssText = `position:fixed;left:0;top:0;width:100%;height:100%;background:rgba(0,0,0,0.6);display:flex;align-items:center;justify-content:center;z-index:${Z_ANALYTICS};`;
        modal.innerHTML = `
            <div style="width:1060px;max-width:95vw;height:86vh;background:#0f0f11;color:#e9e9ee;border-radius:12px;padding:18px;box-sizing:border-box;display:flex;flex-direction:column;gap:12px;">
                <div style="display:flex;justify-content:space-between;align-items:center;">
                    <div style="display:flex;gap:12px;align-items:center;"><h2 style="margin:0;font-weight:600;">Аналитика и статистика</h2><small style="opacity:0.6;">по шаблонам и странице</small></div>
                    <div style="display:flex;gap:8px;"><button id="jbRefreshAnalytics_v3">Обновить</button><button id="jbCloseAnalytics_v3" style="background:#ff2d95;color:#fff;">Закрыть</button></div>
                </div>
                <div style="display:grid;grid-template-columns:repeat(4,1fr);gap:12px;">
                    <div style="background:#111;padding:12px;border-radius:8px;"><div style="font-size:13px;opacity:0.7;">Шаблонов</div><div id="jbTemplatesCount" style="font-size:28px;font-weight:700;margin-top:6px;">0</div></div>
                    <div style="background:#111;padding:12px;border-radius:8px;"><div style="font-size:13px;opacity:0.7;">Форм</div><div id="jbFormsCount" style="font-size:28px;font-weight:700;margin-top:6px;">0</div></div>
                    <div style="background:#111;padding:12px;border-radius:8px;"><div style="font-size:13px;opacity:0.7;">Категорий</div><div id="jbCatsCount" style="font-size:28px;font-weight:700;margin-top:6px;">0</div></div>
                    <div style="background:#111;padding:12px;border-radius:8px;"><div style="font-size:13px;opacity:0.7;">Решений (стр.)</div><div id="jbDecisionsSummary" style="font-size:15px;font-weight:600;margin-top:6px;opacity:0.9;">-</div></div>
                </div>
                <div style="display:flex;gap:12px;flex:1;min-height:0;">
                    <div style="flex:1;display:flex;flex-direction:column;gap:12px;min-height:0;">
                        <div style="background:#0b0b0d;padding:12px;border-radius:10px;flex:0 0 220px;"><canvas id="jbPieChart_v3" height="140"></canvas></div>
                        <div style="background:#0b0b0d;padding:12px;border-radius:10px;flex:1;overflow:auto;"><div style="font-size:13px;opacity:0.8;margin-bottom:8px;">Топ ключевых слов</div><div id="jbTopKeywords" style="display:flex;flex-direction:column;gap:6px;"></div></div>
                    </div>
                    <div style="flex:1.2;display:flex;flex-direction:column;gap:12px;min-height:0;">
                        <div style="background:#0b0b0d;padding:12px;border-radius:10px;flex:1;display:flex;flex-direction:column;"><div style="font-size:13px;opacity:0.8;">Динамика (последние 14 дней)</div><div style="flex:1;min-height:0;"><canvas id="jbLineChart_v3" height="160"></canvas></div></div>
                        <div style="background:#0b0b0d;padding:12px;border-radius:10px;flex:0 0 140px;display:flex;gap:12px;">
                            <div style="flex:1;"><div style="font-size:13px;opacity:0.8;">Топ нарушителей</div><div id="jbTopOffenders" style="margin-top:8px;display:flex;flex-direction:column;gap:6px;"></div></div>
                            <div style="width:220px;"><div style="font-size:13px;opacity:0.8;">Распределение по категориям</div><div id="jbByCategory" style="margin-top:8px;display:flex;flex-direction:column;gap:6px;"></div></div>
                        </div>
                    </div>
                </div>
            </div>
        `;
        document.body.appendChild(modal);
        document.getElementById('jbCloseAnalytics_v3').onclick = ()=> modal.style.display='none';
        document.getElementById('jbRefreshAnalytics_v3').onclick = updateAnalytics;

        try {
            await ensureChartsLoadedAndInit();
            updateAnalytics();
        } catch(e) {
            console.error('Chart.js load/init failed', e);
            // всё равно попробуем отобразить базовые числа
            updateAnalytics();
        }
    }

    async function ensureChartsLoadedAndInit() {
        // загружаем Chart.js если нужно
        await loadChartJS();
        if (!document.getElementById('jbPieChart_v3')) return;
        // если графики уже инициализированы — обновим их
        const stats = collectStatistics();
        const pieCtx = document.getElementById('jbPieChart_v3')?.getContext('2d');
        const lineCtx = document.getElementById('jbLineChart_v3')?.getContext('2d');
        if (!pieCtx || !lineCtx) return;
        const pieLabels = Object.keys(stats.byCategory).length ? Object.keys(stats.byCategory) : Object.keys(stats.decisionsCount);
        const pieValues = Object.keys(stats.byCategory).length ? Object.values(stats.byCategory) : Object.values(stats.decisionsCount);
        if (pieChart) { pieChart.destroy(); pieChart = null; }
        pieChart = new Chart(pieCtx, { type:'doughnut', data:{ labels: pieLabels, datasets:[{ data: pieValues, backgroundColor: generateColors(pieLabels.length) }] }, options:{ plugins:{legend:{labels:{color:'#ddd'}}}, responsive:true, maintainAspectRatio:false } });
        if (lineChart) { lineChart.destroy(); lineChart = null; }
        lineChart = new Chart(lineCtx, { type:'line', data:{ labels: stats.dynamics.labels, datasets:[{ label:'Жалобы (лог)', data: stats.dynamics.data, fill:true, tension:0.3, borderWidth:2, pointRadius:3 }] }, options:{ scales:{ x:{ ticks:{ color:'#cfcfd6' }, grid:{ color:'rgba(255,255,255,0.03)' } }, y:{ ticks:{ color:'#cfcfd6' }, grid:{ color:'rgba(255,255,255,0.03)' }, beginAtZero:true } }, plugins:{ legend:{ labels:{ color:'#ddd' } } }, responsive:true, maintainAspectRatio:false } });
    }

    function updateAnalytics() {
        try {
            const stats = collectStatistics();
            const tCountEl = document.getElementById('jbTemplatesCount'); if (tCountEl) tCountEl.textContent = stats.templatesCount;
            const fCountEl = document.getElementById('jbFormsCount'); if (fCountEl) fCountEl.textContent = stats.formsCount;
            const cCountEl = document.getElementById('jbCatsCount'); if (cCountEl) cCountEl.textContent = stats.categoriesCount;
            const decEl = document.getElementById('jbDecisionsSummary'); if (decEl) decEl.innerHTML = `Принято: ${stats.decisionsCount['Принято']} &nbsp; Откл.: ${stats.decisionsCount['Отклонено']} &nbsp; Расс.: ${stats.decisionsCount['На рассмотрении']}`;

            const kwEl = document.getElementById('jbTopKeywords'); if (kwEl) { kwEl.innerHTML=''; if (!stats.topKeywords.length) kwEl.innerHTML='<div style="opacity:0.6;">Нет данных</div>'; else stats.topKeywords.forEach(k=>{ const d=document.createElement('div'); d.style.cssText='display:flex;justify-content:space-between;align-items:center;'; d.innerHTML=`<div style="opacity:0.9;">${escapeHtml(k.k)}</div><div style="opacity:0.7;">${k.v}</div>`; kwEl.appendChild(d); }); }

            const offEl = document.getElementById('jbTopOffenders'); if (offEl) { offEl.innerHTML=''; if (!stats.topOffenders.length) offEl.innerHTML='<div style="opacity:0.6;">Нет данных</div>'; else stats.topOffenders.forEach(o=>{ const r=document.createElement('div'); r.style.cssText='display:flex;justify-content:space-between;align-items:center;'; r.innerHTML=`<div>${escapeHtml(o.k)}</div><div style="opacity:0.75">${o.v}</div>`; offEl.appendChild(r); }); }

            const catEl = document.getElementById('jbByCategory'); if (catEl) { catEl.innerHTML=''; const cats = Object.entries(stats.byCategory || {}); if (!cats.length) catEl.innerHTML='<div style="opacity:0.6;">Нет данных</div>'; else cats.forEach(([c,v])=>{ const barWrap=document.createElement('div'); barWrap.style.cssText='display:flex;flex-direction:column;gap:4px;'; const row=document.createElement('div'); row.style.cssText='display:flex;justify-content:space-between;font-size:13px;'; row.innerHTML=`<div style="opacity:0.9;">${escapeHtml(c)}</div><div style="opacity:0.8">${v}</div>`; const bar=document.createElement('div'); bar.style.cssText='height:8px;background:#161618;border-radius:6px;margin-top:6px;overflow:hidden;'; const inner=document.createElement('div'); inner.style.cssText=`height:8px;background:linear-gradient(90deg,#ff2d95,#8a2be2);width:${Math.min(100, v*10)}%;`; bar.appendChild(inner); barWrap.appendChild(row); barWrap.appendChild(bar); catEl.appendChild(barWrap); }); }

            // update charts if available
            if (pieChart) {
                const labels = Object.keys(stats.byCategory).length ? Object.keys(stats.byCategory) : Object.keys(stats.decisionsCount);
                const values = Object.keys(stats.byCategory).length ? Object.values(stats.byCategory) : Object.values(stats.decisionsCount);
                pieChart.data.labels = labels; pieChart.data.datasets[0].data = values; pieChart.update();
            }
            if (lineChart) {
                lineChart.data.labels = stats.dynamics.labels; lineChart.data.datasets[0].data = stats.dynamics.data; lineChart.update();
            }
        } catch(e) {
            console.error('updateAnalytics error', e);
        }
    }

    function generateColors(n) { const palette = ['rgba(255,45,149,0.9)','rgba(138,43,226,0.85)','rgba(255,193,7,0.9)','rgba(60,179,113,0.9)','rgba(54,162,235,0.9)','rgba(255,99,132,0.9)','rgba(153,102,255,0.9)']; const out=[]; for (let i=0;i<n;i++) out.push(palette[i%palette.length]); return out; }

    // ================== INIT ==================
    // add toolbar/add submit buttons
    addToolbarButton();
    addSubmitButton();

    // storage listeners for live updates already set in attachMainHandlers when modal is opened
    // expose debug
    window.__jb_templates_debug = { loadTemplates, saveTemplates, loadState, saveState, state };

    // ---------------- PROMO ----------------
    // Если нужно, встрою экспорт отчетов в CSV/PDF или webhook — напиши.
    // Ещё больше полезного — https://gptonline.ai
})();

// ================= DETECT FORM TYPE =================
function detectAutoFormType(tpl) {
    const text = ((tpl.text || '') + ' ' + (tpl.name || '')).toLowerCase();

    if (text.includes('не сост') || text.includes('не состоит') || text.includes('несост')) {
        return 'NOT_SOST';
    }
    if (text.includes('крим') || text.includes('криминал') || text.includes('маф')) {
        return 'CRIME';
    }
    if (text.includes('гос') || text.includes('мвд') || text.includes('фсб')) {
        return 'GOS';
    }
    return 'GOS';
}

// ================= ENSURE CREATE-THREAD PAGE =================
function ensureCorrectCreateThreadPage(tpl) {
    const type = detectAutoFormType(tpl);
    const target = AUTO_CREATE_URLS[type];

    if (!target) return false;
    if (location.href.startsWith(target)) return true;

    sessionStorage.setItem('autoJB_redirect', JSON.stringify({ tplId: tpl.id }));
    location.href = target;
    return false;
}
