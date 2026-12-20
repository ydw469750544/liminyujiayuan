/* ============================================================
   立民渔家院 · 页面逻辑
   ============================================================ */

const $ = (id) => document.getElementById(id);

let currentType = ROOM_TYPES[0].key;

/* ---------- 初始化 ---------- */
async function init() {
  $('siteName').textContent = CONFIG.name;
  $('eyebrow').textContent = '渔家院 · 住宿含三餐';
  document.title = CONFIG.name + ' · 在线预订';
  $('footInfo').textContent = CONFIG.name + (CONFIG.address ? ' · ' + CONFIG.address : '');
  if (CONFIG.address) {
    $('heroAddr').textContent = CONFIG.address;
    $('footInfo').textContent = CONFIG.name + ' · ' + CONFIG.address;
  }

  if (CONFIG.phone) {
    const call = $('callBtn');
    call.href = 'tel:' + CONFIG.phone;
    call.textContent = '打电话 ' + CONFIG.phone;
    call.hidden = false;
  }
  if (CONFIG.wechat) {
    const wx = $('wechatBtn');
    wx.hidden = false;
    wx.textContent = '微信：' + CONFIG.wechat;
    wx.href = 'javascript:void(0)';
    wx.addEventListener('click', () => {
      copyText(CONFIG.wechat, wx, '微信：' + CONFIG.wechat, '已复制微信号');
    });
  }

  $('mealHint').textContent = CONFIG.mealNote + ' · ' + CONFIG.depositNote;

  initWechatQr();
  renderCards();
  renderPriceTable();
  renderCalSeg();
  renderCalendar(currentType);
  initForm();
  initSticky();

  $('bookForm').addEventListener('submit', onSubmit);
  $('againBtn').addEventListener('click', resetForm);
  $('copyBtn').addEventListener('click', copyOrder);

  // 开了云库存：先把云端余量拉回来，再重画一遍（拉失败就照旧用本地规则）
  if (CLOUD_ON) {
    await loadCloud();
    renderCards();
    renderCalendar(currentType);
    onFormChange();
  }
}

/* ---------- 微信二维码（图片没放上来就不显示，不会出现破图） ---------- */
function initWechatQr() {
  const src = CONFIG.wechatQr;
  if (!CONFIG.wechat || !src) return;

  [{ box: 'heroQr', img: 'heroQrImg', id: 'heroQrId', small: '微信号 ' + CONFIG.wechat },
   { box: 'wechatBox', img: 'successQrImg', id: 'successQrId', small: '微信号 ' + CONFIG.wechat }]
    .forEach(item => {
      const box = $(item.box);
      const img = $(item.img);
      if (!box || !img) return;
      const idEl = $(item.id);
      if (idEl) idEl.textContent = item.small;

      img.addEventListener('load', () => { box.hidden = false; });
      img.addEventListener('error', () => { box.hidden = true; });
      img.src = src;
      if (box.tagName === 'A') box.href = src;
      else {
        const link = box.querySelector('a');
        if (link) link.href = src;
      }
    });
}

/* ---------- 房型卡 ---------- */
function renderCards() {
  const unit = CONFIG.priceMode === 'per_person' ? '/ 人 · 晚' : '/ 间 · 晚';
  $('typeCards').innerHTML = ROOM_TYPES.map(t => `
    <div class="card">
      <span class="tag">${CONFIG.mealNote}</span>
      <h3>${t.name}</h3>
      <p class="meta">${t.bed} · 可住 ${t.cap} 人 · 共 ${t.rooms.length} 间</p>
      <p class="meta">房号 ${t.rooms[0]} – ${t.rooms[t.rooms.length - 1]}</p>
      <div class="price">${money(t.price.weekday)}<span>起 ${unit}</span></div>
      <p class="meta">周五、周六 ${money(t.price.weekend)}</p>
      <a class="btn primary" href="#book" data-type="${t.key}">订这个房型</a>
    </div>
  `).join('');

  document.querySelectorAll('[data-type]').forEach(el => {
    el.addEventListener('click', () => {
      $('roomType').value = el.dataset.type;
      onFormChange();
    });
  });
}

/* ---------- 价格表 ---------- */
function renderPriceTable() {
  const suffix = CONFIG.priceMode === 'per_person' ? ' / 人' : ' / 间';
  $('priceBody').innerHTML = ROOM_TYPES.map(t => `
    <tr>
      <td>${t.name}</td>
      <td>${t.bed}</td>
      <td>${money(t.price.weekday)}${suffix}</td>
      <td>${money(t.price.weekend)}${suffix}</td>
    </tr>
  `).join('');
}

