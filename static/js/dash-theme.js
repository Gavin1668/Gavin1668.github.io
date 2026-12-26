/* 个人工作台 · 外观对齐层（只注入 CSS，不改任何 DOM 结构 / 不动已有脚本逻辑）
   目的：
     1) 把站里原来的紫色图标瓦片、紫药丸分组，换成「浅瓦片 + 真 favicon + 大圆角」
     2) 卡片、输入框、面板统一一套明暗两套 token，深色下层次拉开
     3) 壁纸开着时，深色模式自动压一点亮度，字看得清
   依赖：dash-wall.js / dash-hub.js 在它之前加载（只覆盖它们的颜色，不覆盖尺寸变量）。 */
(function () {
  'use strict';

  var page = document.querySelector('.dashboard-page');
  if (!page) return;
  if (document.getElementById('dashThemeCss')) return;

  var css = [
    /* ---------- 亮色 token（默认） ---------- */
    ':root{',
    '  --dt-ink:#1f2430;--dt-muted:#77808f;--dt-faint:#9aa3b2;',
    '  --dt-card:#ffffff;--dt-card-bd:rgba(17,24,39,.06);',
    '  --dt-shadow:0 1px 2px rgba(16,24,40,.04),0 10px 28px -14px rgba(16,24,40,.16);',
    '  --dt-tile:rgba(255,255,255,.92);--dt-tile-bd:rgba(17,24,39,.07);',
    '  --dt-chip:rgba(17,24,39,.05);--dt-chip-on:#ffffff;--dt-chip-on-bd:rgba(17,24,39,.06);',
    '  --dt-field:rgba(17,24,39,.03);--dt-field-bd:rgba(17,24,39,.08);',
    '  --dt-hover:rgba(17,24,39,.04);',
    '}',
    /* ---------- 暗色 token ---------- */
    'body.dark{',
    '  --dt-ink:#e6e8ef;--dt-muted:#9aa3b6;--dt-faint:#7d8698;',
    '  --dt-card:#1b1f2b;--dt-card-bd:rgba(255,255,255,.075);',
    '  --dt-shadow:0 1px 0 rgba(255,255,255,.03) inset,0 18px 40px -22px rgba(0,0,0,.9);',
    '  --dt-tile:rgba(255,255,255,.1);--dt-tile-bd:rgba(255,255,255,.12);',
    '  --dt-chip:rgba(255,255,255,.06);--dt-chip-on:rgba(255,255,255,.12);--dt-chip-on-bd:rgba(255,255,255,.14);',
    '  --dt-field:rgba(255,255,255,.05);--dt-field-bd:rgba(255,255,255,.12);',
    '  --dt-hover:rgba(255,255,255,.07);',
    '}',

    /* ---------- 卡片 ---------- */
    '.dashboard-page .dash-card{background:var(--dt-card)!important;border:1px solid var(--dt-card-bd)!important;border-radius:18px!important;box-shadow:var(--dt-shadow)!important;color:var(--dt-ink)}',
    '.dashboard-page .dash-card h3{color:var(--dt-muted)!important;font-size:12.5px!important;font-weight:600!important;letter-spacing:.02em}',
    '.dashboard-page .dash-card .close-btn{color:var(--dt-faint)!important;opacity:.7}',

    /* ---------- 搜索框 ---------- */
    '.dashboard-page .dash-search input,.dashboard-page #dashSearch{background:var(--dt-card)!important;border:1px solid var(--dt-card-bd)!important;box-shadow:var(--dt-shadow)!important;color:var(--dt-ink)!important}',
    '.dashboard-page .dash-search input::placeholder{color:var(--dt-faint)!important}',

    /* ---------- 图标瓦片：去紫，浅瓦片 + 真 favicon ---------- */
    '.dashboard-page #dashBmGrid .bm-item .favicon{background:var(--dt-tile)!important;border:1px solid var(--dt-tile-bd)!important;box-shadow:none!important;transition:transform .14s ease,box-shadow .14s ease}',
    '.dashboard-page #dashBmGrid .bm-item .favicon img{width:56%!important;height:56%!important}',
    '.dashboard-page #dashBmGrid .bm-item:hover .favicon{transform:translateY(-2px);box-shadow:0 8px 18px -10px rgba(16,24,40,.45)!important}',
    '.dashboard-page #dashBmGrid .bm-item a{color:var(--dt-ink)!important;font-size:11.5px!important}',

    /* ---------- 分组标签：紫药丸 → 中性胶囊 ---------- */
    '.dashboard-page .bm-tab{background:transparent!important;color:var(--dt-muted)!important;border:1px solid transparent!important;box-shadow:none!important;font-size:12px!important}',
    '.dashboard-page .bm-tab:hover{background:var(--dt-chip)!important}',
    '.dashboard-page .bm-tab.active{background:var(--dt-chip-on)!important;color:var(--dt-ink)!important;border-color:var(--dt-chip-on-bd)!important;box-shadow:0 1px 2px rgba(16,24,40,.06)!important}',

    /* ---------- 输入类 ---------- */
    '.dashboard-page .hub-note,.dashboard-page .hub-todo-add input{background:var(--dt-field)!important;border:1px solid var(--dt-field-bd)!important;color:var(--dt-ink)!important}',
    '.dashboard-page .hub-todo-add button{background:var(--dt-field)!important;border:1px solid var(--dt-field-bd)!important;color:var(--dt-ink)!important}',
    '.dashboard-page .hub-todo li span{color:var(--dt-ink)}',
    '.dashboard-page .hub-ft{color:var(--dt-faint)!important;opacity:1!important}',
    '.dashboard-page .hub-hot li a{color:var(--dt-ink)!important}',
    '.dashboard-page .hub-pager button.on{background:var(--dt-chip-on)!important;color:var(--dt-ink)!important;border:1px solid var(--dt-chip-on-bd)}',

    /* ---------- Dock：跟主题一致 ---------- */
    'body:not(.dark) #dashDock{background:rgba(255,255,255,.78)!important;border-color:rgba(17,24,39,.06)!important;box-shadow:0 10px 30px -14px rgba(16,24,40,.35)!important}',
    'body.dark #dashDock{background:rgba(27,31,43,.78)!important;border-color:rgba(255,255,255,.09)!important;box-shadow:0 14px 34px -18px rgba(0,0,0,.9)!important}',
    '#dashDock .hub-dock-item{background-color:var(--dt-tile)!important;border:1px solid var(--dt-tile-bd)!important}',
    '#dashDock .hub-dock-tip{color:var(--dt-faint)!important}',

    /* ---------- 面板（设置 / 壁纸库）与长按菜单 ---------- */
    '.hub-box,.dwall-box{background:var(--dt-card)!important;color:var(--dt-ink)!important;border:1px solid var(--dt-card-bd)!important;box-shadow:0 30px 80px -30px rgba(0,0,0,.55)!important}',
    '.hub-box h4,.dwall-box h4{color:var(--dt-ink)!important}',
    '.hub-box .hub-body,.dwall-box{font-size:13px}',
    '.hub-tmenu{background:var(--dt-card)!important;color:var(--dt-ink)!important;border-color:var(--dt-card-bd)!important;box-shadow:0 16px 40px -18px rgba(0,0,0,.5)!important}',
    '.hub-tmenu button:active{background:var(--dt-hover)!important}',

    /* ---------- 壁纸开着时：深色压亮度，浅色提一点对比 ---------- */
    'body.dark.dwall-on #dwallLayer{filter:brightness(.82) saturate(.92)}',
    'body.dark.dwall-on .dash-card{background:rgba(27,31,43,.9)!important}',
    'body:not(.dark).dwall-on .dash-card{background:rgba(255,255,255,.9)!important}',

    /* ---------- 选中态：不要金黄，统一成蓝 ---------- */
    '.dashboard-page .th-opt.on{background:rgba(59,130,246,.12)!important;border-color:#3b82f6!important;color:#1d4ed8!important}',
    'body.dark .dashboard-page .th-opt.on{background:rgba(96,165,250,.18)!important;border-color:#60a5fa!important;color:#c7ddff!important}',
    '.dashboard-page .th-opt.on::after{color:#3b82f6}',
    'body.dark .dashboard-page .th-opt.on::after{color:#60a5fa}',

    /* ---------- 分组标签的删除叉：默认藏起来，hover 才露 ---------- */
    '.dashboard-page .bm-tab .del-group{opacity:0;transition:opacity .12s;margin-left:4px;font-size:13px;color:var(--dt-faint)!important}',
    '.dashboard-page .bm-tab:hover .del-group{opacity:.75}',
    '.dashboard-page .bm-tab .del-group:hover{opacity:1;color:#e5534b!important}',

    /* ---------- 外观卡里的入口按钮：站里没写样式，浏览器默认灰底在深色下发白 ---------- */
    '.dashboard-page .dash-card .dwall-entry{display:flex!important;align-items:center!important;justify-content:space-between!important;width:100%!important;box-sizing:border-box!important;gap:8px;padding:10px 12px!important;margin:2px 0!important;background:var(--dt-field)!important;border:1px solid var(--dt-field-bd)!important;border-radius:12px!important;color:var(--dt-ink)!important;font-size:13px!important;font-family:inherit!important;text-align:left!important;cursor:pointer}',
    '.dashboard-page .dash-card .dwall-entry:hover{background:var(--dt-hover)!important}',

    /* ---------- 「背景与布局」面板（.dpro-*）：原来写死深色，浅色下是深色弹窗 ---------- */
    '.dpro-mask{background:rgba(15,17,23,.32)!important}',
    'body.dark .dpro-mask{background:rgba(4,6,12,.62)!important}',
    '.dpro-box{background:var(--dt-card)!important;color:var(--dt-ink)!important;border:1px solid var(--dt-card-bd)!important;border-radius:18px!important;box-shadow:0 30px 80px -30px rgba(0,0,0,.45)!important}',
    '.dpro-head b{color:var(--dt-ink)!important}',
    '.dpro-x{color:var(--dt-muted)!important}',
    '.dpro-x:hover{background:var(--dt-hover)!important;color:var(--dt-ink)!important}',
    '.dpro-sec h5{color:var(--dt-muted)!important;font-weight:600!important}',
    '.dpro-thumb{border-radius:10px!important;border:1px solid var(--dt-tile-bd)!important}',
    '.dpro-btn{background:#3b82f6!important;color:#fff!important;border:1px solid transparent!important;border-radius:10px!important}',
    '.dpro-btn.ghost{background:var(--dt-field)!important;color:var(--dt-ink)!important;border:1px solid var(--dt-field-bd)!important}',
    '.dpro-row,.dpro-row label,.dpro-switch{color:var(--dt-ink)!important}',
    '.dpro-dim{color:var(--dt-faint)!important}',
    '.dpro-sec,.dpro-grid{color:var(--dt-ink)!important}',

    /* ---------- 收一下站里固定的紫，日历/天气/AI 按钮统一到中性强调色 ---------- */
    '.dashboard-page .dash-card button[style*="#667eea"],.dashboard-page .dash-card .btn-primary{background:#3b82f6!important}',

    /* ---------- 拿不到 favicon 时的首字母兜底 ---------- */
    '.dashboard-page #dashBmGrid .bm-item .favicon .dt-letter{font-size:20px;font-weight:600;color:var(--dt-muted);line-height:1}',
  ].join('\n');

  var s = document.createElement('style');
  s.id = 'dashThemeCss';
  s.textContent = css;
  document.head.appendChild(s);

  /* ---------- favicon 拿不到时补一个首字母，避免出现空瓦片 ---------- */
  function fixIcons() {
    var items = document.querySelectorAll('#dashBmGrid .bm-item');
    for (var i = 0; i < items.length; i++) {
      var it = items[i];
      var fav = it.querySelector('.favicon');
      if (!fav) continue;
      var img = fav.querySelector('img');
      if (img && !img.getAttribute('data-dt-bound')) {
        img.setAttribute('data-dt-bound', '1');
        img.addEventListener('error', function () { fixIcons(); });
      }
      var broken = !img || (img.complete && img.naturalWidth === 0);
      if (broken) {
        if (img) img.style.display = 'none';
        if (!fav.querySelector('.dt-letter')) {
          var a = it.querySelector('a');
          var txt = ((a && a.textContent) || it.textContent || '').trim();
          var sp = document.createElement('span');
          sp.className = 'dt-letter';
          var m = txt.match(/[\u4e00-\u9fa5a-zA-Z0-9]/);
          sp.textContent = m ? m[0].toUpperCase() : '·';
          fav.appendChild(sp);
        }
      }
    }
  }
  function hookIcons() {
    fixIcons();
    var grid = document.getElementById('dashBmGrid');
    if (!grid || grid.getAttribute('data-dt-obs')) return;
    grid.setAttribute('data-dt-obs', '1');
    var t = null;
    new MutationObserver(function () {
      clearTimeout(t);
      t = setTimeout(fixIcons, 120);
    }).observe(grid, { childList: true, subtree: true });
  }
  hookIcons();
  window.addEventListener('load', hookIcons);
})();
