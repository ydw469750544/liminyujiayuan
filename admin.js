/* ============================================================
   立民渔家院 · 老板设置页
   作用：点选满房日期 → 生成 data.js 里 fullDates 的代码
   ============================================================ */

const $ = (id) => document.getElementById(id);

// 从当前 data.js 读出已满日期，作为初始状态
const selected = new Set(FULL_SET);
const DAYS = 60;
const OK_KEY = 'lm_admin_ok';

function init() {
  if (sessionStorage.getItem(OK_KEY) === '1') {
    openPanel();
  } else {
    $('gate').hidden = false;
    $('panel').hidden = true;
    $('pwBtn').addEventListener('click', tryPass);
    $('pw').addEventListener('keydown', e => { if (e.key === 'Enter') tryPass(); });
    $('pw').focus();
  }
}

function tryPass() {
  const v = $('pw').value.trim();
  if (v === String(CONFIG.adminPass)) {
    $('pwErr').hidden = true;
    sessionStorage.setItem(OK_KEY, '1');
    openPanel();
  } else {
    $('pwErr').hidden = false;
    $('pw').value = '';
    $('pw').focus();
  }
}

function openPanel() {
  $('gate').hidden = true;
  $('panel').hidden = false;
  renderCal();
  renderCode();
  $('copyBtn').addEventListener('click', copyCode);
}

function renderCal() {
  const today = new Date();
  const start = new Date(today.getFullYear(), today.getMonth(), today.getDate());
  const dowNames = ['日', '一', '二', '三', '四', '五', '六'];

  let html = dowNames.map(d => `<div class="dow">${d}</div>`).join('');
  const offset = start.getDay();
  for (let i = 0; i < offset; i++) html += `<div class="cell empty"></div>`;

  for (let i = 0; i < DAYS; i++) {
    const d = new Date(start);
    d.setDate(d.getDate() + i);
    const ds = toStr(d);
    const wk = isWeekend(ds);
    const on = selected.has(ds);
    const isToday = i === 0;

    let cls = 'cell';
    if (wk) cls += ' wk';
    if (on) cls += ' on';

    let label = '';
    if (on) label = '已满';
    else if (isToday) label = '今天';
    else if (wk) label = '周末';

    html += `<div class="${cls}" data-d="${ds}">
      <span class="d">${d.getDate()}</span>
      <span class="r">${label}</span>
    </div>`;
  }

  const cal = $('cal');
  cal.innerHTML = html;
  cal.querySelectorAll('[data-d]').forEach(el => {
    el.addEventListener('click', () => {
      const ds = el.dataset.d;
      if (selected.has(ds)) selected.delete(ds);
      else selected.add(ds);
      renderCal();
      renderCode();
    });
  });

  $('count').textContent = selected.size
    ? `已选 ${selected.size} 天满房`
    : '还没选，等于全部日期都在接单';
}

// 把连续日期压成 '2026-10-01..2026-10-03'
function compress(dates) {
  const arr = Array.from(dates).sort();
  const out = [];
  let start = null, prev = null;

  arr.forEach(d => {
    if (start === null) { start = d; prev = d; return; }
    if (addDays(prev, 1) === d) { prev = d; return; }
    out.push(start === prev ? start : start + '..' + prev);
    start = d; prev = d;
  });
  if (start !== null) out.push(start === prev ? start : start + '..' + prev);
  return out;
}

function renderCode() {
  const parts = compress(selected);
  const body = parts.length
    ? parts.map(p => `    '${p}'`).join(',\n')
    : '';
  $('code').textContent = `  fullDates: [\n${body}${body ? '\n' : ''}  ]`;
}

function copyCode() {
  const text = $('code').textContent;
  const btn = $('copyBtn');
  const idle = '复制代码';
  const done = () => {
    btn.textContent = '已复制，去粘贴';
    setTimeout(() => { btn.textContent = idle; }, 2000);
  };

  if (navigator.clipboard && window.isSecureContext) {
    navigator.clipboard.writeText(text).then(done).catch(fallback);
  } else {
    fallback();
  }

  function fallback() {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    try { document.execCommand('copy'); done(); }
    catch (e) { alert('复制不了，请长按代码手动全选复制'); }
    document.body.removeChild(ta);
  }
}

init();