/* ---------- 房态 ---------- */
function renderCalSeg() {
  $('calSeg').innerHTML = ROOM_TYPES.map(t =>
    `<button data-k="${t.key}" class="${t.key === currentType ? 'on' : ''}">${t.name}</button>`
  ).join('');
  $('calSeg').querySelectorAll('button').forEach(b => {
    b.addEventListener('click', () => {
      currentType = b.dataset.k;
      renderCalSeg();
      renderCalendar(currentType);
    });
  });
}

function renderCalendar(typeKey) {
  const type = typeByKey(typeKey);
  const today = new Date();
  const start = new Date(today.getFullYear(), today.getMonth(), today.getDate());
  const dowNames = ['日', '一', '二', '三', '四', '五', '六'];

  const ci = $('checkIn').value;
  const co = $('checkOut').value;

  let html = dowNames.map(d => `<div class="dow">${d}</div>`).join('');
  const offset = start.getDay();
  for (let i = 0; i < offset; i++) html += `<div class="cell empty"></div>`;

  const total = 42;
  for (let i = 0; i < total; i++) {
    const d = new Date(start);
    d.setDate(d.getDate() + i);
    const ds = toStr(d);
    const wk = isWeekend(ds);
    const left = roomsLeft(typeKey, ds);
    const full = isFullDate(ds) || left === 0;
    const picked = !!(ci && co && ds >= ci && ds < co);

    let cls = 'cell';
    if (wk) cls += ' wk';
    if (full) cls += ' full';
    if (picked) cls += ' sel';

    const price = type.price[wk ? 'weekend' : 'weekday'];
    const label = isFullDate(ds) ? '满' : (left === 0 ? '满' : '¥' + price);
    html += `<div class="${cls}" data-d="${ds}">
      <span class="d">${d.getDate()}</span>
      <span class="r">${label}</span>
    </div>`;
  }
  $('cal').innerHTML = html;

  $('cal').querySelectorAll('[data-d]').forEach(el => {
    el.addEventListener('click', () => pickDate(el.dataset.d));
  });

  renderCalHint();
}

// 点日历选房：第一次点＝入住日，第二次点更晚的日期＝离店日
let pickStep = 0;

function pickDate(ds) {
  if (isFullDate(ds)) {
    alert(ds.replace(/-/g, '/') + ' 已经满房了，请换一天');
    return;
  }
  if (roomsLeft(currentType, ds) === 0) {
    alert(ds.replace(/-/g, '/') + ' 的 ' + typeByKey(currentType).name + ' 已经订完，可以换个房型或换一天');
    return;
  }
  const ci = $('checkIn').value;

  if (pickStep === 1 && ci && ds > ci) {
    $('checkOut').value = ds;
    pickStep = 0;
  } else {
    $('checkIn').value = ds;
    $('checkOut').value = addDays(ds, 1);
    pickStep = 1;
  }
  onFormChange();
}

function renderCalHint() {
  const el = $('calHint');
  if (!el) return;
  const ci = $('checkIn').value;
  const co = $('checkOut').value;
  const n = nightCount(ci, co);
  if (ci && co && n > 0) {
    const tail = pickStep === 1
      ? ' · 再点一天就是离店日'
      : ' · <a href="#book">去填信息 →</a>';
    el.innerHTML = `已选 <b>${ci.replace(/-/g, '/')}</b> 入住、<b>${co.replace(/-/g, '/')}</b> 离店，共 ${n} 晚${tail}`;
  } else {
    el.textContent = '点日历上的日期，直接选入住日';
  }
}

/* ---------- 表单 ---------- */
function initForm() {
  $('roomType').innerHTML = ROOM_TYPES.map(t =>
    `<option value="${t.key}">${t.name}（${t.bed}，可住 ${t.cap} 人）</option>`
  ).join('');

  const today = toStr(new Date());
  $('checkIn').min = today;
  $('checkIn').value = addDays(today, 1);
  $('checkIn').max = addDays(today, 180);
  $('checkOut').min = addDays(today, 2);
  $('checkOut').value = addDays(today, 2);

  ['checkIn', 'checkOut', 'roomType', 'roomCount', 'guests'].forEach(id => {
    $(id).addEventListener('change', () => { pickStep = 0; onFormChange(); });
    $(id).addEventListener('input', () => { pickStep = 0; onFormChange(); });
  });
  onFormChange();
}

