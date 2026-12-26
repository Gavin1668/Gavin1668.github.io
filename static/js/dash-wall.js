/* 个人工作台 · 壁纸库
   分类：图片 / 纯色 / 渐变 / 动态 / 收藏 / 最近使用 + 蒙层浓度
   素材在仓库里：/wallpapers/w01..w20.webp（1920x1080）、/walls/v01..v04.webm（1280x720，8 秒循环）
   状态单独存 localStorage.dashWall，不动 dashPrefs；本机上传的图存 dashWallImg。
   依赖：dash-pro.js（同一个页面里的增强层），但自带渲染，不抢它的 body 背景。 */
(function () {
  'use strict';

  var page = document.querySelector('.dashboard-page');
  if (!page) return;

  var PK = 'dashWall';
  var IK = 'dashWallImg';

  /* ---------- 素材清单 ---------- */
  var IMG = [
    ['w01', '峡湾河流'], ['w02', '夜海风暴'], ['w03', '雪山冰河'], ['w04', '夜桥灯影'],
    ['w05', '瀑布绿林'], ['w06', '深水波纹'], ['w07', '山谷森林'], ['w08', '雪林'],
    ['w09', '海岸绝壁'], ['w10', '夜运河'], ['w11', '绿丘小径'], ['w12', '夜色光斑'],
    ['w13', '雾河'], ['w14', '秋林落叶'], ['w15', '赤岩峡谷'], ['w16', '雾海孤影'],
    ['w17', '沙丘海岸'], ['w18', '夜巷'], ['w19', '绿色海岸'], ['w20', '建筑几何']
  ].map(function (a) { return { kind: 'img', src: '/wallpapers/' + a[0] + '.webp', n: a[1] }; });

  var SOLID = [
    ['#0f172a', '夜蓝'], ['#101014', '墨黑'], ['#1f2937', '岩灰'],
    ['#123f36', '深松'], ['#2b1d3a', '暗紫'], ['#3b1f1a', '褐'],
    ['#f6f6f7', '素白'], ['#eef1f5', '雾灰']
  ].map(function (a) { return { kind: 'solid', src: a[0], n: a[1] }; });

  var GRAD = [
    ['linear-gradient(135deg,#eef4ff 0%,#c9d9f7 100%)', '雾蓝'],
    ['linear-gradient(135deg,#fdf3e6 0%,#f2d3ad 100%)', '暖砂'],
    ['linear-gradient(135deg,#e9f5ec 0%,#b3d6bf 100%)', '青苔'],
    ['linear-gradient(135deg,#fdeef3 0%,#f5c8d6 100%)', '樱粉'],
    ['linear-gradient(135deg,#ffd9a8 0%,#ffe9a8 48%,#c9f5d8 100%)', '霞光'],
    ['linear-gradient(135deg,#0f172a 0%,#243b63 100%)', '深空'],
    ['linear-gradient(135deg,#101014 0%,#2a2a31 100%)', '夜墨'],
    ['linear-gradient(135deg,#1b2733 0%,#3a4a5c 60%,#12161c 100%)', '冷岩']
  ].map(function (a) { return { kind: 'grad', src: a[0], n: a[1] }; });

  var VID = [
    ['v01', '夜空月升'], ['v02', '月面特写'], ['v03', '粒子流'], ['v04', '极光流动']
  ].map(function (a) {
    return { kind: 'video', src: '/walls/' + a[0] + '.webm', p: '/walls/' + a[0] + '-poster.webp', n: a[1] };
  });

  var CATS = [
    { id: 'img', name: '图片壁纸', list: IMG },
    { id: 'video', name: '动态壁纸', list: VID },
    { id: 'solid', name: '纯色壁纸', list: SOLID },
    { id: 'grad', name: '渐变壁纸', list: GRAD }
  ];

  /* ---------- 状态 ---------- */
  var st = load();
  var cat = 'img';
  var wrap = null, veil = null, vid = null, box = null, mask = null;

  function load() {
    var o = { v: 1, on: false, kind: '', src: '', veil: 0.55, fav: [], recent: [], rot: false };
    try {
      var p = JSON.parse(localStorage.getItem(PK) || 'null');
      if (p && typeof p === 'object') {
        o.on = !!p.on;
        o.kind = p.kind || '';
        o.src = p.src || '';
        o.veil = typeof p.veil === 'number' ? p.veil : 0.55;
        o.rot = !!p.rot;
        if (Array.isArray(p.fav)) o.fav = p.fav;
        if (Array.isArray(p.recent)) o.recent = p.recent;
      }
    } catch (e) {}
    return o;
  }

  function save() {
    try { localStorage.setItem(PK, JSON.stringify(st)); } catch (e) {}
  }

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (m) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[m];
    });
  }

  function keyOf(it) { return it.kind + ':' + it.src; }

  function allItems() { return IMG.concat(VID, SOLID, GRAD); }

  function findItem(kind, src) {
    var all = allItems();
    for (var i = 0; i < all.length; i++) if (all[i].kind === kind && all[i].src === src) return all[i];
    return null;
  }

  function todayPick() {
    var d = new Date();
    var idx = (d.getFullYear() * 372 + d.getMonth() * 31 + d.getDate()) % IMG.length;
    return IMG[idx];
  }

  /* ---------- 渲染壁纸 ---------- */
  function ensureLayers() {
    if (wrap) return;
    wrap = document.createElement('div');
    wrap.id = 'dwallLayer';
    veil = document.createElement('div');
    veil.id = 'dwallVeil';
    document.body.appendChild(wrap);
    document.body.appendChild(veil);
  }

  function paint() {
    ensureLayers();
    var it = st.rot ? todayPick() : (st.kind ? { kind: st.kind, src: st.src } : null);
    if (!st.on || !it) {
      document.body.classList.remove('dwall-on');
      wrap.style.backgroundImage = '';
      wrap.style.backgroundColor = '';
      if (vid) { vid.pause(); vid.remove(); vid = null; }
      updateVeil();
      return;
    }
    document.body.classList.add('dwall-on');
    var solid = it.kind === 'solid';
    var grad = it.kind === 'grad';
    var isVid = it.kind === 'video';
    var local = it.kind === 'local';

    if (isVid) {
      wrap.style.backgroundImage = 'none';
      wrap.style.backgroundColor = '#0a0c12';
      if (!vid || vid.getAttribute('data-src') !== it.src) {
        if (vid) { vid.pause(); vid.remove(); }
        vid = document.createElement('video');
        vid.id = 'dwallVideo';
        vid.muted = true;
        vid.loop = true;
        vid.autoplay = true;
        vid.playsInline = true;
        vid.setAttribute('playsinline', '');
        vid.setAttribute('preload', 'auto');
        vid.setAttribute('data-src', it.src);
        vid.src = it.src;
        var meta = findItem('video', it.src);
        if (meta && meta.p) vid.poster = meta.p;
        wrap.appendChild(vid);
        var pr = vid.play();
        if (pr && pr.catch) pr.catch(function () {});
      }
      updateVeil();
      return;
    }
    if (vid) { vid.pause(); vid.remove(); vid = null; }

    if (solid) {
      wrap.style.backgroundImage = 'none';
      wrap.style.backgroundColor = it.src;
    } else if (grad) {
      wrap.style.backgroundColor = 'transparent';
      wrap.style.backgroundImage = it.src;
    } else if (local) {
      var data = '';
      try { data = localStorage.getItem(IK) || ''; } catch (e) {}
      wrap.style.backgroundColor = '#e9ecf2';
      wrap.style.backgroundImage = data ? 'url("' + data + '")' : 'none';
    } else {
      wrap.style.backgroundColor = '#e9ecf2';
      wrap.style.backgroundImage = 'url("' + it.src + '")';
    }
    updateVeil();
  }

  function apply(it, silent) {
    st.on = true;
    st.kind = it.kind;
    st.src = it.src;
    if (it.kind !== 'local') {
      st.recent = st.recent.filter(function (r) { return r.kind + ':' + r.src !== keyOf(it); });
      st.recent.unshift({ kind: it.kind, src: it.src, n: it.n || '' });
      st.recent = st.recent.slice(0, 12);
    }
    save();
    paint();
    clearDashProWp();
    if (!silent) msg('已应用：' + (it.n || '本机图片'));
    renderGrid();
  }

  /* dash-pro 的 body 背景要清掉，否则两层打架 */
  function clearDashProWp() {
    try {
      var p = JSON.parse(localStorage.getItem('dashPrefs') || 'null');
      if (p && p.wp && p.wp.type) {
        p.wp = { type: '', value: '' };
        localStorage.setItem('dashPrefs', JSON.stringify(p));
        document.dispatchEvent(new CustomEvent('dashprefschanged'));
      }
    } catch (e) {}
  }

  function stop() {
    st.on = false;
    save();
    paint();
    renderGrid();
    msg('已恢复默认背景');
  }

  /* ---------- 样式 ---------- */
  function injectCss() {
    if (document.getElementById('dwallStyle')) return;
    var s = document.createElement('style');
    s.id = 'dwallStyle';
    s.textContent = [
      'body.dwall-on{background:transparent !important}',
      'body.dwall-on .dashboard-page{background:transparent !important}',
      '#dwallLayer{position:fixed;inset:0;z-index:-4;background-size:cover;background-position:center;background-repeat:no-repeat;pointer-events:none}',
      '#dwallVideo{position:absolute;inset:0;width:100%;height:100%;object-fit:cover}',
      '#dwallVeil{position:fixed;inset:0;z-index:-3;pointer-events:none;opacity:0;transition:opacity .2s}',
      '.dwall-entry{display:flex;align-items:center;justify-content:space-between;width:100%;margin-top:8px;padding:10px 12px;border:1px dashed var(--line,#ddd);border-radius:12px;background:transparent;color:inherit;font:inherit;cursor:pointer}',
      '.dwall-entry:hover{border-color:var(--accent,#3b82f6)}',
      '.dwall-entry i{font-style:normal;opacity:.6}',
      '.dwall-mask{position:fixed;inset:0;z-index:400;background:rgba(8,10,18,.5);display:flex;align-items:center;justify-content:center;padding:16px}',
      '.dwall-box{width:100%;max-width:960px;max-height:86vh;display:flex;flex-direction:column;border-radius:18px;background:#fff;color:#1a1a2e;box-shadow:0 30px 80px rgba(0,0,0,.35);overflow:hidden}',
      'body.dark .dwall-box{background:#171a21;color:#e6e8ee}',
      '.dwall-head{display:flex;align-items:center;justify-content:space-between;padding:14px 18px;border-bottom:1px solid rgba(0,0,0,.06)}',
      'body.dark .dwall-head{border-color:rgba(255,255,255,.08)}',
      '.dwall-head b{font-size:15px}',
      '.dwall-x{border:0;background:transparent;color:inherit;font-size:20px;line-height:1;cursor:pointer;opacity:.55;padding:4px 6px}',
      '.dwall-main{display:flex;min-height:0;flex:1}',
      '.dwall-nav{width:132px;flex:none;padding:10px 8px;border-right:1px solid rgba(0,0,0,.06)}',
      'body.dark .dwall-nav{border-color:rgba(255,255,255,.08)}',
      '.dwall-nav button{display:block;width:100%;text-align:left;padding:9px 10px;margin-bottom:2px;border:0;border-radius:9px;background:transparent;color:inherit;font:inherit;font-size:13px;cursor:pointer;opacity:.72}',
      '.dwall-nav button.on,.dwall-nav button:hover{background:rgba(59,130,246,.12);opacity:1;color:#2b6cb0}',
      'body.dark .dwall-nav button.on,body.dark .dwall-nav button:hover{color:#8ab4f8}',
      '.dwall-body{flex:1;min-width:0;overflow:auto;padding:12px 16px 16px}',
      '.dwall-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:10px}',
      '.dwall-card{position:relative;aspect-ratio:16/9;border-radius:10px;overflow:hidden;border:1px solid rgba(0,0,0,.08);background:#e9ecf2 center/cover no-repeat;cursor:pointer;padding:0}',
      'body.dark .dwall-card{border-color:rgba(255,255,255,.12)}',
      '.dwall-card.sel{outline:2px solid #3b82f6;outline-offset:1px}',
      '.dwall-card span{position:absolute;left:0;right:0;bottom:0;padding:14px 8px 6px;font-size:11px;color:#fff;text-align:left;background:linear-gradient(transparent,rgba(0,0,0,.55))}',
      '.dwall-card i{position:absolute;top:6px;right:6px;width:22px;height:22px;line-height:21px;text-align:center;border-radius:50%;background:rgba(0,0,0,.35);color:#fff;font-size:12px;font-style:normal}',
      '.dwall-card i.on{background:#e5534b}',
      '.dwall-card i.v{left:8px;right:auto;background:rgba(0,0,0,.5)}',
      '.dwall-foot{display:flex;flex-wrap:wrap;gap:14px;align-items:center;padding:12px 18px;border-top:1px solid rgba(0,0,0,.06);font-size:12px}',
      'body.dark .dwall-foot{border-color:rgba(255,255,255,.08)}',
      '.dwall-foot label{display:flex;align-items:center;gap:8px}',
      '.dwall-foot input[type=range]{width:120px}',
      '.dwall-foot button{padding:7px 12px;border-radius:9px;border:1px solid rgba(0,0,0,.12);background:transparent;color:inherit;font:inherit;font-size:12px;cursor:pointer}',
      'body.dark .dwall-foot button{border-color:rgba(255,255,255,.16)}',
      '.dwall-msg{flex:1;text-align:right;opacity:.6}',
      '.dwall-empty{padding:40px 0;text-align:center;opacity:.55;font-size:13px}',
      '@media (max-width:640px){.dwall-nav{width:96px;font-size:12px}.dwall-box{max-height:92vh}}'
    ].join('\n');
    document.head.appendChild(s);
  }

  /* ---------- 面板 ---------- */
  function favSet() {
    var s = {};
    st.fav.forEach(function (k) { s[k] = 1; });
    return s;
  }

  function localImg() {
    try { return localStorage.getItem(IK) || ''; } catch (e) { return ''; }
  }

  function renderGrid() {
    if (!box) return;
    var grid = box.querySelector('.dwall-grid');
    var empty = box.querySelector('.dwall-empty');
    var list = currentList();
    var favs = favSet();
    var curKind = st.rot ? '' : st.kind;
    var curSrc = st.rot ? '' : st.src;
    grid.innerHTML = list.map(function (it, i) {
      var k = keyOf(it);
      var style, inner = '';
      if (it.kind === 'solid') style = 'background:' + esc(it.src);
      else if (it.kind === 'grad') style = 'background-image:' + esc(it.src);
      else if (it.kind === 'local') style = 'background-image:url(&#39;' + localImg() + '&#39;)'; 
      else if (it.kind === 'video') style = 'background-image:url(' + esc(it.p || it.src) + ') bald'.replace(' bald', '');
      else style = 'background-image:url(' + esc(it.src) + ')';
      var sel = (it.kind === curKind && it.src === curSrc) ? ' sel' : '';
      if (it.kind === 'video') inner += '<i class="v">▶</i>';
      return '<button class="dwall-card' + sel + '" data-i="' + i + '" style="' + style + '">' +
        inner + '<span>' + esc(it.n || '') + '</span>' +
        '<i class="fav' + (favs[k] ? ' on' : '') + '" data-fav="' + esc(k) + '" title="收藏">♥</i></button>';
    }).join('');
    if (empty) empty.style.display = list.length ? 'none' : 'block';
    if (!list.length && empty) empty.textContent = cat === 'fav' ? '还没收藏，点缩略图右上角的 ♥' : '还没有记录';
  }

  function currentList() {
    if (cat === 'fav') return st.fav.map(function (k) {
      var i = k.indexOf(':');
      return findItem(k.slice(0, i), k.slice(i + 1)) || { kind: k.slice(0, i), src: k.slice(i + 1), n: '' };
    });
    if (cat === 'recent') return st.recent;
    var c = CATS.filter(function (x) { return x.id === cat; })[0];
    return c ? c.list : [];
  }

  function msg(t) {
    if (!box) return;
    var m = box.querySelector('.dwall-msg');
    if (m) m.textContent = t;
  }

  function open() {
    if (mask) return;
    injectCss();
    mask = document.createElement('div');
    mask.className = 'dwall-mask';
    var nav = [ { id: 'img', t: '图片壁纸' }, { id: 'video', t: '动态壁纸' }, { id: 'solid', t: '纯色壁纸' }, { id: 'grad', t: '渐变壁纸' }, { id: 'fav', t: '收藏' }, { id: 'recent', t: '最近使用' } ]
      .map(function (c) { return '<button data-cat="' + c.id + '"' + (c.id === cat ? ' class="on"' : '') + '>' + c.t + '</button>'; }).join('');
    mask.innerHTML =
      '<div class="dwall-box" role="dialog" aria-label="壁纸库">' +
        '<div class="dwall-head"><b>壁纸库</b><button class="dwall-x" data-x="1" aria-label="关闭">×</button></div>' +
        '<div class="dwall-main">' +
          '<div class="dwall-nav">' + nav + '</div>' +
          '<div class="dwall-body"><div class="dwall-grid"></div><div class="dwall-empty"></div></div>' +
        '</div>' +
        '<div class="dwall-foot">' +
          '<label>蒙层 <input type="range" min="0" max="85" step="5" value="' + Math.round(st.veil * 100) + '"><b class="veilv">' + Math.round(st.veil * 100) + '%</b></label>' +
          '<label><input type="checkbox" class="rot"' + (st.rot ? ' checked' : '') + '> 每天自动换（图片壁纸）</label>' +
          '<button class="up">上传本机图片</button>' +
          '<button class="rst">恢复默认</button>' +
          '<span class="dwall-msg"></span>' +
        '</div>' +
      '</div>';
    document.body.appendChild(mask);
    box = mask.querySelector('.dwall-box');
    renderGrid();
    updateVeil();

    mask.addEventListener('click', function (e) {
      var t = e.target;
      if (t === mask || (t.dataset && t.dataset.x)) { close(); return; }
      var navBtn = t.closest && t.closest('[data-cat]');
      if (navBtn) {
        cat = navBtn.dataset.cat;
        var bs = mask.querySelectorAll('.dwall-nav button');
        for (var i = 0; i < bs.length; i++) bs[i].classList.toggle('on', bs[i] === navBtn);
        renderGrid();
        return;
      }
      var favBtn = t.closest && t.closest('[data-fav]');
      if (favBtn) {
        var k = favBtn.getAttribute('data-fav');
        var idx = st.fav.indexOf(k);
        if (idx >= 0) { st.fav.splice(idx, 1); favBtn.classList.remove('on'); }
        else { st.fav.push(k); favBtn.classList.add('on'); }
        save();
        return;
      }
      var card = t.closest && t.closest('.dwall-card');
      if (card) {
        var it = currentList()[Number(card.getAttribute('data-i'))];
        if (it) apply(it);
        return;
      }
      if (t.classList.contains('rst')) { stop(); return; }
      if (t.classList.contains('up')) upload();
    });

    mask.addEventListener('input', function (e) {
      if (e.target.type === 'range') {
        st.veil = Number(e.target.value) / 100;
        save();
        updateVeil();
        var lb = box.querySelector('.veilv');
        if (lb) lb.textContent = e.target.value + '%';
      }
      if (e.target.classList.contains('rot')) {
        st.rot = e.target.checked;
        save();
        paint();
        msg(st.rot ? '每天按日期换一张图片壁纸' : '已关闭自动更换');
      }
    });

    document.addEventListener('keydown', onEsc);
    msg('点缩略图直接应用；♥ 收藏');
  }

  function onEsc(e) { if (e.key === 'Escape') close(); }

  function close() {
    if (mask) { mask.remove(); mask = null; box = null; }
    document.removeEventListener('keydown', onEsc);
  }

  function updateVeil() {
    if (!veil) return;
    var dark = document.body.classList.contains('dark');
    veil.style.background = dark ? 'rgb(10,12,18)' : 'rgb(255,255,255)';
    veil.style.opacity = String(st.on ? st.veil : 0);
  }

  /* ---------- 本机图片 ---------- */
  function upload() {
    var inp = document.createElement('input');
    inp.type = 'file';
    inp.accept = 'image/*';
    inp.onchange = function () {
      var f = inp.files && inp.files[0];
      if (!f) return;
      var fr = new FileReader();
      fr.onload = function () {
        var im = new Image();
        im.onload = function () {
          var max = 1600;
          var w = im.width, h = im.height;
          if (w > max) { h = Math.round(h * max / w); w = max; }
          var cv = document.createElement('canvas');
          cv.width = w; cv.height = h;
          cv.getContext('2d').drawImage(im, 0, 0, w, h);
          var data = cv.toDataURL('image/webp', 0.82);
          if (data.length > 2600000) data = cv.toDataURL('image/jpeg', 0.8);
          try {
            localStorage.setItem(IK, data);
            apply({ kind: 'local', src: 'local', n: '本机图片' });
          } catch (e) { msg('图太大，换一张小点的'); }
        };
        im.onerror = function () { msg('这张图读不出来'); };
        im.src = fr.result;
      };
      fr.readAsDataURL(f);
    };
    inp.click();
  }

  /* ---------- 入口按钮 + 收掉 dash-pro 里重复的壁纸区块 ---------- */
  function makeEntry() {
    var btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'dwall-entry';
    btn.innerHTML = '壁纸库 <i>20 图 · 4 动 · 16 色 ›</i>';
    btn.addEventListener('click', open);
    return btn;
  }

  function entryButton() {
    if (document.getElementById('dwallEntry')) return;
    var host = document.getElementById('dproEntry');
    var card = host ? host.parentElement : document.querySelector('.dash-card[data-id="appearance"]');
    if (!card) return;
    var btn = makeEntry();
    btn.id = 'dwallEntry';
    if (host && host.nextSibling) card.insertBefore(btn, host.nextSibling);
    else card.appendChild(btn);
  }

  function prune() {
    var p = document.querySelector('.dpro-box');
    if (!p) return;
    if (p.getAttribute('data-dwall')) return;
    p.setAttribute('data-dwall', '1');
    var secs = p.querySelectorAll('.dpro-sec');
    var first = secs[0] || null;
    var box2 = first ? first.parentElement : null;
    for (var i = secs.length - 1; i >= 0; i--) {
      var h = secs[i].querySelector('h5');
      var t = h ? h.textContent : '';
      if (/预设背景|图片链接|每天自动换|最近使用/.test(t)) secs[i].remove();
    }
    if (box2 && !p.querySelector('.dwall-entry')) {
      var btn = makeEntry();
      btn.addEventListener('click', function () {
        var m = document.querySelector('.dpro-mask');
        if (m) m.remove();
        open();
      });
      var head = box2.querySelector('.dpro-sec');
      if (head) box2.insertBefore(btn, head); else box2.appendChild(btn);
    }
  }

  new MutationObserver(prune).observe(document.body, { childList: true, subtree: true });

  /* ---------- 启动 ---------- */
  injectCss();
  ensureLayers();
  paint();
  entryButton();
  setTimeout(entryButton, 800);
  setTimeout(entryButton, 2500);

  document.addEventListener('dashprefschanged', function () {
    if (!st.on) return;
    clearDashProWp();
    paint();
  });

  new MutationObserver(updateVeil).observe(document.body, { attributes: true, attributeFilter: ['class'] });

  window.dwallOpen = open;
})();
