/* 个人工作台 · 增强层
   1) 卡片拖拽排序 + 隐藏后可恢复
   2) 倒计时分类（一次性 / 每年 / 生日带岁数）+ 过期不再显示"今天"
   3) 书签图标自动抓 favicon（站点自带 → DuckDuckGo 图标库 → emoji 兜底）
   4) 背景设置（预设渐变 / 图片 URL / 本机上传 / 每日一换 / 最近使用）

   不改 Hugo 模板，全部运行时增强。状态存在 localStorage.dashPrefs，
   由 dash-sync.js 和书签、倒计时一起同步到账号（本机上传的图片除外）。 */
(function () {
  'use strict';

  var page = document.querySelector('.dashboard-page');
  if (!page) return;

  var PK = 'dashPrefs';
  var IK = 'dashBgImg';
  var DEF = { v: 1, order: [], hidden: [], wp: { type: '', value: '' }, rot: false, recent: [] };

  var PRESETS = [
    { id: 'p1', name: '雾蓝', css: 'linear-gradient(135deg,#eef4ff 0%,#c9d9f7 100%)' },
    { id: 'p2', name: '暖砂', css: 'linear-gradient(135deg,#fdf3e6 0%,#f2d3ad 100%)' },
    { id: 'p3', name: '青苔', css: 'linear-gradient(135deg,#e9f5ec 0%,#b3d6bf 100%)' },
    { id: 'p4', name: '樱粉', css: 'linear-gradient(135deg,#fdeef3 0%,#f5c8d6 100%)' },
    { id: 'p5', name: '霞光', css: 'linear-gradient(135deg,#ffd9a8 0%,#ffe9a8 48%,#c9f5d8 100%)' },
    { id: 'p6', name: '深空', css: 'linear-gradient(135deg,#0f172a 0%,#243b63 100%)' },
    { id: 'p7', name: '夜墨', css: 'linear-gradient(135deg,#101014 0%,#2a2a31 100%)' },
    { id: 'p8', name: '素白', css: 'linear-gradient(0deg,#f6f6f7,#f6f6f7)' }
  ];

  var prefs = loadPrefs();

  /* ---------- 存取 ---------- */
  function loadPrefs() {
    var o = { v: 1, order: [], hidden: [], wp: { type: '', value: '' }, rot: false, recent: [] };
    try {
      var p = JSON.parse(localStorage.getItem(PK) || 'null');
      if (p && typeof p === 'object') {
        if (Array.isArray(p.order)) o.order = p.order;
        if (Array.isArray(p.hidden)) o.hidden = p.hidden;
        if (Array.isArray(p.recent)) o.recent = p.recent;
        if (p.wp && typeof p.wp === 'object') o.wp = { type: p.wp.type || '', value: p.wp.value || '' };
        o.rot = !!p.rot;
      }
    } catch (e) {}
    return o;
  }

  function savePrefs() {
    try { localStorage.setItem(PK, JSON.stringify(prefs)); } catch (e) {}
  }

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"]/g, function (m) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[m];
    });
  }

  /* ---------- 背景 ---------- */
  function presetById(id) {
    for (var i = 0; i < PRESETS.length; i++) if (PRESETS[i].id === id) return PRESETS[i];
    return null;
  }

  function effectiveWp() {
    if (prefs.rot) {
      var d = new Date();
      var idx = (d.getFullYear() * 372 + d.getMonth() * 31 + d.getDate()) % PRESETS.length;
      return { type: 'preset', value: PRESETS[idx].id };
    }
    return prefs.wp || { type: '', value: '' };
  }

  function cssOf(wp) {
    if (!wp || !wp.type) return '';
    if (wp.type === 'preset') {
      var p = presetById(wp.value);
      return p ? p.css : '';
    }
    if (wp.type === 'url' && /^https?:\/\//i.test(wp.value)) return 'url("' + wp.value.replace(/"/g, '%22') + '")';
    if (wp.type === 'local') {
      var img = null;
      try { img = localStorage.getItem(IK); } catch (e) {}
      return img ? 'url("' + img + '")' : '';
    }
    return '';
  }

  function paint() {
    var b = document.body;
    var css = cssOf(effectiveWp());
    if (!css) {
      b.style.backgroundImage = '';
      b.style.backgroundSize = '';
      b.style.backgroundPosition = '';
      b.style.backgroundAttachment = '';
      b.style.boxShadow = '';
      return;
    }
    b.style.backgroundImage = css;
    b.style.backgroundSize = 'cover';
    b.style.backgroundPosition = 'center';
    b.style.backgroundAttachment = 'fixed';
    b.style.boxShadow = 'inset 0 0 0 9999px ' + (b.classList.contains('dark') ? 'rgba(10,12,18,.74)' : 'rgba(255,255,255,.78)');
  }

  function pushRecent(type, value) {
    var key = type + ':' + value;
    var list = (prefs.recent || []).filter(function (x) { return (x.type + ':' + x.value) !== key; });
    list.unshift({ type: type, value: value });
    prefs.recent = list.slice(0, 6);
  }

  /* ---------- 倒计时 ---------- */
  function due(it) {
    var base = new Date(String(it.date || '') + 'T00:00:00');
    if (!base || !isFinite(base.getTime())) return null;
    var today = new Date();
    today.setHours(0, 0, 0, 0);
    var target = base;
    if (it.repeat === 'year') {
      target = new Date(today.getFullYear(), base.getMonth(), base.getDate());
      if (target.getTime() < today.getTime()) target = new Date(today.getFullYear() + 1, base.getMonth(), base.getDate());
    }
    var days = Math.round((target.getTime() - today.getTime()) / 86400000);
    var age = (it.kind === 'birthday') ? (target.getFullYear() - base.getFullYear()) : 0;
    return { days: days, target: target, age: age };
  }

  function cdLabel(info) {
    if (!info) return '—';
    if (info.days === 0) return '今天';
    if (info.days > 0) return info.days + ' 天';
    return '已过 ' + (-info.days) + ' 天';
  }

  function renderCds() {
    var box = document.getElementById('dashCdList');
    if (!box || typeof window.dashGetCds !== 'function') return;
    var items = window.dashGetCds() || [];
    box.innerHTML = items.map(function (it, i) {
      var info = due(it);
      var tag = it.repeat === 'year' ? '<i class="dpro-tag">' + (it.kind === 'birthday' ? '生日' : '每年') + '</i>' : '';
      var age = (it.kind === 'birthday' && info && info.age > 0) ? '<i class="dpro-age">' + info.age + ' 岁</i>' : '';
      return '<div class="cd-item">' +
        '<span class="dpro-cd-name">' + esc(it.name) + tag + '</span>' +
        '<span class="cd-days">' + cdLabel(info) + age + '</span>' +
        '<button class="dpro-del" type="button" title="删除" onclick="dashProDelCd(' + i + ')">×</button>' +
        '</div>';
    }).join('') + '<button class="cd-add" onclick="dashAddCd()">+ 添加倒计时</button>';
  }

  window.dashRenderCds = renderCds;

  window.dashAddCd = function () {
    if (typeof window.dashShowModal !== 'function') return;
    window.dashShowModal(
      '<h4>添加倒计时</h4>' +
      '<input id="cdN" placeholder="名称，比如 交样 / 妈生日">' +
      '<input id="cdD" type="date">' +
      '<select id="cdK" class="dpro-sel">' +
      '<option value="once">一次性：deadline、出差、考试</option>' +
      '<option value="year">每年重复：纪念日、年会</option>' +
      '<option value="birthday">生日：每年重复并带岁数</option>' +
      '</select>' +
      '<div class="actions"><button class="btn-secondary" onclick="dashCloseModal()">取消</button>' +
      '<button class="btn-primary" onclick="dashProSaveCd()">保存</button></div>'
    );
  };

  window.dashProSaveCd = function () {
    var n = (document.getElementById('cdN') || {}).value;
    var d = (document.getElementById('cdD') || {}).value;
    var k = (document.getElementById('cdK') || {}).value || 'once';
    n = (n || '').trim();
    if (!n || !d) return;
    var items = window.dashGetCds() || [];
    items.push({ name: n, date: d, repeat: k === 'once' ? 'none' : 'year', kind: k });
    try { localStorage.setItem('dashCds', JSON.stringify(items)); } catch (e) {}
    renderCds();
    window.dashCloseModal();
  };

  window.dashProDelCd = function (i) {
    var items = window.dashGetCds() || [];
    if (!items[i]) return;
    if (!confirm('删除倒计时「' + items[i].name + '」？')) return;
    items.splice(i, 1);
    try { localStorage.setItem('dashCds', JSON.stringify(items)); } catch (e) {}
    renderCds();
  };

  /* ---------- 书签图标 ---------- */
  function hostOf(u) {
    try {
      var a = document.createElement('a');
      a.href = u;
      return a.hostname || '';
    } catch (e) { return ''; }
  }

  window.dashProFavErr = function (img) {
    var st = img.getAttribute('data-st') || '0';
    if (st === '0') {
      img.setAttribute('data-st', '1');
      img.src = img.getAttribute('data-fb') || '';
      return;
    }
    var sp = document.createElement('span');
    sp.className = 'fav-emo';
    sp.textContent = img.getAttribute('data-emo') || '🔗';
    if (img.parentNode) img.parentNode.replaceChild(sp, img);
  };

  window.dashRenderBms = function () {
    if (typeof window.dashGetBmGroups !== 'function') return;
    var groups = window.dashGetBmGroups() || [];
    var gid = window.dashActiveGroup;
    var group = null;
    for (var i = 0; i < groups.length; i++) if (groups[i].id === gid) group = groups[i];
    if (!group) group = groups[0];
    var grid = document.getElementById('dashBmGrid');
    if (!grid) return;
    if (!group) { grid.innerHTML = ''; return; }
    grid.innerHTML = (group.bookmarks || []).map(function (b, idx) {
      var host = hostOf(b.url);
      var inner;
      if (host) {
        inner = '<img class="fav-ico" alt="" loading="lazy" src="' + esc('https://' + host + '/favicon.ico') +
          '" data-fb="' + esc('https://icons.duckduckgo.com/ip3/' + host + '.ico') +
          '" data-st="0" data-emo="' + esc(b.icon || '🔗') + '" onerror="dashProFavErr(this)">';
      } else {
        inner = '<span class="fav-emo">' + esc(b.icon || '🔗') + '</span>';
      }
      return '<div class="bm-item">' +
        '<a href="' + esc(b.url) + '" target="_blank" rel="noopener" title="' + esc(b.name) + '" style="text-decoration:none;color:inherit">' +
        '<div class="favicon">' + inner + '</div>' + esc(b.name) + '</a>' +
        '<div class="bm-actions">' +
        '<button onclick="dashEditBm(' + idx + ')" title="编辑">✏️</button>' +
        '<button onclick="dashDeleteBm(' + idx + ')" title="删除">×</button>' +
        '</div></div>';
    }).join('') + '<button class="bm-add" onclick="dashAddBm()">+</button>';
  };

  /* ---------- 卡片：顺序与隐藏 ---------- */
  function gridCards() {
    var grid = document.getElementById('dashGrid');
    return grid ? Array.prototype.slice.call(grid.querySelectorAll('.dash-card')) : [];
  }

  function applyOrder() {
    var grid = document.getElementById('dashGrid');
    if (!grid || !prefs.order || !prefs.order.length) return;
    prefs.order.forEach(function (id) {
      var c = grid.querySelector('.dash-card[data-id="' + id + '"]');
      if (c) grid.appendChild(c);
    });
  }

  function applyHidden() {
    gridCards().forEach(function (c) {
      var id = c.getAttribute('data-id');
      c.style.display = prefs.hidden.indexOf(id) > -1 ? 'none' : '';
    });
  }

  function saveOrder() {
    prefs.order = gridCards().map(function (c) { return c.getAttribute('data-id'); });
    savePrefs();
  }

  window.dashRemove = function (btn) {
    var card = btn && btn.closest ? btn.closest('.dash-card') : null;
    if (!card) return;
    var id = card.getAttribute('data-id');
    card.style.display = 'none';
    if (prefs.hidden.indexOf(id) < 0) { prefs.hidden.push(id); savePrefs(); }
  };

  var dragId = null;

  function initDrag() {
    var grid = document.getElementById('dashGrid');
    if (!grid) return;
    gridCards().forEach(function (c) {
      c.setAttribute('draggable', 'true');
      c.addEventListener('dragstart', function (e) {
        dragId = c.getAttribute('data-id');
        c.classList.add('dpro-dragging');
        try { e.dataTransfer.setData('text/plain', dragId); e.dataTransfer.effectAllowed = 'move'; } catch (_) {}
      });
      c.addEventListener('dragend', function () {
        c.classList.remove('dpro-dragging');
        dragId = null;
        saveOrder();
      });
      c.addEventListener('dragover', function (e) {
        if (!dragId) return;
        e.preventDefault();
        var src = grid.querySelector('.dash-card[data-id="' + dragId + '"]');
        if (!src || src === c) return;
        var r = c.getBoundingClientRect();
        var after = (e.clientY - r.top) > r.height / 2;
        grid.insertBefore(src, after ? c.nextSibling : c);
      });
    });
    grid.addEventListener('dragover', function (e) { if (dragId) e.preventDefault(); });
  }

  /* ---------- 设置面板 ---------- */
  var panel = null;

  function recentHTML() {
    if (!prefs.recent.length) return '<div class="dpro-dim">还没有记录</div>';
    var out = '';
    prefs.recent.forEach(function (r) {
      if (r.type === 'preset') {
        var p = presetById(r.value);
        if (!p) return;
        out += '<button class="dpro-thumb" data-wp="preset:' + p.id + '" title="' + esc(p.name) + '" style="background-image:' + p.css + '"></button>';
      } else if (r.type === 'url') {
        out += '<button class="dpro-thumb" data-wp="url:' + esc(r.value) + '" title="' + esc(r.value) + '" style="background-image:url(\'' + esc(r.value) + '\')"></button>';
      } else if (r.type === 'local') {
        var img = '';
        try { img = localStorage.getItem(IK) || ''; } catch (e) {}
        if (img) out += '<button class="dpro-thumb" data-wp="local:local" title="本机图片" style="background-image:url(' + img + ')"></button>';
      }
    });
    return out || '<div class="dpro-dim">还没有记录</div>';
  }

  function panelHTML() {
    var presetBtns = PRESETS.map(function (p) {
      return '<button class="dpro-thumb" data-wp="preset:' + p.id + '" title="' + esc(p.name) + '" style="background-image:' + p.css + '"></button>';
    }).join('');

    var cards = gridCards().map(function (c) {
      var id = c.getAttribute('data-id');
      var h3 = c.querySelector('h3');
      var title = (h3 ? h3.textContent : id).replace('×', '').trim();
      var off = prefs.hidden.indexOf(id) > -1;
      return '<button class="dpro-chip' + (off ? ' is-off' : '') + '" data-show="' + esc(id) + '">' + esc(title) + (off ? ' · 已隐藏' : '') + '</button>';
    }).join('');

    return '' +
      '<div class="dpro-head"><b>背景与布局</b><button class="dpro-x" data-close="1" aria-label="关闭">×</button></div>' +
      '<div class="dpro-sec"><h5>预设背景</h5><div class="dpro-grid">' + presetBtns + '</div></div>' +
      '<div class="dpro-sec"><h5>图片链接</h5>' +
      '<div class="dpro-row"><input id="dproUrl" type="url" placeholder="https://… 图片直链" value="' + (prefs.wp.type === 'url' ? esc(prefs.wp.value) : '') + '">' +
      '<button class="dpro-btn" data-act="url">应用</button></div>' +
      '<div class="dpro-row"><button class="dpro-btn ghost" data-act="upload">上传本机图片</button>' +
      '<button class="dpro-btn ghost" data-act="clear">恢复默认</button></div>' +
      '<div class="dpro-dim">上传的图存在本机，不会同步到账号；想多设备一致请用图片直链。</div>' +
      '</div>' +
      '<div class="dpro-sec"><h5>每天自动换</h5>' +
      '<label class="dpro-switch"><input type="checkbox" id="dproRot"' + (prefs.rot ? ' checked' : '') + '><span></span>' +
      '<em>从上面 8 张预设里按日期轮换</em></label></div>' +
      '<div class="dpro-sec"><h5>最近使用</h5><div class="dpro-grid">' + recentHTML() + '</div></div>' +
      '<div class="dpro-sec"><h5>卡片</h5>' +
      '<div class="dpro-chips">' + cards + '</div>' +
      '<div class="dpro-dim">桌面上直接拖动卡片就能换位置；点上面的卡片名可以在隐藏/显示之间切换。</div>' +
      '<div class="dpro-row"><button class="dpro-btn ghost" data-act="reset">恢复默认顺序</button></div></div>' +
      '<div class="dpro-msg" id="dproMsg"></div>';
  }

  function msg(text) {
    var el = document.getElementById('dproMsg');
    if (el) el.textContent = text || '';
  }

  function closePanel() {
    if (!panel) return;
    panel.parentNode.removeChild(panel);
    panel = null;
  }

  function openPanel() {
    if (panel) { closePanel(); return; }
    panel = document.createElement('div');
    panel.className = 'dpro-mask';
    panel.innerHTML = '<div class="dpro-box">' + panelHTML() + '</div>';
    document.body.appendChild(panel);

    panel.addEventListener('click', function (e) {
      if (e.target === panel || (e.target.getAttribute && e.target.getAttribute('data-close') === '1')) return closePanel();

      var th = e.target.closest ? e.target.closest('[data-wp]') : null;
      if (th) {
        var parts = th.getAttribute('data-wp').split(':');
        setWp(parts[0], parts.slice(1).join(':'));
        return;
      }

      var chip = e.target.closest ? e.target.closest('[data-show]') : null;
      if (chip) {
        var id = chip.getAttribute('data-show');
        var at = prefs.hidden.indexOf(id);
        if (at > -1) prefs.hidden.splice(at, 1); else prefs.hidden.push(id);
        savePrefs();
        applyHidden();
        renderPanel();
        return;
      }

      var act = e.target.closest ? e.target.closest('[data-act]') : null;
      if (!act) return;
      var a = act.getAttribute('data-act');
      if (a === 'url') {
        var u = (document.getElementById('dproUrl') || {}).value || '';
        u = u.trim();
        if (!/^https?:\/\//i.test(u)) return msg('填一个 http(s) 开头的图片直链');
        setWp('url', u);
      } else if (a === 'upload') {
        var inp = document.createElement('input');
        inp.type = 'file';
        inp.accept = 'image/*';
        inp.addEventListener('change', function () {
          if (inp.files && inp.files[0]) handleFile(inp.files[0]);
        });
        inp.click();
      } else if (a === 'clear') {
        prefs.wp = { type: '', value: '' };
        prefs.rot = false;
        savePrefs();
        paint();
        renderPanel();
        msg('已恢复站点默认背景');
      } else if (a === 'reset') {
        prefs.order = [];
        savePrefs();
        location.reload();
      }
    });

    panel.addEventListener('change', function (e) {
      if (e.target && e.target.id === 'dproRot') {
        prefs.rot = !!e.target.checked;
        savePrefs();
        paint();
        msg(prefs.rot ? '每天按日期换一张预设' : '已关掉每日轮换');
      }
    });
  }

  function renderPanel() {
    if (!panel) return;
    var box = panel.querySelector('.dpro-box');
    if (box) box.innerHTML = panelHTML();
  }

  function setWp(type, value) {
    prefs.wp = { type: type, value: value };
    pushRecent(type, value);
    savePrefs();
    paint();
    renderPanel();
    msg(type === 'local' ? '背景已换（只存本机）' : '背景已换（会同步到账号）');
  }

  function handleFile(file) {
    if (!file) return;
    if (!/^image\//.test(file.type)) return msg('只能选图片');
    var fr = new FileReader();
    fr.onload = function () {
      var img = new Image();
      img.onload = function () {
        var max = 1600;
        var s = Math.min(1, max / Math.max(img.width, img.height));
        var cv = document.createElement('canvas');
        cv.width = Math.round(img.width * s);
        cv.height = Math.round(img.height * s);
        cv.getContext('2d').drawImage(img, 0, 0, cv.width, cv.height);
        var out = '';
        try { out = cv.toDataURL('image/webp', 0.82); } catch (e) {}
        if (!out || out.indexOf('data:image') !== 0) out = cv.toDataURL('image/jpeg', 0.82);
        if (out.length > 1.6e6) out = cv.toDataURL('image/jpeg', 0.62);
        try {
          localStorage.setItem(IK, out);
        } catch (e) {
          return msg('这张图压缩后还是太大，本机存不下，换张小点的或改用图片直链');
        }
        setWp('local', 'local');
      };
      img.onerror = function () { msg('这张图读不出来'); };
      img.src = fr.result;
    };
    fr.readAsDataURL(file);
  }

  function addEntry() {
    var card = document.querySelector('.dash-card[data-id="appearance"]');
    if (!card || document.getElementById('dproEntry')) return;
    var b = document.createElement('button');
    b.id = 'dproEntry';
    b.type = 'button';
    b.className = 'dpro-entry';
    b.textContent = '背景与布局 ›';
    b.addEventListener('click', openPanel);
    card.appendChild(b);
  }

  /* ---------- 样式 ---------- */
  function css() {
    if (document.getElementById('dproStyle')) return;
    var st = document.createElement('style');
    st.id = 'dproStyle';
    st.textContent = [
      '.fav-ico{width:22px;height:22px;object-fit:contain;border-radius:4px}',
      '.fav-emo{font-size:18px;line-height:1}',
      '.dpro-tag{font-style:normal;font-size:10px;padding:1px 5px;margin-left:6px;border-radius:6px;background:rgba(128,128,128,.18);vertical-align:1px}',
      '.dpro-age{font-style:normal;font-size:10.5px;margin-left:5px;opacity:.6}',
      '.dpro-cd-name{display:inline-flex;align-items:center;min-width:0}',
      '.dpro-del{margin-left:8px;border:0;background:none;color:inherit;opacity:0;cursor:pointer;font-size:13px}',
      '.cd-item:hover .dpro-del{opacity:.5}',
      '.dpro-del:hover{opacity:1}',
      '.dpro-sel{width:100%;padding:10px;margin-bottom:10px;border:1px solid rgba(128,128,128,.3);border-radius:8px;background:transparent;color:inherit;font:inherit}',
      '.dpro-entry{margin-top:12px;width:100%;min-height:40px;border-radius:11px;border:1px dashed rgba(128,128,128,.35);background:transparent;color:inherit;font:inherit;font-size:13px;cursor:pointer}',
      '.dpro-entry:hover{border-color:#e0a526}',
      '.dpro-dragging{opacity:.45}',
      '.dpro-mask{position:fixed;inset:0;z-index:320;background:rgba(8,10,18,.45);display:flex;align-items:center;justify-content:center;padding:16px}',
      '.dpro-box{width:100%;max-width:560px;max-height:86vh;overflow:auto;border-radius:18px;padding:20px 20px 16px;background:var(--card,#fff);color:var(--ink,#222);border:1px solid var(--line,rgba(128,128,128,.22));box-shadow:0 20px 60px rgba(0,0,0,.2)}',
      '.dpro-head{display:flex;justify-content:space-between;align-items:center;margin-bottom:6px}',
      '.dpro-head b{font-size:15px}',
      '.dpro-x{border:0;background:none;color:inherit;font-size:20px;line-height:1;cursor:pointer;opacity:.6}',
      '.dpro-sec{margin-top:16px}',
      '.dpro-sec h5{font-size:12px;font-weight:600;opacity:.6;margin:0 0 8px}',
      '.dpro-grid{display:grid;grid-template-columns:repeat(5,1fr);gap:8px}',
      '.dpro-thumb{aspect-ratio:1/1;border-radius:10px;border:1px solid rgba(128,128,128,.25);cursor:pointer;background-size:cover;background-position:center}',
      '.dpro-thumb:hover{border-color:#e0a526}',
      '.dpro-row{display:flex;gap:8px;margin-top:8px}',
      '.dpro-row input{flex:1;min-width:0;padding:9px 12px;border-radius:9px;border:1px solid rgba(128,128,128,.3);background:transparent;color:inherit;font:inherit;font-size:13px}',
      '.dpro-btn{border:1px solid rgba(128,128,128,.3);background:#e0a526;color:#1a1a2e;border-radius:9px;padding:0 14px;min-height:38px;font:inherit;font-size:13px;font-weight:600;cursor:pointer}',
      '.dpro-btn.ghost{background:transparent;color:inherit;font-weight:500}',
      '.dpro-dim{font-size:11.5px;opacity:.55;margin-top:8px;line-height:1.6}',
      '.dpro-switch{display:flex;align-items:center;gap:10px;cursor:pointer}',
      '.dpro-switch input{display:none}',
      '.dpro-switch span{width:40px;height:22px;border-radius:99px;background:rgba(128,128,128,.3);position:relative;flex:0 0 40px;transition:.2s}',
      '.dpro-switch span::after{content:"";position:absolute;top:2px;left:2px;width:18px;height:18px;border-radius:50%;background:#fff;transition:.2s}',
      '.dpro-switch input:checked + span{background:#e0a526}',
      '.dpro-switch input:checked + span::after{transform:translateX(18px)}',
      '.dpro-switch em{font-style:normal;font-size:12px;opacity:.6}',
      '.dpro-chips{display:flex;flex-wrap:wrap;gap:6px}',
      '.dpro-chip{border:1px solid rgba(128,128,128,.3);background:transparent;color:inherit;border-radius:99px;padding:5px 11px;font:inherit;font-size:12px;cursor:pointer}',
      '.dpro-chip.is-off{text-decoration:line-through;opacity:.5}',
      '.dpro-msg{min-height:16px;margin-top:10px;font-size:12px;color:#b26a00}'
    ].join('\n');
    document.head.appendChild(st);
  }

  /* ---------- 启动 ---------- */
  function boot() {
    css();
    applyOrder();
    applyHidden();
    addEntry();
    initDrag();
    paint();
    renderCds();
    window.dashRenderBms();
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();

  /* 主题切换时背景遮罩要跟着变 */
  if (window.MutationObserver && document.body) {
    new MutationObserver(paint).observe(document.body, { attributes: true, attributeFilter: ['class'] });
  }

  /* 云端拉下来的新设置 */
  document.addEventListener('dashprefschanged', function () {
    prefs = loadPrefs();
    applyOrder();
    applyHidden();
    paint();
    if (panel) renderPanel();
  });
})();