function onFormChange() {
  const typeKey = $('roomType').value || ROOM_TYPES[0].key;
  const type = typeByKey(typeKey);
  $('roomCount').max = type.rooms.length;

  let checkIn = $('checkIn').value;
  let checkOut = $('checkOut').value;

  // 离店必须晚于入住
  if (checkIn && checkOut && checkOut <= checkIn) {
    checkOut = addDays(checkIn, 1);
    $('checkOut').value = checkOut;
  }

  const rooms = Math.max(1, Number($('roomCount').value) || 1);
  const guests = Math.max(1, Number($('guests').value) || 1);

  const nights = nightCount(checkIn, checkOut);

  // 老板手工标了满房的日期，直接提示换日子
  const fullNight = (checkIn && checkOut && nights > 0) ? firstFullNight(checkIn, checkOut) : '';

  const overCap = guests > type.cap * rooms;
  const { total, perNight } = calcTotal(type, checkIn, checkOut, guests, rooms);

  const unit = CONFIG.priceMode === 'per_person' ? '人' : '间';
  const wkCount = Array.from({ length: nights }, (_, i) => addDays(checkIn, i)).filter(isWeekend).length;

  let html = '';
  if (!checkIn || !checkOut || nights <= 0) {
    html = '请选择入住和离店日期';
  } else {
    html = `
      <div class="line"><span>${checkIn.replace(/-/g, '/')} → ${checkOut.replace(/-/g, '/')}</span><span>${nights} 晚</span></div>
      <div class="line"><span>${type.name} ${rooms} 间 · ${guests} 人</span><span>${wkCount > 0 ? `含 ${wkCount} 个周末晚` : '全为平日'}</span></div>
      <div class="line"><span>房费合计（${unit}数 × 每晚单价）</span><strong>${money(total)}</strong></div>
      <div class="line"><span>${CONFIG.mealNote}，${CONFIG.depositNote}</span><span>每晚合计 ${money(Math.round(total / nights))}</span></div>
    `;
    if (fullNight) {
      html += `<div class="line" style="color:var(--full)"><span>${fullNight.replace(/-/g, '/')} 老板已停止接单，请换一天</span></div>`;
    }
    if (overCap) {
      html += `<div class="line" style="color:var(--full)"><span>人数超出房型容量（最多 ${type.cap * rooms} 人）</span></div>`;
    }
    if (CLOUD_ON && nights > 0) {
      const left = minLeftInRange(typeKey, checkIn, checkOut);
      if (left === 0) {
        html += `<div class="line" style="color:var(--full)"><span>这几天 ${type.name} 已经订满，换个日期或房型</span></div>`;
      } else if (left <= 3) {
        html += `<div class="line" style="color:var(--full)"><span>这几天 ${type.name} 只剩 ${left} 间，先订先得</span></div>`;
      } else {
        html += `<div class="line"><span>这几天 ${type.name} 还有 ${left} 间可订</span></div>`;
      }
    }
    html += `<div class="line"><span>以上为房价估算，房间是否还有要等老板确认</span></div>`;
  }
  $('summary').innerHTML = html;
  renderCalendar(currentType);
}

/* ---------- 提交 ---------- */
function onSubmit(e) {
  e.preventDefault();
  submitOrder().catch(err => {
    alert('提交时出了点问题：' + (err && err.message || err) + '\n请直接打电话 ' + (CONFIG.phone || '') + ' 订房。');
  });
}

