/* 提示词库前端：零依赖，数据按分类懒加载 */
(function () {
  'use strict';

  var I = window.PI;
  var grid = document.getElementById('grid');
  var chipsEl = document.getElementById('chips');
  var qEl = document.getElementById('q');
  var countEl = document.getElementById('count');
  var moreBtn = document.getElementById('moreBtn');
  var scopeBtn = document.getElementById('scopeBtn');
  var randBtn = document.getElementById('randBtn');
  var toastEl = document.getElementById('toast');

  if (!I || !I.items) {
    grid.innerHTML = '<p class="empty">数据没有加载出来，刷新一下试试；如果一直这样，可能是构建时的抽取步骤失败了。</p>';
    return;
  }

  var PAGE = 36;
  var state = { q: '', cat: 'all', scope: 'title', shown: PAGE };
  var chunks = {};        // 已加载的分类正文
  var loading = {};       // 正在加载的分类
  var allLoading = false;

  var CAT_ZH = {};
  I.cats.forEach(function (c) { CAT_ZH[c[0]] = c[1]; });

  document.getElementById('total').textContent = I.total;
  document.getElementById('updated').textContent = '数据日期 ' + I.updated;
  document.getElementById('stamp').textContent = I.updated;

  /* ---------- 数据加载 ---------- */
  function loadChunk(cat) {
    if (chunks[cat]) return Promise.resolve(chunks[cat]);
    if (loading[cat]) return loading[cat];
    loading[cat] = new Promise(function (resolve, reject) {
      var s = document.createElement('script');
      s.src = 'data/cat-' + cat + '.js';
      s.async = true;
      s.onload = function () {
        chunks[cat] = (window.PT && window.PT[cat]) || {};
        resolve(chunks[cat]);
      };
      s.onerror = function () { reject(new Error('cat-' + cat + '.js 加载失败')); };
      document.head.appendChild(s);
    });
    return loading[cat];
  }

  function loadAll() {
    if (allLoading) return allLoading;
    allLoading = Promise.all(I.cats.map(function (c) { return loadChunk(c[0]); }))
      .catch(function (e) { toast('有分类没加载成功：' + e.message); });
    return allLoading;
  }

  /* ---------- 渲染 ---------- */
  function renderChips() {
    var html = '<button class="chip" type="button" data-cat="all" aria-pressed="' + (state.cat === 'all') + '">全部 <b>' + I.total + '</b></button>';
    I.cats.forEach(function (c) {
      html += '<button class="chip" type="button" data-cat="' + c[0] + '" aria-pressed="' + (state.cat === c[0]) + '">' +
        c[1] + ' <b>' + c[2] + '</b></button>';
    });
    chipsEl.innerHTML = html;
  }

  function match(it) {
    if (state.cat !== 'all' && it.c !== state.cat) return false;
    var q = state.q;
    if (!q) return true;
    var hay = it.t + ' ' + (it.g || []).join(' ') + ' ' + (it.s || []).join(' ');
    if (hay.toLowerCase().indexOf(q) > -1) return true;
    if (state.scope === 'all' && chunks[it.c]) {
      var body = chunks[it.c][it.i];
      return !!body && body.toLowerCase().indexOf(q) > -1;
    }
    return false;
  }

  function esc(s) {
    return String(s).replace(/[&<>"]/g, function (m) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[m];
    });
  }

  function cardHTML(it) {
    var tags = (it.g || []).slice(0, 2).map(function (t) { return '<span class="tag">' + esc(t) + '</span>'; }).join('') +
      (it.s || []).slice(0, 2).map(function (t) { return '<span class="tag s">' + esc(t) + '</span>'; }).join('');
    // 原帖只接受 http(s)：上游数据是别人开的 PR，别让 javascript: 之类的链接漏进来
    var safeUrl = /^https?:\/\//i.test(String(it.u || '')) ? it.u : '';
    var src = safeUrl
      ? '<a class="ghost" href="' + esc(safeUrl) + '" target="_blank" rel="noopener nofollow">原帖' +
        (it.b ? ' ' + esc(it.b) : '') + '</a>'
      : '<span class="ghost">无原帖</span>';
    return '<article class="card" data-i="' + it.i + '" data-c="' + it.c + '">' +
      '<div class="card-top"><span class="cat">' + esc(CAT_ZH[it.c] || it.c) + '</span>' +
      '<span class="len">' + it.n.toLocaleString('en-US') + ' 字符</span></div>' +
      '<h3>' + esc(it.t) + '</h3>' +
      '<div class="tags">' + tags + '</div>' +
      '<div class="acts">' +
      '<button type="button" class="open" aria-expanded="false">看提示词</button>' +
      '<button type="button" class="copy">复制</button>' + src +
      '</div></article>';
  }

  function render() {
    var hit = I.items.filter(match);
    var slice = hit.slice(0, state.shown);
    grid.innerHTML = slice.length
      ? slice.map(cardHTML).join('')
      : '<p class="empty">没有匹配的条目。换个词，或者切到「全部」分类。</p>';

    countEl.textContent = state.q || state.cat !== 'all'
      ? '筛出 ' + hit.length + ' 条 / 共 ' + I.total + ' 条'
      : '共 ' + I.total + ' 条，按新的在前';

    moreBtn.hidden = hit.length <= state.shown;
    moreBtn.textContent = '加载更多（还剩 ' + Math.max(0, hit.length - state.shown) + ' 条）';
  }

  /* ---------- 交互 ---------- */
  function toast(msg) {
    toastEl.textContent = msg;
    toastEl.classList.add('on');
    clearTimeout(toast._t);
    toast._t = setTimeout(function () { toastEl.classList.remove('on'); }, 1800);
  }

  function legacyCopy(text) {
    return new Promise(function (resolve, reject) {
      var ta = document.createElement('textarea');
      ta.value = text;
      ta.setAttribute('readonly', '');
      ta.style.position = 'fixed';
      ta.style.top = '-9999px';
      document.body.appendChild(ta);
      ta.select();
      var ok = false;
      try { ok = document.execCommand('copy'); } catch (e) { ok = false; }
      document.body.removeChild(ta);
      ok ? resolve() : reject(new Error('浏览器拒绝写入剪贴板'));
    });
  }

  function copyText(text) {
    if (navigator.clipboard && window.isSecureContext) {
      return navigator.clipboard.writeText(text).catch(function () {
        return legacyCopy(text);      // 权限被拒时退回 execCommand
      });
    }
    return legacyCopy(text);
  }

  function getPrompt(card) {
    var id = card.dataset.i, cat = card.dataset.c;
    return loadChunk(cat).then(function (map) {
      var text = map[id];
      if (!text) throw new Error('这条正文没找到');
      return text;
    });
  }

  grid.addEventListener('click', function (e) {
    var card = e.target.closest('.card');
    if (!card) return;

    if (e.target.closest('button.open')) {
      var pre = card.querySelector('pre.prompt');
      var btn = card.querySelector('.open');
      if (pre) {
        pre.remove();
        card.classList.remove('is-open');
        btn.setAttribute('aria-expanded', 'false');
        btn.textContent = '看提示词';
        return;
      }
      btn.textContent = '展开中…';
      getPrompt(card).then(function (text) {
        var p = document.createElement('pre');
        p.className = 'prompt';
        p.tabIndex = 0;
        p.textContent = text;
        card.appendChild(p);
        card.classList.add('is-open');
        btn.setAttribute('aria-expanded', 'true');
        btn.textContent = '收起';
      }).catch(function (err) {
        btn.textContent = '看提示词';
        toast(err.message);
      });
      return;
    }

    if (e.target.closest('.copy')) {
      var b = e.target.closest('.copy');
      var old = b.textContent;
      b.textContent = '取中…';
      getPrompt(card).then(function (text) {
        return copyText(text).then(function () {
          b.textContent = '已复制';
          setTimeout(function () { b.textContent = old; }, 1400);
        });
      }).catch(function (err) {
        b.textContent = old;
        toast('复制失败：' + err.message);
      });
    }
  });

  chipsEl.addEventListener('click', function (e) {
    var chip = e.target.closest('.chip');
    if (!chip) return;
    state.cat = chip.dataset.cat;
    state.shown = PAGE;
    renderChips();
    render();
    window.scrollTo({ top: 0, behavior: 'smooth' });
  });

  var timer;
  qEl.addEventListener('input', function () {
    clearTimeout(timer);
    timer = setTimeout(function () {
      state.q = qEl.value.trim().toLowerCase();
      state.shown = PAGE;
      if (state.q && state.scope === 'all') {
        countEl.textContent = '正在拉全文索引…';
        loadAll().then(render);
      } else {
        render();
      }
    }, 160);
  });

  scopeBtn.addEventListener('click', function () {
    var on = state.scope !== 'all';
    state.scope = on ? 'all' : 'title';
    scopeBtn.setAttribute('aria-pressed', String(on));
    scopeBtn.textContent = on ? '已含正文' : '搜正文';
    if (on) {
      scopeBtn.textContent = '建索引…';
      scopeBtn.disabled = true;
      loadAll().then(function () {
        scopeBtn.disabled = false;
        scopeBtn.textContent = '已含正文';
        render();
      });
    } else {
      scopeBtn.textContent = '搜正文';
      render();
    }
  });

  moreBtn.addEventListener('click', function () {
    state.shown += PAGE;
    render();
  });

  randBtn.addEventListener('click', function () {
    var pool = I.items.filter(match);
    if (!pool.length) return toast('当前筛选下没有条目');
    var it = pool[Math.floor(Math.random() * pool.length)];
    state.cat = 'all';
    state.q = '';
    qEl.value = '';
    renderChips();
    state.shown = I.total;
    render();
    var card = grid.querySelector('.card[data-i="' + it.i + '"]');
    if (card) {
      card.scrollIntoView({ block: 'center', behavior: 'smooth' });
      card.querySelector('.open').click();
    }
  });

  document.addEventListener('keydown', function (e) {
    if (e.key === '/' && document.activeElement !== qEl) {
      e.preventDefault();
      qEl.focus();
    }
    if (e.key === 'Escape' && document.activeElement === qEl) qEl.blur();
  });

  /* 主题：跟随系统，按钮可手动切 */
  var themeBtn = document.getElementById('themeBtn');
  var saved = null;
  try { saved = localStorage.getItem('prompts-theme'); } catch (e) {}
  function applyTheme(dark) {
    document.body.classList.toggle('dark', dark);
    themeBtn.setAttribute('aria-pressed', String(dark));
  }
  applyTheme(saved ? saved === 'dark'
    : window.matchMedia('(prefers-color-scheme: dark)').matches);
  themeBtn.addEventListener('click', function () {
    var dark = !document.body.classList.contains('dark');
    applyTheme(dark);
    try { localStorage.setItem('prompts-theme', dark ? 'dark' : 'light'); } catch (e) {}
  });

  renderChips();
  render();
})();
