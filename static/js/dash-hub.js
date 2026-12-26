/* 个人工作台 · 上档（Dock 栏 / 图标风格 / 图标分页 / 热搜 / 云笔记 / 待办）
   全部纯前端，不新增后端；数据存 localStorage：
     dashHub   {ico,gap,rad,names,per,dock[]}
     dashNotes 字符串
     dashTodos [{t,done}]
   热搜读 /data/hot.json，由 .github/workflows/hotlist.yml 每 30 分钟刷新。 */
(function () {
  'use strict';

  var page = document.querySelector('.dashboard-page');
  if (!page) return;

  var K = 'dashHub', KN = 'dashNotes', KT = 'dashTodos';
  var DEF = { ico: 56, gap: 10, rad: 16, names: true, per: 0, dock: [] };

  /* ---------- 存取 ---------- */
  function loadHub() {
    var o = {};
    for (var k in DEF) o[k] = DEF[k];
    try {
      var p = JSON.parse(localStorage.getItem(K) || 'null');
      if (p && typeof p === 'object') {
        if (typeof p.ico === 'number') o.ico = p.ico;
        if (typeof p.gap === 'number') o.gap = p.gap;
        if (typeof p.rad === 'number') o.rad = p.rad;
        if (typeof p.names === 'boolean') o.names = p.names;
        if (typeof p.per === 'number') o.per = p.per;
        if (Array.isArray(p.dock)) o.dock = p.dock;
      }
    } catch (e) {}
    return o;
  }

  var st = loadHub();

  function saveHub() {
    try { localStorage.setItem(K, JSON.stringify(st)); } catch (e) {}
  }

  /* 云端拉到新数据后，让卡片按新值重画 */
  var noteReloadFn = null, todoReloadFn = null;

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (m) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[m];
    });
  }

  function hostOf(u) {
    try { return new URL(u).hostname.replace(/^www\./, ''); } catch (e) { return ''; }
  }

  function iconOf(u) {
    var h = hostOf(u);
    return h ? 'https://icons.duckduckgo.com/ip3/' + h + '.ico' : '';
  }

  /* ---------- 样式 ---------- */
  function injectCss() {
    if (document.getElementById('hubStyle')) return;
    var s = document.createElement('style');
    s.id = 'hubStyle';
    s.textContent = [
      /* 图标风格 */
      '.dashboard-page .bm-item .favicon{width:var(--hub-ico,56px) !important;height:var(--hub-ico,56px) !important;border-radius:var(--hub-rad,16px) !important;display:flex;align-items:center;justify-content:center}',
      '.dashboard-page .bm-item .favicon img{width:62% !important;height:62% !important;object-fit:contain}',
      '.dashboard-page #dashBmGrid{gap:var(--hub-gap,10px) !important}',
      '.dashboard-page .bm-item a{font-size:var(--hub-fs,12px) !important}',
      '.dashboard-page.hub-noname .bm-item a{font-size:0 !important}',
      /* 分页 */
      '.hub-pager{display:flex;align-items:center;justify-content:center;gap:6px;margin-top:10px;font-size:12px;opacity:.8}',
      '.hub-pager button{border:0;background:transparent;color:inherit;cursor:pointer;padding:2px 6px;border-radius:6px;opacity:.7}',
      '.hub-pager button.on{background:rgba(59,130,246,.16);opacity:1;color:#2b6cb0}',
      'body.dark .hub-pager button.on{color:#8ab4f8}',
      /* Dock */
      '#dashDock{position:fixed;left:50%;bottom:14px;transform:translateX(-50%);z-index:295;padding:7px 10px;border-radius:16px;background:rgba(255,255,255,.72);backdrop-filter:blur(14px);box-shadow:0 10px 30px rgba(0,0,0,.14);border:1px solid rgba(0,0,0,.06);max-width:min(92vw,720px)}',
      'body.dark #dashDock{background:rgba(22,25,32,.72);border-color:rgba(255,255,255,.08)}',
      '#dashDock.over{outline:2px dashed #3b82f6;outline-offset:2px}',
      '#dashDock .hub-dock-in{display:flex;align-items:center;gap:8px;overflow:auto;max-width:100%}',
      '#dashDock .hub-dock-item{position:relative;flex:none;width:40px;height:40px;border-radius:11px;background:#eef1f6 center/62% no-repeat;cursor:pointer;display:block;transition:transform .12s}',
      'body.dark #dashDock .hub-dock-item{background-color:#2a2f3a}',
      '#dashDock .hub-dock-item:hover{transform:translateY(-3px)}',
      '#dashDock .hub-dock-x{position:absolute;top:-5px;right:-5px;width:16px;height:16px;line-height:15px;text-align:center;border-radius:50%;background:#e5534b;color:#fff;font-size:11px;opacity:0;transition:opacity .12s;font-style:normal}',
      '#dashDock .hub-dock-item:hover .hub-dock-x{opacity:1}',
      '#dashDock .hub-dock-tip{font-size:11px;opacity:.55;white-space:nowrap}',
      /* 卡片内容 */
      '.hub-hot{margin:0;padding:0;list-style:none;counter-reset:h}',
      '.hub-hot li{display:flex;gap:8px;align-items:baseline;padding:4px 0;font-size:13px;line-height:1.4}',
      '.hub-hot li b{flex:none;width:16px;text-align:right;font-weight:600;opacity:.5;font-size:12px}',
      '.hub-hot li:nth-child(-n+3) b{color:#e5534b;opacity:.95}',
      '.hub-hot li a{color:inherit;text-decoration:none;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;display:block;flex:1}',
      '.hub-hot li a:hover{color:#2b6cb0;text-decoration:underline}',
      '.hub-hot .hub-hot-empty{font-size:12px;opacity:.5}',
      '.hub-note{width:100%;min-height:120px;resize:vertical;border:1px solid rgba(0,0,0,.1);border-radius:10px;padding:8px 10px;font:inherit;font-size:13px;line-height:1.5;background:transparent;color:inherit}',
      'body.dark .hub-note{border-color:rgba(255,255,255,.14)}',
      '.hub-ft{display:flex;justify-content:space-between;align-items:center;margin-top:6px;font-size:11px;opacity:.55}',
      '.hub-todo-add{display:flex;gap:6px;margin-bottom:8px}',
      '.hub-todo-add input{flex:1;min-width:0;border:1px solid rgba(0,0,0,.1);border-radius:8px;padding:6px 9px;font:inherit;font-size:13px;background:transparent;color:inherit}',
      'body.dark .hub-todo-add input{border-color:rgba(255,255,255,.14)}',
      '.hub-todo-add button{border:1px solid rgba(0,0,0,.1);border-radius:8px;background:transparent;color:inherit;cursor:pointer;padding:0 10px;font-size:16px}',
      '.hub-todo{margin:0;padding:0;list-style:none}',
      '.hub-todo li{display:flex;gap:8px;align-items:center;padding:5px 0;font-size:13px}',
      '.hub-todo li input{flex:none}',
      '.hub-todo li span{flex:1;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}',
      '.hub-todo li.done span{opacity:.45;text-decoration:line-through}',
      '.hub-todo li em{font-style:normal;cursor:pointer;opacity:.35;font-size:14px}',
      '.hub-todo li em:hover{opacity:.9;color:#e5534b}',
      /* 设置面板 */
      '.hub-mask{position:fixed;inset:0;z-index:410;background:rgba(8,10,18,.5);display:flex;align-items:center;justify-content:center;padding:16px}',
      '.hub-box{width:100%;max-width:460px;border-radius:16px;background:#fff;color:#1a1a2e;box-shadow:0 30px 80px rgba(0,0,0,.35);overflow:hidden}',
      'body.dark .hub-box{background:#171a21;color:#e6e8ee}',
      '.hub-box h4{margin:0;padding:14px 16px;font-size:14px;border-bottom:1px solid rgba(0,0,0,.07);display:flex;justify-content:space-between;align-items:center}',
      'body.dark .hub-box h4{border-color:rgba(255,255,255,.08)}',
      '.hub-box .hub-body{padding:14px 16px;font-size:13px}',
      '.hub-row{display:flex;align-items:center;justify-content:space-between;gap:12px;margin-bottom:12px}',
      '.hub-row input[type=range]{width:150px}',
      '.hub-row select{border:1px solid rgba(0,0,0,.12);border-radius:8px;background:transparent;color:inherit;padding:4px 6px;font:inherit;font-size:12px}',
      'body.dark .hub-row select{border-color:rgba(255,255,255,.16)}',
      'body.dark .hub-row select option{background:#171a21}',
      '.hub-preview{display:flex;gap:8px;align-items:center;margin:4px 0 14px;font-size:11px;opacity:.7}',
      '.hub-preview i{display:block;background:#c9d9f7;border-radius:6px}',
      '.hub-box .hub-foot{display:flex;justify-content:flex-end;gap:8px;padding:12px 16px;border-top:1px solid rgba(0,0,0,.07)}',
      'body.dark .hub-box .hub-foot{border-color:rgba(255,255,255,.08)}',
      '.hub-box .hub-foot button{border:1px solid rgba(0,0,0,.12);border-radius:9px;background:transparent;color:inherit;font:inherit;font-size:12px;padding:7px 14px;cursor:pointer}',
      'body.dark .hub-box .hub-foot button{border-color:rgba(255,255,255,.16)}',
      '.hub-box .hub-foot .primary{background:#3b82f6;border-color:#3b82f6;color:#fff}',
      /* 触屏长按菜单 */
      '.hub-tmenu{position:fixed;z-index:9999;min-width:158px;padding:6px;border-radius:12px;background:var(--card,#fff);color:var(--ink,#222);border:1px solid var(--line,rgba(128,128,128,.22));box-shadow:0 12px 34px rgba(0,0,0,.22);display:flex;flex-direction:column;gap:2px}',
      '.hub-tmenu button{border:0;background:none;color:inherit;font:inherit;font-size:13px;line-height:1.2;text-align:left;padding:10px 10px;border-radius:8px;cursor:pointer;white-space:nowrap}',
      '.hub-tmenu button:active{background:rgba(128,128,128,.16)}',
      '.hub-tmenu button.danger{color:#d24b4b}',
      '.hub-tmenu .hub-tmenu-h{padding:4px 10px 6px;font-size:11px;opacity:.55;white-space:nowrap;max-width:200px;overflow:hidden;text-overflow:ellipsis}'
    ].join('\n');
    document.head.appendChild(s);
  }

  /* ---------- 图标风格 ---------- */
  function applyStyle() {
    page.style.setProperty('--hub-ico', st.ico + 'px');
    page.style.setProperty('--hub-gap', st.gap + 'px');
    page.style.setProperty('--hub-rad', st.rad + 'px');
    page.style.setProperty('--hub-fs', Math.max(10, Math.round(st.ico / 5)) + 'px');
    page.classList.toggle('hub-noname', !st.names);
  }

  /* ---------- 图标分页 ---------- */
  var pages = {};

  function activeGroup() {
    var t = document.querySelector('.bm-tab.active');
    if (!t) return '_';
    var oc = t.getAttribute('onclick') || '';
    var m = oc.match(/dashSwitchGroup\('([^']+)'\)/);
    return m ? m[1] : '_';
  }

  function bmItems() {
    var g = document.getElementById('dashBmGrid');
    if (!g) return [];
    return Array.prototype.slice.call(g.querySelectorAll('.bm-item'));
  }

  function applyPaging() {
    var g = document.getElementById('dashBmGrid');
    var items = bmItems();
    var per = st.per | 0;
    var old = document.querySelector('.hub-pager');
    if (!per || !g || !items.length) {
      items.forEach(function (it) { it.style.display = ''; });
      if (old) old.remove();
      return;
    }
    var grp = activeGroup();
    var max = Math.max(0, Math.ceil(items.length / per) - 1);
    var cur = Math.min(pages[grp] || 0, max);
    pages[grp] = cur;
    items.forEach(function (it, i) {
      it.style.display = (i >= cur * per && i < (cur + 1) * per) ? '' : 'none';
    });
    if (!old) {
      old = document.createElement('div');
      old.className = 'hub-pager';
      g.parentNode.insertBefore(old, g.nextSibling);
    }
    var html = '<button data-pg="' + (cur - 1) + '"' + (cur === 0 ? ' disabled' : '') + '>‹</button>';
    for (var p = 0; p <= max; p++) {
      html += '<button data-pg="' + p + '"' + (p === cur ? ' class="on"' : '') + '>' + (p + 1) + '</button>';
    }
    html += '<button data-pg="' + (cur + 1) + '"' + (cur === max ? ' disabled' : '') + '>›</button>';
    old.innerHTML = html;
    old.onclick = function (e) {
      var b = e.target.closest ? e.target.closest('[data-pg]') : null;
      if (!b) return;
      var n = Number(b.getAttribute('data-pg'));
      if (n < 0 || n > max) return;
      pages[grp] = n;
      applyPaging();
    };
  }

  function hookRender() {
    ['dashRenderBms', 'dashSwitchGroup'].forEach(function (fn) {
      var orig = window[fn];
      if (typeof orig !== 'function' || orig.__hubWrapped) return;
      var wrapped = function () {
        var r = orig.apply(this, arguments);
        setTimeout(applyPaging, 0);
        return r;
      };
      wrapped.__hubWrapped = true;
      window[fn] = wrapped;
    });
  }

  /* ---------- Dock ---------- */
  function renderDock() {
    var dock = document.getElementById('dashDock');
    if (!dock) return;
    var inner = dock.querySelector('.hub-dock-in');
    if (!st.dock.length) {
      inner.innerHTML = '<span class="hub-dock-tip">把常去的网站拖到这里固定</span>';
      return;
    }
    inner.innerHTML = st.dock.map(function (d, i) {
      var ic = d.i || iconOf(d.u);
      return '<a class="hub-dock-item" draggable="true" data-i="' + i + '" href="' + esc(d.u) + '" target="_blank" rel="noopener" title="' + esc(d.n) + '" style="background-image:url(' + esc(ic) + ')">' +
        '<i class="hub-dock-x" data-del="' + i + '">×</i></a>';
    }).join('');
    bindDockTouch();
  }

  function ensureDock() {
    if (document.getElementById('dashDock')) return document.getElementById('dashDock');
    var dock = document.createElement('div');
    dock.id = 'dashDock';
    dock.innerHTML = '<div class="hub-dock-in"></div>';
    document.body.appendChild(dock);

    dock.addEventListener('dragover', function (e) {
      if (!e.dataTransfer.types || Array.prototype.indexOf.call(e.dataTransfer.types, 'text/hub') < 0) return;
      e.preventDefault();
      dock.classList.add('over');
    });
    dock.addEventListener('dragleave', function () { dock.classList.remove('over'); });
    dock.addEventListener('drop', function (e) {
      dock.classList.remove('over');
      var raw = e.dataTransfer.getData('text/hub');
      if (!raw) return;
      e.preventDefault();
      var d;
      try { d = JSON.parse(raw); } catch (err) { return; }
      if (!d || !d.u) return;
      if (d.idx !== undefined && st.dock[d.idx]) {
        /* Dock 内部拖动：按落点换位 */
        var moved = st.dock.splice(d.idx, 1)[0];
        st.dock.push(moved);
      } else {
        var exists = st.dock.some(function (x) { return x.u === d.u; });
        if (!exists) st.dock.push({ n: d.n || hostOf(d.u), u: d.u, i: d.i || iconOf(d.u) });
      }
      saveHub();
      renderDock();
    });
    dock.addEventListener('click', function (e) {
      var del = e.target.closest ? e.target.closest('[data-del]') : null;
      if (del) {
        e.preventDefault();
        e.stopPropagation();
        st.dock.splice(Number(del.getAttribute('data-del')), 1);
        saveHub();
        renderDock();
      }
    });
    dock.addEventListener('dragstart', function (e) {
      var it = e.target.closest ? e.target.closest('.hub-dock-item') : null;
      if (!it) return;
      var i = Number(it.getAttribute('data-i'));
      var d = st.dock[i];
      if (!d) return;
      e.dataTransfer.setData('text/hub', JSON.stringify({ n: d.n, u: d.u, i: d.i, idx: i }));
      e.dataTransfer.effectAllowed = 'move';
    });
    renderDock();
    return dock;
  }

  function makeDraggableSources() {
    var items = bmItems();
    items.forEach(function (it) {
      var a = it.querySelector('a');
      if (!a || a.getAttribute('data-hub-drag')) return;
      a.setAttribute('data-hub-drag', '1');
      a.setAttribute('draggable', 'true');
      a.addEventListener('dragstart', function (e) {
        var img = a.querySelector('.fav-ico');
        var payload = {
          n: (a.getAttribute('title') || a.textContent || '').trim(),
          u: a.getAttribute('href'),
          i: img ? (img.getAttribute('data-fb') || img.src || '') : ''
        };
        if (!payload.u) return;
        e.dataTransfer.setData('text/hub', JSON.stringify(payload));
        e.dataTransfer.effectAllowed = 'copy';
      });
    });
  }

  /* ---------- 新卡片 ---------- */
  function card(id, title, body) {
    var c = document.createElement('div');
    c.className = 'dash-card';
    c.setAttribute('data-id', id);
    c.setAttribute('draggable', 'true');
    c.innerHTML = '<h3>' + title + ' <button class="close-btn" onclick="dashRemove(this)">×</button></h3>' + body;
    return c;
  }

  function addCards() {
    var grid = document.querySelector('.dash-grid');
    if (!grid) return;

    if (!grid.querySelector('[data-id="hubhot"]')) {
      var hot = card('hubhot', '热搜', '<ol class="hub-hot"><li class="hub-hot-empty">读取热榜…</li></ol><div class="hub-ft"><span>来源：百度热搜</span><span class="hub-hot-t"></span></div>');
      grid.appendChild(hot);
      loadHot(hot);
    }

    if (!grid.querySelector('[data-id="hubnote"]')) {
      var note = card('hubnote', '笔记',
        '<textarea class="hub-note" placeholder="随手记点什么，自动存本机"></textarea>' +
        '<div class="hub-ft"><span class="hub-note-st">—</span><span class="hub-note-n">0 字</span></div>');
      grid.appendChild(note);
      initNote(note);
    }

    if (!grid.querySelector('[data-id="hubtodo"]')) {
      var todo = card('hubtodo', '待办',
        '<div class="hub-todo-add"><input placeholder="加一件事，回车确认"><button type="button">+</button></div>' +
        '<ul class="hub-todo"></ul>' +
        '<div class="hub-ft"><span class="hub-todo-st">—</span><span></span></div>');
      grid.appendChild(todo);
      initTodo(todo);
    }
  }

  /* ---------- 热搜 ---------- */
  function loadHot(c) {
    var list = c.querySelector('.hub-hot');
    var tEl = c.querySelector('.hub-hot-t');
    fetch('/data/hot.json?t=' + Date.now(), { cache: 'no-store' })
      .then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); })
      .then(function (d) {
        var items = (d && d.items) || [];
        if (!items.length) throw new Error('empty');
        list.innerHTML = items.slice(0, 12).map(function (it, i) {
          return '<li><b>' + (i + 1) + '</b><a href="' + esc(it.u) + '" target="_blank" rel="noopener">' + esc(it.w) + '</a></li>';
        }).join('');
        if (tEl) tEl.textContent = d.date || '';
      })
      .catch(function () {
        list.innerHTML = '<li class="hub-hot-empty">还没抓到数据（Actions 每 30 分钟刷一次，或接口临时不通）</li>';
        if (tEl) tEl.textContent = '';
      });
  }

  /* ---------- 笔记 ---------- */
  function initNote(c) {
    var ta = c.querySelector('.hub-note');
    var stEl = c.querySelector('.hub-note-st');
    var nEl = c.querySelector('.hub-note-n');
    var saved = '';
    try { saved = localStorage.getItem(KN) || ''; } catch (e) {}
    ta.value = saved;
    nEl.textContent = saved.length + ' 字';
    stEl.textContent = saved ? '已载入' : '—';
    noteReloadFn = function () {
      var v = '';
      try { v = localStorage.getItem(KN) || ''; } catch (e) {}
      if (ta.value === v) return;
      ta.value = v;
      nEl.textContent = v.length + ' 字';
      stEl.textContent = v ? '已从账号载入' : '—';
    };
    var t = null;
    ta.addEventListener('input', function () {
      nEl.textContent = ta.value.length + ' 字';
      stEl.textContent = '输入中…';
      clearTimeout(t);
      t = setTimeout(function () {
        try { localStorage.setItem(KN, ta.value); stEl.textContent = '已保存'; }
        catch (e) { stEl.textContent = '存不下（本地空间满）'; }
      }, 500);
    });
  }

  /* ---------- 待办 ---------- */
  function loadTodos() {
    try {
      var a = JSON.parse(localStorage.getItem(KT) || '[]');
      return Array.isArray(a) ? a : [];
    } catch (e) { return []; }
  }

  function initTodo(c) {
    var inp = c.querySelector('.hub-todo-add input');
    var btn = c.querySelector('.hub-todo-add button');
    var ul = c.querySelector('.hub-todo');
    var stEl = c.querySelector('.hub-todo-st');
    var list = loadTodos();

    function save() {
      try { localStorage.setItem(KT, JSON.stringify(list)); } catch (e) {}
    }

    function render() {
      ul.innerHTML = list.map(function (t, i) {
        return '<li class="' + (t.done ? 'done' : '') + '"><input type="checkbox" data-t="' + i + '"' + (t.done ? ' checked' : '') + '>' +
          '<span>' + esc(t.t) + '</span><em data-d="' + i + '" title="删除">×</em></li>';
      }).join('');
      var left = list.filter(function (t) { return !t.done; }).length;
      stEl.textContent = list.length ? ('还剩 ' + left + ' 件 / 共 ' + list.length) : '还没有待办';
    }

    function add() {
      var v = (inp.value || '').trim();
      if (!v) return;
      list.unshift({ t: v, done: false });
      inp.value = '';
      save();
      render();
    }

    btn.addEventListener('click', add);
    inp.addEventListener('keydown', function (e) { if (e.key === 'Enter') add(); });
    ul.addEventListener('click', function (e) {
      var d = e.target.closest ? e.target.closest('[data-d]') : null;
      if (d) {
        list.splice(Number(d.getAttribute('data-d')), 1);
        save();
        render();
      }
    });
    ul.addEventListener('change', function (e) {
      var cb = e.target;
      if (cb.type !== 'checkbox') return;
      var i = Number(cb.getAttribute('data-t'));
      if (list[i]) { list[i].done = cb.checked; save(); render(); }
    });

    todoReloadFn = function () {
      var next = loadTodos();
      if (JSON.stringify(next) === JSON.stringify(list)) return;
      list = next;
      render();
    };

    render();
  }

  /* ---------- 设置面板 ---------- */
  var mask = null;

  function openSettings() {
    if (mask) return;
    injectCss();
    mask = document.createElement('div');
    mask.className = 'hub-mask';
    mask.innerHTML =
      '<div class="hub-box" role="dialog" aria-label="图标与布局">' +
        '<h4>图标与布局 <button class="btn-x" style="border:0;background:transparent;color:inherit;font-size:18px;cursor:pointer">×</button></h4>' +
        '<div class="hub-body">' +
          '<div class="hub-row"><span>图标大小</span><span><input type="range" class="r-ico" min="36" max="88" step="4" value="' + st.ico + '"> <b class="v-ico">' + st.ico + '</b></span></div>' +
          '<div class="hub-row"><span>图标间距</span><span><input type="range" class="r-gap" min="4" max="28" step="2" value="' + st.gap + '"> <b class="v-gap">' + st.gap + '</b></span></div>' +
          '<div class="hub-row"><span>圆角</span><span><input type="range" class="r-rad" min="0" max="50" step="2" value="' + st.rad + '"> <b class="v-rad">' + st.rad + '</b></span></div>' +
          '<div class="hub-row"><span>显示名称</span><input type="checkbox" class="c-name"' + (st.names ? ' checked' : '') + '></div>' +
          '<div class="hub-row"><span>每页图标数</span><select class="s-per">' +
            [0, 8, 12, 16, 24].map(function (n) { return '<option value="' + n + '"' + (st.per === n ? ' selected' : '') + '>' + (n ? n + ' 个' : '不分页') + '</option>'; }).join('') +
          '</select></div>' +
          '<div class="hub-preview"><i class="pv"></i><span>预览（点确定后生效）</span></div>' +
        '</div>' +
        '<div class="hub-foot"><button class="btn-rst">恢复默认</button><button class="btn-ok primary">确定</button></div>' +
      '</div>';
    document.body.appendChild(mask);

    var box = mask.querySelector('.hub-box');
    function preview() {
      var ico = Number(box.querySelector('.r-ico').value);
      box.querySelector('.v-ico').textContent = ico;
      box.querySelector('.v-gap').textContent = box.querySelector('.r-gap').value;
      box.querySelector('.v-rad').textContent = box.querySelector('.r-rad').value;
      var pv = box.querySelector('.pv');
      pv.style.width = ico + 'px';
      pv.style.height = ico + 'px';
      pv.style.borderRadius = box.querySelector('.r-rad').value + 'px';
    }
    preview();
    mask.addEventListener('input', function (e) {
      if (e.target.type === 'range') preview();
    });
    mask.addEventListener('click', function (e) {
      if (e.target === mask || e.target.classList.contains('btn-x')) { close(); return; }
      if (e.target.classList.contains('btn-rst')) {
        st.ico = DEF.ico; st.gap = DEF.gap; st.rad = DEF.rad; st.names = true; st.per = 0;
        box.querySelector('.r-ico').value = DEF.ico;
        box.querySelector('.r-gap').value = DEF.gap;
        box.querySelector('.r-rad').value = DEF.rad;
        box.querySelector('.c-name').checked = true;
        box.querySelector('.s-per').value = '0';
        preview();
        return;
      }
      if (e.target.classList.contains('btn-ok')) {
        st.ico = Number(box.querySelector('.r-ico').value);
        st.gap = Number(box.querySelector('.r-gap').value);
        st.rad = Number(box.querySelector('.r-rad').value);
        st.names = box.querySelector('.c-name').checked;
        st.per = Number(box.querySelector('.s-per').value);
        pages = {};
        saveHub();
        applyStyle();
        applyPaging();
        close();
      }
    });
  }

  function close() {
    if (mask) { mask.remove(); mask = null; }
  }

  function entryButton() {
    if (document.getElementById('hubEntry')) return;
    var host = document.getElementById('dwallEntry') || document.getElementById('dproEntry');
    var cardEl = host ? host.parentElement : document.querySelector('.dash-card[data-id="appearance"]');
    if (!cardEl) return;
    var b = document.createElement('button');
    b.type = 'button';
    b.id = 'hubEntry';
    b.className = 'dwall-entry';
    b.innerHTML = '图标与布局 <i>大小 · 间距 · 圆角 · 分页 ›</i>';
    b.addEventListener('click', openSettings);
    if (host && host.nextSibling) cardEl.insertBefore(b, host.nextSibling);
    else cardEl.appendChild(b);
  }

  /* ---------- 触屏：长按出菜单（手机上没有 HTML5 拖拽） ---------- */
  var menuEl = null;

  function closeMenu() {
    if (menuEl && menuEl.parentNode) menuEl.parentNode.removeChild(menuEl);
    menuEl = null;
  }

  function openMenu(x, y, title, items) {
    closeMenu();
    var m = document.createElement('div');
    m.className = 'hub-tmenu';
    m.innerHTML = (title ? '<div class="hub-tmenu-h">' + esc(title) + '</div>' : '') +
      items.map(function (it, i) {
        return '<button type="button" data-mi="' + i + '"' + (it.danger ? ' class="danger"' : '') + '>' + esc(it.t) + '</button>';
      }).join('');
    document.body.appendChild(m);
    var w = m.offsetWidth || 160, h = m.offsetHeight || items.length * 42 + 16;
    m.style.left = Math.max(8, Math.min(x - w / 2, window.innerWidth - w - 8)) + 'px';
    m.style.top = Math.max(8, Math.min(y - h - 12, window.innerHeight - h - 8)) + 'px';
    menuEl = m;
    m.addEventListener('click', function (e) {
      var b = e.target.closest ? e.target.closest('[data-mi]') : null;
      if (!b) return;
      e.preventDefault();
      e.stopPropagation();
      var it = items[Number(b.getAttribute('data-mi'))];
      closeMenu();
      if (it && it.fn) it.fn();
    }, true);
  }

  document.addEventListener('touchstart', function (e) {
    if (menuEl && !menuEl.contains(e.target)) closeMenu();
  }, { capture: true, passive: true });
  window.addEventListener('resize', closeMenu);

  function longPress(el, handler) {
    if (!el || el.__hubLP) return;
    el.__hubLP = true;
    var t = null, sx = 0, sy = 0, fired = false;

    function cancel() { if (t) { clearTimeout(t); t = null; } }

    el.addEventListener('touchstart', function (e) {
      if (e.touches && e.touches.length > 1) return;
      var p = e.touches[0];
      sx = p.clientX; sy = p.clientY; fired = false;
      cancel();
      t = setTimeout(function () {
        fired = true;
        try { if (navigator.vibrate) navigator.vibrate(12); } catch (_) {}
        handler(sx, sy);
      }, 460);
    }, { passive: true });

    el.addEventListener('touchmove', function (e) {
      var p = e.touches[0];
      if (Math.abs(p.clientX - sx) > 12 || Math.abs(p.clientY - sy) > 12) cancel();
    }, { passive: true });

    el.addEventListener('touchend', function (e) {
      cancel();
      if (fired) { e.preventDefault(); fired = false; }
    });
    el.addEventListener('touchcancel', cancel);

    /* 桌面端右键出同一个菜单，方便在电脑上先试 */
    el.addEventListener('contextmenu', function (e) {
      e.preventDefault();
      handler(e.clientX, e.clientY);
    });
  }

  function inDock(url) {
    return st.dock.some(function (d) { return d.u === url; });
  }

  function bindBmTouch() {
    bmItems().forEach(function (it) {
      var a = it.querySelector('a');
      if (!a || !a.getAttribute('href')) return;
      longPress(a, function (x, y) {
        var url = a.getAttribute('href');
        var name = (a.getAttribute('title') || a.textContent || '').trim();
        var has = inDock(url);
        var items = [
          { t: has ? '从 Dock 栏移除' : '加到 Dock 栏', danger: has, fn: function () {
            if (inDock(url)) st.dock = st.dock.filter(function (d) { return d.u !== url; });
            else st.dock.push({ n: name || hostOf(url), u: url, i: iconOf(url) });
            saveHub();
            renderDock();
          } },
          { t: '打开', fn: function () { window.open(url, '_blank', 'noopener'); } }
        ];
        openMenu(x, y, name || url, items);
      });
    });
  }

  function bindDockTouch() {
    var dock = document.getElementById('dashDock');
    if (!dock) return;
    Array.prototype.forEach.call(dock.querySelectorAll('.hub-dock-item'), function (a) {
      longPress(a, function (x, y) {
        var i = Number(a.getAttribute('data-i'));
        var d = st.dock[i];
        if (!d) return;
        openMenu(x, y, d.n || d.u, [
          { t: '往左挪一位', fn: function () { swap(i, i - 1); } },
          { t: '往右挪一位', fn: function () { swap(i, i + 1); } },
          { t: '从 Dock 栏移除', danger: true, fn: function () { st.dock.splice(i, 1); saveHub(); renderDock(); } }
        ]);
      });
    });
  }

  function swap(a, b) {
    if (b < 0 || b >= st.dock.length) return;
    var t = st.dock[a];
    st.dock[a] = st.dock[b];
    st.dock[b] = t;
    saveHub();
    renderDock();
  }

  function bindCardTouch() {
    Array.prototype.forEach.call(document.querySelectorAll('.dash-card'), function (c) {
      var h = c.querySelector('h3');
      if (!h) return;
      longPress(h, function (x, y) {
        var id = c.getAttribute('data-id');
        var title = (h.textContent || '').replace(/[×✕]/g, '').trim();
        openMenu(x, y, title, [
          { t: '往前挪一张', fn: function () { moveCard(id, -1); } },
          { t: '往后挪一张', fn: function () { moveCard(id, 1); } },
          { t: '隐藏这张卡片', danger: true, fn: function () {
            var b = c.querySelector('.close-btn');
            if (b) b.click(); else c.style.display = 'none';
          } }
        ]);
      });
    });
  }

  function moveCard(id, dir) {
    if (typeof window.dashMoveCard === 'function') { window.dashMoveCard(id, dir); return; }
    var c = document.querySelector('.dash-card[data-id="' + id + '"]');
    var p = c && c.parentElement;
    if (!p) return;
    if (dir < 0 && c.previousElementSibling) p.insertBefore(c, c.previousElementSibling);
    else if (dir > 0 && c.nextElementSibling) p.insertBefore(c.nextElementSibling, c);
    else return;
    saveCardOrder(p);
  }

  /* 顺序还是存 dashPrefs.order，只是改成"按当前 DOM 记一遍" */
  function saveCardOrder(grid) {
    var ids = Array.prototype.map.call(grid.querySelectorAll('.dash-card'), function (x) {
      return x.getAttribute('data-id');
    });
    var prefs = {};
    try { prefs = JSON.parse(localStorage.getItem('dashPrefs') || '{}') || {}; } catch (e) { prefs = {}; }
    prefs.order = ids;
    try { localStorage.setItem('dashPrefs', JSON.stringify(prefs)); } catch (e) {}
    try { document.dispatchEvent(new CustomEvent('dashprefschanged')); } catch (e) {}
  }

  /* ---------- 云端拉到数据后重画 ---------- */
  function reloadAll() {
    st = loadHub();
    applyStyle();
    renderDock();
    applyPaging();
    bindDockTouch();
    if (noteReloadFn) noteReloadFn();
    if (todoReloadFn) todoReloadFn();
  }

  window.hubReload = reloadAll;

  /* ---------- 启动 ---------- */
  injectCss();
  applyStyle();
  ensureDock();
  addCards();
  hookRender();
  makeDraggableSources();
  applyPaging();
  bindBmTouch();
  bindDockTouch();
  bindCardTouch();
  entryButton();

  function boot2() {
    makeDraggableSources();
    applyPaging();
    bindBmTouch();
    bindDockTouch();
    bindCardTouch();
    entryButton();
  }
  setTimeout(boot2, 600);
  setTimeout(boot2, 2000);

  var ro = new MutationObserver(function () {
    makeDraggableSources();
    bindBmTouch();
    entryButton();
  });
  ro.observe(document.body, { childList: true, subtree: true });

  document.addEventListener('dashcloudloaded', reloadAll);

  window.hubOpenSettings = openSettings;
})();
