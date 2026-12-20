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
  $('saveBtn').addEventListener('click', saveToSite);
  $('saveToken').addEventListener('click', saveToken);
  $('ghToken').addEventListener('keydown', e => { if (e.key === 'Enter') saveToken(); });
  showTokenState();
  initMailTest();
}

/* ---------- 邮件通知自检 ---------- */
function initMailTest() {
  const m = String(CONFIG.formEndpoint || '').match(/ajax\/([^/?#]+)/);
  const addr = $('mailAddr');
  if (addr) addr.textContent = m ? decodeURIComponent(m[1]) : '（还没填邮箱）';

  const btn = $('testMail');
  if (!btn) return;
  btn.addEventListener('click', async () => {
    if (!CONFIG.formEndpoint) {
      setMailMsg('还没配置邮箱，先在 data.js 里填 formEndpoint。', 'err');
      return;
    }
    btn.disabled = true;
    btn.textContent = '正在发…';
    setMailMsg('正在发，请稍等…', 'busy');
    try {
      const r = await fetch(CONFIG.formEndpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Accept': 'application/json' },
        body: JSON.stringify({
          _subject: '测试：立民渔家院订单通知',
          类型: '这是老板在后台点的测试邮件',
          时间: new Date().toLocaleString('zh-CN')
        })
      });
      const t = await r.text();
      let data = {};
      try { data = JSON.parse(t); } catch (e) {}
      const ok = String(data.success).toLowerCase() === 'true';
      if (ok) {
        setMailMsg('发送成功，去收件箱（和垃圾邮件）看看，应该有一封「测试：立民渔家院订单通知」。', 'ok');
      } else {
        const msg = String(data.message || t || '').slice(0, 300);
        const needActivate = /activat/i.test(msg);
        const tooFast = /(too many|wait|limit|slow|recent|again)/i.test(msg);
        setMailMsg(
          needActivate
            ? '还没激活：FormSubmit 已经往这个邮箱发了激活邮件，去收件箱（含垃圾邮件）找到它，点里面的 <b>Activate Form</b>，再回来点一次这个按钮。'
            : tooFast
              ? '邮箱服务说刚才发得太频繁，等 1 分钟再点一次。'
              : '发送失败：' + (msg || '未知原因，等一会儿再试。'),
          'err'
        );
      }
    } catch (e) {
      setMailMsg('连不上邮件服务（' + String(e.message || e).slice(0, 80) + '），检查网络后再试。', 'err');
    } finally {
      btn.disabled = false;
      btn.textContent = '发一封测试邮件';
    }
  });
}

function setMailMsg(html, kind) {
  const el = $('mailMsg');
  if (!el) return;
  el.className = 'ghmsg' + (kind ? ' ' + kind : '');
  el.innerHTML = html;
}

/* ---------- 一键保存到 GitHub ---------- */
const REPO = 'ydw469750544/liminyujiayuan';
const BRANCH = 'main';
const FILE = 'data.js';
const TOKEN_KEY = 'lm_gh_token';

function getToken() {
  try { return localStorage.getItem(TOKEN_KEY) || ''; } catch (e) { return ''; }
}

function showTokenState() {
  const has = !!getToken();
  $('tokenState').textContent = has
    ? '令牌已保存，可以直接用「保存到网站」了。想换新令牌就在上面粘一个再保存。'
    : '还没填令牌，填一次就能一键保存。';
  $('tokenBox').open = !has;
  $('saveBtn').textContent = has ? '保存到网站（自动）' : '先填一次令牌，之后就能一键保存';
}

function saveToken() {
  const v = $('ghToken').value.trim();
  if (!/^(ghp_|github_pat_)/.test(v) || v.length < 20) {
    setMsg('这不像 GitHub 令牌，应该以 ghp_ 或 github_pat_ 开头，长约 40 位。', 'err');
    return;
  }
  try {
    localStorage.setItem(TOKEN_KEY, v);
    $('ghToken').value = '';
    setMsg('令牌已保存，以后点「保存到网站」就行。', 'ok');
    showTokenState();
  } catch (e) {
    setMsg('这台浏览器不让保存，可能是无痕模式。请换普通模式再试。', 'err');
  }
}

function setMsg(html, kind) {
  const el = $('ghMsg');
  el.className = 'ghmsg' + (kind ? ' ' + kind : '');
  el.innerHTML = html;
}

function b64encode(str) {
  const bytes = new TextEncoder().encode(str);
  let bin = '';
  for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
  return btoa(bin);
}

function b64decode(b64) {
  const bin = atob(String(b64).replace(/\s/g, ''));
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return new TextDecoder().decode(bytes);
}

// 把 data.js 里的 fullDates 段落换成当前选中的日期
function replaceFullDates(text) {
  const re = /[ \t]*fullDates: \[[\s\S]*?\n[ \t]*\]/;
  if (!re.test(text)) throw new Error('NOT_FOUND');
  return text.replace(re, renderCodeText());
}

async function saveToSite() {
  const token = getToken();
  if (!token) {
    $('tokenBox').open = true;
    setMsg('先在上面填一次 GitHub 令牌，填完就能一键保存了。', 'err');
    $('ghToken').focus();
    return;
  }

  const btn = $('saveBtn');
  const idle = '保存到网站（自动）';
  btn.disabled = true;
  btn.textContent = '正在保存…';
  setMsg('正在保存，请稍等…', 'busy');

  const api = `https://api.github.com/repos/${REPO}/contents/${FILE}`;
  const headers = {
    'Authorization': 'Bearer ' + token,
    'Accept': 'application/vnd.github+json',
    'Content-Type': 'application/json'
  };

  try {
    for (let attempt = 0; attempt < 2; attempt++) {
      const g = await fetch(`${api}?ref=${BRANCH}&t=${Date.now()}`, { headers, cache: 'no-store' });
      if (g.status === 401) throw new Error('TOKEN_BAD');
      if (g.status === 404) throw new Error('NO_REPO');
      if (!g.ok) throw new Error('GET_' + g.status);

      const info = await g.json();
      const oldText = b64decode(info.content);
      const newText = replaceFullDates(oldText);
      if (newText === oldText) {
        setMsg('网站上已经是这些日期了，不用重复保存。', 'ok');
        return;
      }

      const nights = selected.size;
      const msg = nights
        ? `标满房：共 ${nights} 天（${compress(selected).join('、')}）`
        : '标满房：清空，全部日期恢复接单';

      const p = await fetch(api, {
        method: 'PUT',
        headers,
        body: JSON.stringify({
          message: msg,
          content: b64encode(newText),
          sha: info.sha,
          branch: BRANCH
        })
      });

      if (p.status === 409 && attempt === 0) continue; // 别人刚改过，重读一次再试
      if (p.status === 401) throw new Error('TOKEN_BAD');
      if (p.status === 403 || p.status === 404) throw new Error('NO_PERM');
      if (!p.ok) throw new Error('PUT_' + p.status);

      const done = await p.json();
      const url = done.commit && done.commit.html_url ? done.commit.html_url : '';
      setMsg(
        (nights ? `已保存：${nights} 天标为满房。` : '已保存：满房日期已清空。') +
        '约 1 分钟后网站生效（顾客刷新就能看到）。' +
        (url ? ` <a href="${url}" target="_blank" rel="noopener">看这次修改记录</a>` : ''),
        'ok'
      );
      return;
    }
    setMsg('保存失败：网站文件正好被别人改了，请再点一次。', 'err');
  } catch (e) {
    const m = String(e && e.message || e);
    let text = '保存失败：' + m;
    if (m === 'TOKEN_BAD') text = '令牌无效或已过期。去 GitHub 重新生成一个，粘到上面再保存。';
    else if (m === 'NO_REPO' || m === 'NO_PERM') text = '这个令牌没有改这个仓库的权限。生成令牌时要把 <b>repo</b> 勾上。';
    else if (m === 'NOT_FOUND') text = '网站上没找到 fullDates 这一段，可能被改坏了。先用下面的备用办法看一眼 data.js。';
    else if (m.indexOf('GET_') === 0 || m.indexOf('PUT_') === 0) text = 'GitHub 那边拒绝了（' + m + '）。等一会儿再试，或用下面的备用办法。';
    else if (m.indexOf('Failed to fetch') > -1 || m.indexOf('NetworkError') > -1) text = '连不上 GitHub，检查一下手机网络，再点一次。';
    setMsg(text, 'err');
  } finally {
    btn.disabled = false;
    btn.textContent = idle;
  }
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

function renderCodeText() {
  const parts = compress(selected);
  const body = parts.length
    ? parts.map(p => `    '${p}'`).join(',\n')
    : '';
  return `  fullDates: [\n${body}${body ? '\n' : ''}  ]`;
}

function renderCode() {
  $('code').textContent = renderCodeText();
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
