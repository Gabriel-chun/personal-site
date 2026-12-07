// 共用：頁首、頁尾、深淺色、讀取 /content 內容、案例卡與札記列。
export const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));

const cache = new Map();
export function load(name){
  if(!cache.has(name)) cache.set(name, fetch('/content/' + name, {cache:'no-cache'}).then(r => {
    if(!r.ok) throw new Error(name + ' ' + r.status);
    return r.headers.get('content-type')?.includes('json') || name.endsWith('.json') ? r.json() : r.text();
  }));
  return cache.get(name);
}

const NAV = [['work','研究','Research','/work/'],['writing','札記','Notes','/writing/'],['tools','工具','Tools','/#tools'],['services','找我','Contact','/services/']];
const bi = (zh, en) => `<span data-l="zh">${zh}</span><span data-l="en">${en}</span>`;
const root = document.documentElement;

// 讀者設定：跟首頁共用 trace-prefs（語言、深淺色、動效、大字）
const prefs = () => { try{ return JSON.parse(localStorage.getItem('trace-prefs')||'{}'); }catch(e){ return {}; } };
const savePref = (k, v) => { const s = prefs(); s[k] = v; try{ localStorage.setItem('trace-prefs', JSON.stringify(s)); }catch(e){} };
const motionOn = () => { const s = prefs(); return s.motion ? s.motion === 'on' : !matchMedia('(prefers-reduced-motion: reduce)').matches; };
function syncButtons(){
  document.querySelectorAll('[data-pref]').forEach(b => {
    const k = b.dataset.pref;
    b.setAttribute('aria-pressed', String(k === 'lang' ? root.lang === 'en' : k === 'theme' ? root.dataset.theme === 'dark' : k === 'motion' ? !motionOn() : root.dataset.size === 'l'));
  });
}
function shell(){
  const page = document.body.dataset.page;
  const hd = document.createElement('header');
  hd.className = 'top';
  hd.innerHTML = `<div class="grid">
    <a class="brand" href="/" aria-label="Trace 首頁">Trace<b>.</b></a>
    <nav class="nav" aria-label="主要導覽">${NAV.map(([id, zh, en, href]) => `<a class="lnk" href="${href}"${id === page ? ' aria-current="page"' : ''}>${bi(zh, en)}</a>`).join('')}</nav>
    <div class="prefs" role="group" aria-label="閱讀設定">
      <button class="pbtn" type="button" data-pref="lang" aria-pressed="false">${bi('EN', '中文')}</button>
      <button class="pbtn" type="button" data-pref="theme" aria-pressed="false" aria-label="切換深淺色">${bi('深色', 'Dark')}</button>
      <button class="pbtn" type="button" data-pref="motion" aria-pressed="false">${bi('動效關', 'Motion off')}</button>
    </div></div>`;
  document.body.prepend(hd);
  const ft = document.createElement('footer');
  ft.className = 'foot';
  ft.innerHTML = `<div class="grid">
    <span class="l">© 2026 Trace · Gabriel Chung · <a class="lnk" href="/about/"${page === 'about' ? ' aria-current="page"' : ''}>${bi('關於', 'About')}</a> · ${bi('本站不使用追蹤', 'No tracking')}</span>
    <span class="r"><button class="pbtn" type="button" data-pref="lang" aria-pressed="false">${bi('English', '中文')}</button><button class="pbtn" type="button" data-pref="size" aria-pressed="false">${bi('大字', 'Larger text')}</button></span></div>`;
  document.body.append(ft);
  const main = document.querySelector('main.sub .grid');
  if (main) main.insertAdjacentHTML('afterbegin', '<p class="tag note-en wide">This page is in Chinese for now. The English version is not written yet.</p>');
  document.addEventListener('click', e => {
    const b = e.target.closest('[data-pref]'); if (!b) return;
    const k = b.dataset.pref;
    if (k === 'lang'){ root.lang = root.lang === 'en' ? 'zh-Hant' : 'en'; savePref('lang', root.lang === 'en' ? 'en' : 'zh'); }
    if (k === 'size'){ if (root.dataset.size === 'l') delete root.dataset.size; else root.dataset.size = 'l'; savePref('size', root.dataset.size || ''); }
    if (k === 'theme'){ root.dataset.theme = root.dataset.theme === 'dark' ? 'light' : 'dark'; savePref('theme', root.dataset.theme); }
    if (k === 'motion'){ savePref('motion', motionOn() ? 'off' : 'on'); root.classList.toggle('motion', motionOn()); }
    syncButtons();
  });
  syncButtons();
}
shell();

// 頁面內容改好後呼叫：跟著語言設定更新按鈕狀態（內容是動態寫入的）
export const ready = () => syncButtons();

export const STATUS = {observe:'觀察', research:'研究中', prototype:'原型', published:'已發表'};

export function caseCard(c){
  const flow = (c.flow||[]).map(esc).map(x => `<span>${x}</span>`).join('<i></i>');
  return `<a class="case" href="/work/view/?id=${encodeURIComponent(c.id)}">
    <span class="code">${esc(c.code)}</span>
    <div><h3 class="serif">${esc(c.title)}</h3><div class="domain">${esc(c.domain)}</div><p class="q">${esc(c.question)}</p>
    <div class="flow" aria-label="流程">${flow}</div><div class="ev">${(c.evidence||[]).length} 項可查證紀錄</div></div>
    <span class="chip"><span class="dot ${esc(c.status)}"></span>${esc(c.statusLabel)}</span></a>`;
}

export function logItem(w, ideas){
  const idea = ideas?.find(i => i.id === w.idea);
  const inner = `<span class="date">${esc(w.date)}</span>
    <div><h3 class="serif">${esc(w.title)}</h3><div class="from">${esc(w.category)}${idea?` · 源自想法 <em>${esc(idea.label)}</em>`:''}</div></div>
    <span class="chip"><span class="dot s-${esc(w.status)}"></span>${w.file?STATUS[w.status]:'撰寫中'}</span>`;
  return `<li>${w.file ? `<a href="/writing/view/?id=${encodeURIComponent(w.id)}">${inner}</a>` : `<div class="row">${inner}</div>`}</li>`;
}

export function fail(el, err){
  el.innerHTML = `<p class="loading">內容暫時讀不到（${esc(err.message)}）。</p>`;
}
