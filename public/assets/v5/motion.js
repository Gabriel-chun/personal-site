/* Trace v5 · motion.js
   動效層級：一級＝紅線（跟著真實捲動），二級＝首屏與 FIG.01 進場（各一次），三級＝hover/focus（CSS）。
   關閉動效或系統 reduced motion：所有內容立即可見、紅線完整。 */
(function () {
  var d = document.documentElement;
  var story = document.getElementById('story');
  var svg = document.getElementById('trace-svg');
  var path = document.getElementById('trace-path');
  var nodeG = document.getElementById('trace-nodes');
  var nodes = []; // {el, at}
  var lookup = [], storyH = 1, figKeys = null, keys = [];
  /* 線頭固定在畫面約 70% 高度：捲到哪，線就畫到哪 */
  function fracAtY(yy) {
    if (!keys.length) return 1;
    for (var i = 1; i < keys.length; i++) if (keys[i][0] >= yy) {
      var a = keys[i - 1], b = keys[i], t = b[0] === a[0] ? 1 : (yy - a[0]) / (b[0] - a[0]);
      return a[1] + (b[1] - a[1]) * Math.max(0, Math.min(1, t));
    }
    return 1;
  }
  var mm = null, proxy = { p: 0, base: 0 };
  var NS = 'http://www.w3.org/2000/svg';

  /* ---------- 讀者設定 ---------- */
  function prefs() { try { return JSON.parse(localStorage.getItem('trace-prefs') || '{}'); } catch (e) { return {}; } }
  function save(k, v) { var s = prefs(); s[k] = v; try { localStorage.setItem('trace-prefs', JSON.stringify(s)); } catch (e) {} }
  function motionOn() { var s = prefs(); return s.motion ? s.motion === 'on' : !matchMedia('(prefers-reduced-motion: reduce)').matches; }
  function syncButtons() {
    document.querySelectorAll('[data-pref]').forEach(function (b) {
      var k = b.dataset.pref, on =
        k === 'lang' ? d.lang === 'en' : k === 'theme' ? d.dataset.theme === 'dark' :
        k === 'motion' ? !motionOn() : d.dataset.size === 'l';
      b.setAttribute('aria-pressed', on ? 'true' : 'false');
    });
  }
  /* 切換時保持閱讀位置：記住畫面中第一個錨點的位置，切換後捲回去 */
  function keepPlace(fn) {
    var els = Array.prototype.slice.call(document.querySelectorAll('[data-anchor], section'));
    var ref = els.find(function (e) { return e.getBoundingClientRect().bottom > 80; }) || els[0];
    var before = ref.getBoundingClientRect().top;
    fn();
    requestAnimationFrame(function () {
      window.scrollBy(0, ref.getBoundingClientRect().top - before);
      if (window.ScrollTrigger) ScrollTrigger.refresh(); else buildTrace();
    });
  }
  document.addEventListener('click', function (e) {
    var b = e.target.closest('[data-pref]'); if (!b) return;
    var k = b.dataset.pref;
    if (k === 'lang') keepPlace(function () { d.lang = d.lang === 'en' ? 'zh-Hant' : 'en'; save('lang', d.lang === 'en' ? 'en' : 'zh'); });
    if (k === 'size') keepPlace(function () { if (d.dataset.size === 'l') delete d.dataset.size; else d.dataset.size = 'l'; save('size', d.dataset.size || ''); });
    if (k === 'theme') { d.dataset.theme = d.dataset.theme === 'dark' ? 'light' : 'dark'; save('theme', d.dataset.theme); }
    if (k === 'motion') { save('motion', motionOn() ? 'off' : 'on'); d.classList.toggle('motion', motionOn()); setupMotion(); }
    syncButtons();
  });

  /* ---------- 紅線：依實際版面量出路徑 ---------- */
  function buildTrace() {
    var sr = story.getBoundingClientRect();
    var W = sr.width, H = story.offsetHeight;
    svg.setAttribute('viewBox', '0 0 ' + W + ' ' + H);
    var grid = story.querySelector('.grid');
    var pad = parseFloat(getComputedStyle(grid).paddingLeft);
    var x = grid.getBoundingClientRect().left - sr.left + pad / 2; // 左側 gutter 中線
    function y(el) { var r = el.getBoundingClientRect(); return r.top - sr.top + Math.min(r.height / 2, 28); }
    // 起點：字標的句點。紅線從 Trace 的「.」出發
    var o = document.getElementById('origin').getBoundingClientRect();
    var ox = o.left - sr.left + o.width * .5, oy = o.bottom - sr.top - o.height * .2;
    var meta = story.querySelector('.hero .meta').getBoundingClientRect();
    var my = meta.bottom - sr.top + 44; // 在說明文字下方橫越，不壓到字
    var anchors = Array.prototype.slice.call(story.querySelectorAll('[data-anchor]')).filter(function (a) { return a.dataset.anchor !== 'start' && a.dataset.anchor !== 'hero'; });
    var man = story.querySelector('.manifesto').getBoundingClientRect();
    var rx = Math.min(Math.max(ox, man.right - sr.left) + 56, W - x); // 從宣言右側繞過去
    var dd = 'M' + ox + ' ' + oy +
      ' C' + rx + ' ' + oy + ' ' + rx + ' ' + (oy + (my - oy) * .4) + ' ' + rx + ' ' + (oy + (my - oy) * .7) +
      ' Q' + rx + ' ' + my + ' ' + (rx - 60) + ' ' + my +
      ' L' + (x + 60) + ' ' + my +
      ' Q' + x + ' ' + my + ' ' + x + ' ' + (my + 60);
    var pts = []; figKeys = null; // 起點本身就是字標的句點，不另畫節點 // 要放節點的位置
    var prev = my + 60, i = 0;
    function down(yy) { // 沿 gutter 往下，輕微擺動
      var w = (i++ % 2 ? -1 : 1) * 8, mid = (prev + yy) / 2;
      dd += ' C' + (x + w) + ' ' + (prev + (mid - prev) * .6) + ' ' + (x - w) + ' ' + (yy - (yy - mid) * .6) + ' ' + x + ' ' + yy;
      prev = yy;
    }
    anchors.forEach(function (a) {
      if (a.dataset.anchor !== 'figure') { var yy = y(a); down(yy); pts.push({ x: x, y: yy }); return; }
      // FIG.01：紅線走進圖裡，變成「事件」那條線，再落到「規則」上
      var fr = a.querySelector('svg').getBoundingClientRect();
      var fx = function (v) { return fr.left - sr.left + v * fr.width / 1000; };
      var fy = function (v) { return fr.top - sr.top + v * fr.height / 380; };
      var ev = fy(128), ru = fy(268);
      figKeys = { A: [x + 40, ev], B: [fx(610), ev], C: [fx(640), ru], D: [fx(940), ru], bottom: fr.bottom - sr.top };
      down(ev - 40);
      dd += ' Q' + x + ' ' + ev + ' ' + (x + 40) + ' ' + ev + ' L' + fx(610) + ' ' + ev +
        ' C' + fx(625) + ' ' + fy(190) + ' ' + fx(630) + ' ' + fy(230) + ' ' + fx(640) + ' ' + ru +
        ' L' + fx(940) + ' ' + ru;
      [230, 380, 520, 610].forEach(function (v) { pts.push({ x: fx(v), y: ev }); });
      pts.push({ x: fx(640), y: ru, solid: true });
      // 從圖的右下方出來，在圖說下方橫回左側
      var cap = story.querySelector('.figcap').getBoundingClientRect();
      var gy = cap.bottom - sr.top + 22, ex = fx(975);
      dd += ' Q' + ex + ' ' + ru + ' ' + ex + ' ' + (ru + 30) + ' L' + ex + ' ' + (gy - 30) +
        ' Q' + ex + ' ' + gy + ' ' + (ex - 30) + ' ' + gy + ' L' + (x + 40) + ' ' + gy +
        ' Q' + x + ' ' + gy + ' ' + x + ' ' + (gy + 40);
      figKeys.G = [x + 40, gy];
      prev = gy + 40;
    });
    dd += ' L' + x + ' ' + (prev + 90);
    path.setAttribute('d', dd);
    // 節點：找出每個點在線上的位置（0–1），線畫到那裡才出現
    nodeG.textContent = ''; nodes = [];
    var L = path.getTotalLength(), N = 1200, S = [];
    for (var k = 0; k <= N; k++) S.push(path.getPointAtLength(L * k / N));
    function near(p) { var best = 0, bd = 1e12; S.forEach(function (s, j) { var dx = s.x - p[0], dy = s.y - p[1], q = dx * dx + dy * dy; if (q < bd) { bd = q; best = j; } }); return best; }
    // 線頭位置（畫面高度）→ 線畫到哪：一般段落照高度；圖裡的橫線分配到圖的高度內慢慢畫
    keys = []; var cm = -1e9, shift = 0, iA = -1, iG = N + 1;
    if (figKeys) { iA = near(figKeys.A); iG = near(figKeys.G); }
    S.forEach(function (s, j) {
      if (j > iA && j < iG && figKeys) return;
      if (j >= iG) shift = 120;
      cm = Math.max(cm, s.y + shift); keys.push([cm, j / N]);
      if (j === iA && figKeys) {
        var f = figKeys, top = f.A[1], span = f.bottom - top;
        keys.push([top + span * .55, near(f.B) / N], [top + span * .62, near(f.C) / N], [f.bottom, near(f.D) / N], [f.G[1] + 120, iG / N]);
        cm = f.G[1] + 120;
      }
    });
    storyH = H;
    pts.forEach(function (pt) {
      var best = 0, bd = 1e12;
      S.forEach(function (s, j) { var dx = s.x - pt.x, dy = s.y - pt.y, q = dx * dx + dy * dy; if (q < bd) { bd = q; best = j; } });
      var c = document.createElementNS(NS, 'circle');
      c.setAttribute('cx', pt.x); c.setAttribute('cy', pt.y); c.setAttribute('r', 5.5);
      c.setAttribute('class', 'tnode' + (pt.solid ? ' solid' : ''));
      nodeG.appendChild(c); nodes.push({ el: c, at: best / N });
    });
    paint();
  }
  function paint() {
    var on = d.classList.contains('motion') && window.gsap;
    var p = 1;
    if (on) { var vh = window.innerHeight; var head = proxy.p * (storyH - vh) + vh * (.7 + .3 * proxy.p) + 120 * proxy.p;
      p = Math.max(proxy.base, fracAtY(head) * Math.min(1, proxy.base / .045)); }
    path.style.strokeDasharray = '1';
    path.style.strokeDashoffset = String(1 - p);
    nodes.forEach(function (n) { n.el.classList.toggle('on', p >= n.at - .002); });
  }

  /* ---------- 動效 ---------- */
  function setupMotion() {
    if (mm) { mm.revert(); mm = null; }
    if (!window.gsap || !motionOn()) { // 靜態：全部可見、紅線完整（GSAP 沒載到也一樣）
      d.classList.remove('motion');
      document.querySelectorAll('[data-in]').forEach(function (e) { e.style.opacity = ''; e.style.transform = ''; });
      proxy.p = 1; proxy.base = 1; paint(); return;
    }
    gsap.registerPlugin(ScrollTrigger);
    mm = gsap.matchMedia();
    mm.add({ any: '(min-width: 0px)', desktop: '(min-width: 761px)' }, function (ctx) {
      proxy.p = 0; proxy.base = 0;
      // 二級：首屏進場（只在第一次載入時；之後切換動效開關直接顯示）
      var first = !setupMotion.done; setupMotion.done = true;
      gsap.fromTo('[data-in]', { opacity: first ? 0 : 1, y: first ? 16 : 0 },
        { opacity: 1, y: 0, duration: .8, ease: 'power2.out', stagger: .1, clearProps: 'transform' });
      gsap.to(proxy, { base: .045, duration: .9, delay: first ? .35 : 0, ease: 'power2.out', onUpdate: paint });
      // 一級：紅線跟著真實捲動進度
      gsap.to(proxy, { p: 1, ease: 'none', onUpdate: paint,
        scrollTrigger: { trigger: story, start: 'top top', end: 'bottom bottom', scrub: .5, invalidateOnRefresh: true } });
      // 背景座標輕視差：只在桌機
      if (ctx.conditions.desktop) {
        document.querySelectorAll('[data-depth]').forEach(function (el) {
          gsap.to(el, { y: -parseFloat(el.dataset.depth), ease: 'none',
            scrollTrigger: { trigger: '.hero', start: 'top top', end: 'bottom top', scrub: true } });
        });
      }
      // 二級：FIG.01 外框進場一次（圖裡的紅線由主線畫）
      gsap.from('.feature .figure', { y: 14, opacity: 0, duration: .6, ease: 'power2.out',
        scrollTrigger: { trigger: '.feature .figure', start: 'top 85%', once: true } });
      return function () { paint(); };
    });
  }

  if (window.ScrollTrigger) ScrollTrigger.addEventListener('refreshInit', buildTrace);
  window.addEventListener('resize', function () { if (!window.ScrollTrigger) buildTrace(); });
  buildTrace(); syncButtons(); setupMotion();
  if (document.fonts) document.fonts.ready.then(function () { if (window.ScrollTrigger) ScrollTrigger.refresh(); else buildTrace(); });
})();
