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
  initPriceForm();
  initInfoForm();
  initMailTest();
  initCloud();
}

/* ---------- 云端：满房与订单 ---------- */
async function initCloud() {
  renderOrders();

  if (!CLOUD_ON) return;

  // 云端模式不需要令牌，把那两块折叠收起来，省得老板犯迷糊
  const tb = $('tokenBox');
  if (tb) tb.hidden = true;
  const gb = $('guideBox');
  if (gb) gb.hidden = true;

  const before = selected.size;
  await loadCloud();

  if (CLOUD.error) {
    setMsg('云端没连上：' + CLOUD.error + '（满房先按本页的来，等会再点一次保存）', 'err');
    return;
  }

  if (CLOUD.full.size > 0) {
    selected.clear();
    CLOUD.full.forEach(d => selected.add(d));
    renderCal();
    renderCode();
  } else if (before > 0) {
    setMsg('云端还没有满房记录，页面上这 ' + before + ' 天，点一下「保存」就会同步上去。', 'ok');
  }
}

/* ---------- 改店铺信息 / 房型 ---------- */
function setQuoted(text, key, value) {
  const re = new RegExp("(" + key + ": )'[^']*'");
  if (!re.test(text)) throw new Error('NOT_FOUND_' + key);
  return text.replace(re, (m, a) => a + "'" + value + "'");
}

function setRoomType(text, key, s) {
  const anchor = "key: '" + key + "'";
  const i = text.indexOf(anchor);
  if (i < 0) throw new Error('NOT_FOUND_ROOMS');
  const head = text.slice(0, i);
  let seg = text.slice(i);

  seg = seg.replace(/(cap: )\d+/, (m, a) => a + s.cap);
  seg = seg.replace(/(bed: )'[^']*'/, (m, a) => a + "'" + s.bed + "'");

  const list = [];
  for (let n = s.from; n <= s.to; n++) list.push(String(n));
  const arr = 'rooms: [' + list.map(r => "'" + r + "'").join(', ') + ']';
  if (!/rooms: \[[\s\S]*?\]/.test(seg)) throw new Error('NOT_FOUND_ROOMS');
  seg = seg.replace(/rooms: \[[\s\S]*?\]/, arr);

  return head + seg;
}

function replaceSiteInfo(text, info) {
  let out = text;
  out = setQuoted(out, 'phone', info.phone);
  out = setQuoted(out, 'wechat', info.wechat);
  out = setQuoted(out, 'mealNote', info.mealNote);
  out = setQuoted(out, 'depositNote', info.depositNote);
  ['twin', 'quad'].forEach(k => { out = setRoomType(out, k, info.rooms[k]); });
  return out;
}

function updateRoomCount(prefix) {
  const from = Number($(prefix + '-from').value);
  const to = Number($(prefix + '-to').value);
  const bed = $(prefix + '-bed').value.trim();
  const ok = Number.isFinite(from) && Number.isFinite(to) && to >= from;
  const el = $(prefix + '-count');
  if (el) el.textContent = ok ? '共 ' + (to - from + 1) + ' 间' : '房号范围填反了';

  const desc = $(prefix === 'p-twin' ? 'twin-desc' : 'quad-desc');
  if (desc) desc.textContent = ok ? from + '–' + to + ' · ' + (bed || '床型') : '按房间';
}

function initInfoForm() {
  $('i-phone').value = CONFIG.phone || '';
  $('i-wechat').value = CONFIG.wechat || '';
  $('i-meal').value = CONFIG.mealNote || '';
  $('i-deposit').value = CONFIG.depositNote || '';

  [['twin', 'p-twin'], ['quad', 'p-quad']].forEach(([key, prefix]) => {
    const t = ROOM_TYPES.filter(x => x.key === key)[0];
    if (!t) return;
    $(prefix + '-bed').value = t.bed;
    $(prefix + '-cap').value = t.cap;
    $(prefix + '-from').value = t.rooms[0];
    $(prefix + '-to').value = t.rooms[t.rooms.length - 1];
    updateRoomCount(prefix);
    ['-from', '-to', '-bed'].forEach(sfx => {
      $(prefix + sfx).addEventListener('input', () => updateRoomCount(prefix));
    });
  });

  $('saveInfo').addEventListener('click', saveInfo);
}

function setInfoMsg(html, kind) {
  const el = $('infoMsg');
  el.className = 'ghmsg' + (kind ? ' ' + kind : '');
  el.innerHTML = html;
}