async function submitOrder() {
  const typeKey = $('roomType').value;
  const type = typeByKey(typeKey);
  const checkIn = $('checkIn').value;
  const checkOut = $('checkOut').value;
  const rooms = Number($('roomCount').value) || 1;
  const guests = Number($('guests').value) || 1;
  const name = $('guestName').value.trim();
  const phone = $('guestPhone').value.trim();
  const remark = $('remark').value.trim();

  if (!checkIn || !checkOut || nightCount(checkIn, checkOut) <= 0) {
    alert('请选择正确的入住和离店日期');
    return;
  }
  if (!/^1[3-9]\d{9}$/.test(phone)) {
    alert('请填写正确的 11 位手机号');
    return;
  }
  if (!name) {
    alert('请填写姓名');
    return;
  }
  if (guests > type.cap * rooms) {
    alert(`这个房型最多住 ${type.cap * rooms} 人，请增加房间数或减少人数`);
    return;
  }

  const fullNight = firstFullNight(checkIn, checkOut);
  if (fullNight) {
    alert(`${fullNight.replace(/-/g, '/')} 老板已经停止接单了，请换个日期`);
    return;
  }

  if (CLOUD_ON) {
    const left = minLeftInRange(typeKey, checkIn, checkOut);
    if (left === 0) {
      alert(`这几天 ${type.name} 已经订满了，换个日期或房型吧`);
      return;
    }
    if (rooms > left) {
      alert(`这几天 ${type.name} 只剩 ${left} 间，请把房间数改成 ${left} 间以内`);
      return;
    }
  }

  const { total, nights } = calcTotal(type, checkIn, checkOut, guests, rooms);
  const id = 'LM' + toStr(new Date()).slice(2).replace(/-/g, '') + String(Math.floor(Math.random() * 900) + 100);

  const order = {
    id,
    createdAt: new Date().toISOString(),
    status: 'pending',
    typeKey,
    typeName: type.name,
    roomCount: rooms,
    guests,
    checkIn,
    checkOut,
    nights,
    total,
    name,
    phone,
    remark
  };

  // 顾客自己这台设备上留一份，方便回头核对；给老板的通知走邮件
  const myOrders = loadOrders();
  myOrders.unshift(order);
  saveOrders(myOrders);

  // 开了云库存就先写进去：所有顾客那边立刻少一间
  let cloudNote = '';
  if (CLOUD_ON) {
    try {
      await pushBooking(order);
    } catch (err) {
      cloudNote = '余量没同步上（' + (err && err.message || '网络问题') + '），请以电话确认为准';
    }
  }

  const text =
`【${CONFIG.name} 预订】
订单号：${id}
房型：${type.name}（${type.bed}）× ${rooms} 间
入住：${checkIn}
离店：${checkOut}（${nights} 晚）
人数：${guests} 人
房费：${money(total)}（${CONFIG.mealNote}）
姓名：${name}
手机：${phone}${remark ? '\n备注：' + remark : ''}`;

  $('orderBox').textContent = text;
  $('orderBox').dataset.text = text;
  $('successMsg').textContent = '申请已记录，订单号 ' + id + '。老板会尽快打电话跟您确认，确认后房间才保留。' +
    (cloudNote ? '（' + cloudNote + '）' : '') +
    (CONFIG.phone ? '着急可以直接打 ' + CONFIG.phone + '。' : '');
  $('mailNote').hidden = true;
  $('mailNote').textContent = '';

  // 有配置邮箱接口就顺手发一份，失败了不影响顾客看到订单
  if (CONFIG.formEndpoint) {
    const payload = {
      _subject: `新预订 ${id} · ${CONFIG.name}`,
      订单号: id,
      房型: `${type.name} × ${rooms} 间`,
      入住: checkIn,
      离店: checkOut,
      晚数: nights,
      人数: guests,
      房费: money(total),
      姓名: name,
      手机: phone,
      备注: remark || '无'
    };

    // 发失败了自动再试两次（邮箱服务有频率限制，偶尔第二下就通了）
    const send = (n) => fetch(CONFIG.formEndpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Accept': 'application/json' },
      body: JSON.stringify(payload)
    })
      .then(r => r.json())
      .catch(() => ({ success: 'false', message: 'network' }))
      .then(res => {
        const ok = res && String(res.success).toLowerCase() === 'true';
        if (!ok && n < 2) {
          return new Promise(done => setTimeout(done, 4000)).then(() => send(n + 1));
        }
        return res || {};
      });

    send(0).then(res => {
      const el = $('mailNote');
      if (!el) return;
      const ok = String(res.success).toLowerCase() === 'true';
      const msg = String(res.message || '');
      el.hidden = false;
      if (ok) {
        el.style.color = '';
        el.textContent = '老板的邮箱已经收到这份申请。';
      } else if (/activat/i.test(msg)) {
        el.style.color = 'var(--full)';
        el.textContent = '邮箱通知还没开通（老板要去邮箱点激活），请以电话确认为准。';
      } else {
        el.style.color = 'var(--full)';
        el.textContent = '邮箱通知这次没发出去，请以电话确认为准。';
      }
    });
  }
  $('bookForm').hidden = true;
  $('success').hidden = false;
  $('success').scrollIntoView({ behavior: 'smooth', block: 'center' });

  renderCalendar(currentType);
}

function resetForm() {
  $('success').hidden = true;
  $('bookForm').hidden = false;
  $('guestName').value = '';
  $('guestPhone').value = '';
  $('remark').value = '';
  onFormChange();
  $('book').scrollIntoView({ behavior: 'smooth' });
}

function copyOrder() {
  const text = $('orderBox').dataset.text || $('orderBox').textContent;
  copyText(text, $('copyBtn'), '复制订单信息', '已复制');
}

function copyText(text, el, idle, done) {
  const finish = () => {
    el.textContent = done;
    setTimeout(() => { el.textContent = idle; }, 1800);
  };

  if (navigator.clipboard && window.isSecureContext) {
    navigator.clipboard.writeText(text).then(finish).catch(fallback);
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
    try { document.execCommand('copy'); finish(); } catch (e) { alert('请长按文字手动复制'); }
    document.body.removeChild(ta);
  }
}

/* ---------- 底部条 ---------- */
function initSticky() {
  const bar = $('stickyBar');
  const t = ROOM_TYPES[0];
  $('fromPrice').textContent = money(t.price.weekday) + ' 起';
  $('fromUnit').textContent = CONFIG.priceMode === 'per_person' ? '/ 人 · 晚 · 含三餐' : '/ 间 · 晚 · 含三餐';

  window.addEventListener('scroll', () => {
    const bookTop = $('book').getBoundingClientRect().top;
    if (window.scrollY > 320 && bookTop > window.innerHeight * 0.6) {
      bar.classList.add('show');
    } else {
      bar.classList.remove('show');
    }
  }, { passive: true });
}

init();