async function saveInfo() {
  const phone = $('i-phone').value.trim();
  const wechat = $('i-wechat').value.trim();
  const mealNote = $('i-meal').value.trim();
  const depositNote = $('i-deposit').value.trim();

  if (!/^[0-9\-+ ]{7,20}$/.test(phone)) {
    setInfoMsg('电话只能填数字（可以带 - ），7–20 位。', 'err');
    return;
  }
  if (!wechat || /\s/.test(wechat)) {
    setInfoMsg('微信号不能空，也不能有空格。', 'err');
    return;
  }
  if (!mealNote || !depositNote) {
    setInfoMsg('三餐说明和付款说明都要填一句。', 'err');
    return;
  }
  if (/['"\\]/.test(wechat + mealNote + depositNote)) {
    setInfoMsg('引号（\' " \\）不能填，换成普通文字。', 'err');
    return;
  }

  const rooms = {};
  for (const [key, prefix, name] of [['twin', 'p-twin', '2 人间'], ['quad', 'p-quad', '4 人间']]) {
    const bed = $(prefix + '-bed').value.trim();
    const cap = Number($(prefix + '-cap').value);
    const from = Number($(prefix + '-from').value);
    const to = Number($(prefix + '-to').value);

    if (!bed) { setInfoMsg(name + '的床型不能空。', 'err'); return; }
    if (/['"\\]/.test(bed)) { setInfoMsg(name + '的床型里不能有引号。', 'err'); return; }
    if (!Number.isFinite(cap) || cap < 1 || cap > 10 || cap % 1) {
      setInfoMsg(name + '的可住人数要填 1–10 的整数。', 'err');
      return;
    }
    if (!Number.isFinite(from) || !Number.isFinite(to) || from < 1 || to > 9999 || from % 1 || to % 1) {
      setInfoMsg(name + '的房号要填 1–9999 的整数。', 'err');
      return;
    }
    if (to < from) {
      setInfoMsg(name + '的“房号到”不能小于“房号从”。', 'err');
      return;
    }
    rooms[key] = { bed, cap, from, to };
  }

  if (rooms.twin.from <= rooms.quad.to && rooms.quad.from <= rooms.twin.to) {
    setInfoMsg('两个房型的房号范围重叠了，请分开（比如 2 人间 101–111、4 人间 112–116）。', 'err');
    return;
  }

  if (!getToken()) {
    $('tokenBox').open = true;
    setInfoMsg('先在上面第 2 步填一次 GitHub 令牌，填完就能一键保存。', 'err');
    return;
  }

  const info = { phone, wechat, mealNote, depositNote, rooms };
  const btn = $('saveInfo');
  btn.disabled = true;
  btn.textContent = '正在保存…';
  setInfoMsg('正在保存，请稍等…', 'busy');

  try {
    await commitData(
      text => replaceSiteInfo(text, info),
      () => `改店铺信息：电话 ${phone}，2 人间 ${rooms.twin.from}-${rooms.twin.to}，4 人间 ${rooms.quad.from}-${rooms.quad.to}`,
      res => {
        if (res.unchanged) { setInfoMsg('网站上已经是这些内容了，不用重复保存。', 'ok'); return; }
        const t1 = rooms.twin.to - rooms.twin.from + 1;
        const t2 = rooms.quad.to - rooms.quad.from + 1;
        setInfoMsg(
          `已保存：电话 ${phone}，微信 ${wechat}，房型 ${t1} + ${t2} = 共 ${t1 + t2} 间。` +
          '约 1 分钟后网站生效。' +
          (res.url ? ` <a href="${res.url}" target="_blank" rel="noopener">看这次修改记录</a>` : ''),
          'ok'
        );
      }
    );
  } catch (e) {
    setInfoMsg(friendlyError(String(e && e.message || e)), 'err');
  } finally {
    btn.disabled = false;
    btn.textContent = '保存店铺信息到网站（自动）';
  }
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
  if (CLOUD_ON) {
    const tb = $('tokenBox');
    if (tb) tb.style.display = 'none';
    const sm = $('stepManual');
    if (sm) sm.style.display = 'none';
    const ts = $('tokenState');
    if (ts) ts.textContent = '已启用云端同步，不用令牌。';
    $('saveBtn').textContent = '保存到网站（自动）';
    return;
  }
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

// 把 data.js 里各房型的 weekday / weekend 价格换成新数
function replacePrices(text, prices) {
  let out = text;
  Object.keys(prices).forEach(key => {
    const re = new RegExp("(key: '" + key + "'[\\s\\S]*?price: \\{ weekday: )\\d+(, weekend: )\\d+");
    if (!re.test(out)) throw new Error('NOT_FOUND_PRICE');
    out = out.replace(re, (m, a, b) => a + prices[key].weekday + b + prices[key].weekend);
  });
  return out;
}

function ghHeaders() {
  return {
    'Authorization': 'Bearer ' + getToken(),
    'Accept': 'application/vnd.github+json',
    'Content-Type': 'application/json'
  };
}

function ghApi() {
  return `https://api.github.com/repos/${REPO}/contents/${FILE}`;
}

// 读线上 data.js → 改 → 提交，成功/无变化都走 onDone
async function commitData(transform, buildMessage, onDone) {
  if (!getToken()) throw new Error('NO_TOKEN');

  for (let attempt = 0; attempt < 2; attempt++) {
    const g = await fetch(`${ghApi()}?ref=${BRANCH}&t=${Date.now()}`, { headers: ghHeaders(), cache: 'no-store' });
    if (g.status === 401) throw new Error('TOKEN_BAD');
    if (g.status === 404) throw new Error('NO_REPO');
    if (!g.ok) throw new Error('GET_' + g.status);

    const info = await g.json();
    const oldText = b64decode(info.content);
    const newText = transform(oldText);
    if (newText === oldText) { onDone({ unchanged: true }); return; }

    const p = await fetch(ghApi(), {
      method: 'PUT',
      headers: ghHeaders(),
      body: JSON.stringify({
        message: buildMessage(),
        content: b64encode(newText),
        sha: info.sha,
        branch: BRANCH
      })
    });

    if (p.status === 409 && attempt === 0) continue; // 别人刚改过，重读再试
    if (p.status === 401) throw new Error('TOKEN_BAD');
    if (p.status === 403 || p.status === 404) throw new Error('NO_PERM');
    if (!p.ok) throw new Error('PUT_' + p.status);

    const done = await p.json();
    onDone({ unchanged: false, url: done.commit && done.commit.html_url ? done.commit.html_url : '' });
    return;
  }
  throw new Error('CONFLICT');
}

function friendlyError(msg) {
  if (msg === 'NO_TOKEN') return '先在上面填一次 GitHub 令牌，填完就能一键保存了。';
  if (msg === 'TOKEN_BAD') return '令牌无效或已过期。去 GitHub 重新生成一个，粘到上面再保存。';
  if (msg === 'NO_REPO' || msg === 'NO_PERM') return '这个令牌没有改这个仓库的权限。生成令牌时要把 <b>repo</b> 勾上。';
  if (msg === 'CONFLICT') return '网站文件正好被别人改了，请再点一次。';
  if (msg === 'NOT_FOUND') return '网站上没找到 fullDates 这一段，可能被改坏了。用下面的备用办法看一眼 data.js。';
  if (msg === 'NOT_FOUND_PRICE') return '网站上没找到价格那几行，可能被改坏了。用下面的备用办法看一眼 data.js。';
  if (msg.indexOf('GET_') === 0 || msg.indexOf('PUT_') === 0) return 'GitHub 那边拒绝了（' + msg + '）。等一会儿再点一次。';
  if (msg.indexOf('Failed to fetch') > -1 || msg.indexOf('NetworkError') > -1) return '连不上 GitHub，检查一下网络，再点一次。';
  return '保存失败：' + msg;
}

async function saveToSite() {
  if (CLOUD_ON) { await saveFullToCloud(); return; }

  if (!getToken()) {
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

  const nights = selected.size;
  try {
    await commitData(
      replaceFullDates,
      () => nights
        ? `标满房：共 ${nights} 天（${compress(selected).join('、')}）`
        : '标满房：清空，全部日期恢复接单',
      res => {
        if (res.unchanged) { setMsg('网站上已经是这些日期了，不用重复保存。', 'ok'); return; }
        setMsg(
          (nights ? `已保存：${nights} 天标为满房。` : '已保存：满房日期已清空。') +
          '约 1 分钟后网站生效（顾客刷新就能看到）。' +
          (res.url ? ` <a href="${res.url}" target="_blank" rel="noopener">看这次修改记录</a>` : ''),
          'ok'
        );
      }
    );
  } catch (e) {
    setMsg(friendlyError(String(e && e.message || e)), 'err');
  } finally {
    btn.disabled = false;
    btn.textContent = idle;
  }
}

/* ---------- 云库存：把满房同步到云端（不用令牌，几秒生效） ---------- */
async function saveFullToCloud() {
  const btn = $('saveBtn');
  const idle = '保存到网站（自动）';
  btn.disabled = true;
  btn.textContent = '正在同步…';
  setMsg('正在同步到云端，请稍等…', 'busy');

  try {
    const target = new Set(selected);
    const adds = Array.from(target).filter(d => !CLOUD.full.has(d));
    const dels = Array.from(CLOUD.full).filter(d => !target.has(d));

    if (!adds.length && !dels.length) {
      setMsg('云端已经是这些日期了，不用重复保存。', 'ok');
      return;
    }

    for (const d of adds) await pushFullDay(d);
    for (const d of dels) await removeFullDay(d);

    setMsg(
      `已同步：新标满 ${adds.length} 天、取消 ${dels.length} 天。全站立刻生效，顾客刷新就能看到。`,
      'ok'
    );
    renderOrders();
  } catch (e) {
    setMsg('同步失败：' + String(e && e.message || e) + '（满房没写进去，请再点一次）', 'err');
  } finally {
    btn.disabled = false;
    btn.textContent = idle;
  }
}

/* ---------- 云库存：最近订单 ---------- */
function fmtTime(iso) {
  if (!iso) return '';
  const d = new Date(iso);
  if (isNaN(d.getTime())) return '';
  const p = n => String(n).padStart(2, '0');
  return `${d.getMonth() + 1}/${d.getDate()} ${p(d.getHours())}:${p(d.getMinutes())}`;
}

async function renderOrders() {
  const box = $('orders');
  if (!box) return;

  if (!CLOUD_ON) {
    box.innerHTML = '<p class="note">还没开通云库存。开通以后，所有客人的申请都会列在这里，手机上也能看。</p>';
    return;
  }

  box.innerHTML = '<p class="note">正在读取订单…</p>';
  try {
    const rows = await fetchBookings(60);
    if (!rows.length) {
      box.innerHTML = '<p class="note">还没有收到订单。</p>';
      return;
    }
    box.innerHTML =
      '<div class="ord-head"><span>共 ' + rows.length + ' 笔</span>' +
      '<button class="btn ghost" id="ordRefresh" type="button">刷新</button></div>' +
      '<div class="ord-list">' +
      rows.map(r => {
        const when = fmtTime(r.createdAt);
        return `<div class="ord">
          <div class="ord-top"><b>${r.code || ''}</b><span>${when}</span></div>
          <div class="ord-main">${r.typeName || r.typeKey} × ${r.roomCount || 1} 间 · ${r.guests || 1} 人</div>
          <div class="ord-main">${(r.checkIn || '').replace(/-/g, '/')} → ${(r.checkOut || '').replace(/-/g, '/')}（${r.nights || 1} 晚）</div>
          <div class="ord-main">${r.name || ''}　<a href="tel:${r.phone || ''}">${r.phone || ''}</a>${r.total ? '　¥' + r.total : ''}</div>
          ${r.remark ? `<div class="ord-note">备注：${r.remark}</div>` : ''}
        </div>`;
      }).join('') +
      '</div>';

    const rf = $('ordRefresh');
    if (rf) rf.addEventListener('click', renderOrders);
  } catch (e) {
    box.innerHTML = '<p class="note" style="color:#b23a2f">订单读取失败：' +
      String(e && e.message || e) + '（点这里重试）</p>';
    box.querySelector('.note').addEventListener('click', renderOrders);
  }
}

/* ---------- 改价格 ---------- */
function initPriceForm() {
  [['twin', 'p-twin'], ['quad', 'p-quad']].forEach(([key, prefix]) => {
    const t = ROOM_TYPES.filter(x => x.key === key)[0];
    if (!t) return;
    $(prefix + '-wd').value = t.price.weekday;
    $(prefix + '-we').value = t.price.weekend;
  });
  $('savePrice').addEventListener('click', savePrice);
}

function setPriceMsg(html, kind) {
  const el = $('priceMsg');
  el.className = 'ghmsg' + (kind ? ' ' + kind : '');
  el.innerHTML = html;
}

async function savePrice() {
  const btn = $('savePrice');
  const prices = {};
  const names = { twin: '2 人间', quad: '4 人间' };

  for (const key of ['twin', 'quad']) {
    const prefix = key === 'twin' ? 'p-twin' : 'p-quad';
    const wd = Number($(prefix + '-wd').value);
    const we = Number($(prefix + '-we').value);
    if (!Number.isFinite(wd) || !Number.isFinite(we) || wd < 1 || we < 1 || wd > 9999 || we > 9999 || wd % 1 || we % 1) {
      setPriceMsg(names[key] + '的价格要填 1–9999 之间的整数。', 'err');
      return;
    }
    if (we < wd) {
      setPriceMsg(names[key] + '的周末价不能比平日价低。', 'err');
      return;
    }
    prices[key] = { weekday: wd, weekend: we };
  }

  if (!getToken()) {
    $('tokenBox').open = true;
    setPriceMsg('先在上面第 2 步填一次 GitHub 令牌，填完就能一键保存。', 'err');
    return;
  }

  btn.disabled = true;
  btn.textContent = '正在保存…';
  setPriceMsg('正在保存，请稍等…', 'busy');

  try {
    await commitData(
      text => replacePrices(text, prices),
      () => `改价格：2 人间 ${prices.twin.weekday}/${prices.twin.weekend}，4 人间 ${prices.quad.weekday}/${prices.quad.weekend}`,
      res => {
        if (res.unchanged) { setPriceMsg('网站上已经是这个价格了，不用重复保存。', 'ok'); return; }
        setPriceMsg(
          `已保存：2 人间 ¥${prices.twin.weekday}/¥${prices.twin.weekend}，4 人间 ¥${prices.quad.weekday}/¥${prices.quad.weekend}（平日/周末，每人每晚）。` +
          '约 1 分钟后网站生效。' +
          (res.url ? ` <a href="${res.url}" target="_blank" rel="noopener">看这次修改记录</a>` : ''),
          'ok'
        );
      }
    );
  } catch (e) {
    setPriceMsg(friendlyError(String(e && e.message || e)), 'err');
  } finally {
    btn.disabled = false;
    btn.textContent = '保存价格到网站（自动）';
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

  renderFullList();
}

// 把 '2026-12-30' 写成 '12月30日'
function friendlyDate(s) {
  const p = s.split('-');
  return Number(p[1]) + '月' + Number(p[2]) + '日';
}
function friendlyRange(part) {
  if (part.indexOf('..') === -1) return friendlyDate(part);
  const ab = part.split('..');
  return friendlyDate(ab[0]) + ' – ' + friendlyDate(ab[1]);
}

// 已满日期清单：每段一个可点的标签，点 × 就取消这一段
function renderFullList() {
  const box = $('fullList');
  if (!box) return;

  const parts = compress(selected);
  if (!parts.length) {
    box.innerHTML = '<p class="note" style="color:var(--ok)">现在没有任何满房日期，全部日期都在接单。</p>';
    return;
  }

  box.innerHTML =
    '<p class="note" style="margin:14px 0 8px">已标满房的日期（点 × 取消该段）：</p>' +
    '<div class="chips">' +
    parts.map(p => `<span class="chip" data-rm="${p}">${friendlyRange(p)}<b>×</b></span>`).join('') +
    '</div>' +
    '<button class="btn" id="clearAll" type="button" style="margin-top:12px">全部清空（恢复整月接单）</button>';

  box.querySelectorAll('.chip').forEach(el => {
    el.addEventListener('click', () => {
      const p = el.getAttribute('data-rm');
      if (p.indexOf('..') > -1) {
        const ab = p.split('..');
        let cur = ab[0];
        let guard = 0;
        while (cur <= ab[1] && guard < 400) { selected.delete(cur); cur = addDays(cur, 1); guard++; }
      } else {
        selected.delete(p);
      }
      renderCal();
      renderCode();
    });
  });

  const ca = $('clearAll');
  if (ca) {
    let armed = false;
    let timer = 0;
    ca.addEventListener('click', () => {
      if (!armed) {
        armed = true;
        ca.textContent = '再点一次＝全部清空';
        ca.classList.add('danger');
        timer = setTimeout(() => {
          armed = false;
          ca.textContent = '全部清空（恢复整月接单）';
          ca.classList.remove('danger');
        }, 4000);
        return;
      }
      clearTimeout(timer);
      selected.clear();
      renderCal();
      renderCode();
    });
  }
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
