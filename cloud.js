/* ============================================================
   立民渔家院 · 云库存（腾讯云开发 CloudBase）
   作用：让所有顾客看到同一份真实余量（谁订走就少一间）。
   实现：CloudBase 文档型数据库 + Publishable Key，前端直连，不花一分钱。
   没填 data.js 里的 cloud.envId / accessKey 时，这里所有函数自动失效，
        页面回到「老板手工标满房 + 申请制」的老方式，不会出错。
   ============================================================ */

const CLOUD_ON = !!(CONFIG.cloud && CONFIG.cloud.envId && CONFIG.cloud.accessKey);

// 云端读回来的状态
const CLOUD = {
  loaded: false,       // 是否成功拉过一次
  error: '',           // 出错时的说明
  full: new Set(),     // 满房日期集合（'2026-12-30'）
  fullIds: {},         // 满房日期 → 云端记录 id（删的时候要用）
  booked: {}           // { '2026-12-30': { twin: 2, quad: 1 } } 每天每房型已被订走的间数
};

let _tcbApp = null;

function tcbDb() {
  if (typeof cloudbase === 'undefined') throw new Error('云服务脚本没加载出来（检查网络后刷新）');
  if (!_tcbApp) {
    _tcbApp = cloudbase.init({
      env: CONFIG.cloud.envId,
      region: CONFIG.cloud.region || 'ap-shanghai',
      accessKey: CONFIG.cloud.accessKey
    });
  }
  return _tcbApp.database();
}

// 把一笔订单摊到它占用的每一个晚上
function spreadBooking(booked, row) {
  const nights = nightCount(row.checkIn, row.checkOut);
  const key = row.typeKey;
  const n = Number(row.roomCount) || 1;
  if (!key || nights <= 0) return;
  for (let i = 0; i < nights; i++) {
    const d = addDays(row.checkIn, i);
    if (!booked[d]) booked[d] = {};
    booked[d][key] = (booked[d][key] || 0) + n;
  }
}

// 从云端拉一次：满房日期 + 未来的订单
async function loadCloud() {
  if (!CLOUD_ON) return CLOUD;

  const today = toStr(new Date());

  try {
    const db = tcbDb();
    const _ = db.command;
    const [fullRes, bookRes] = await Promise.all([
      db.collection('fulldays').limit(1000).get(),
      db.collection('bookings').where({ checkOut: _.gt(today) }).limit(1000).get()
    ]);

    CLOUD.full = new Set();
    CLOUD.fullIds = {};
    (fullRes.data || []).forEach(r => {
      if (r.date) { CLOUD.full.add(r.date); CLOUD.fullIds[r.date] = r._id; }
    });

    CLOUD.booked = {};
    (bookRes.data || []).forEach(r => spreadBooking(CLOUD.booked, r));

    CLOUD.error = '';
    CLOUD.loaded = true;

    // 云端有满房记录就以云端为准；云端一条都没有时，仍认 data.js 里写的（老板手工兜底）
    if (CLOUD.full.size > 0) {
      FULL_SET.clear();
      CLOUD.full.forEach(d => FULL_SET.add(d));
    }
  } catch (e) {
    CLOUD.error = String(e && (e.message || e.code) || e);
    console.warn('[云库存] 读取失败：', e);
  }
  return CLOUD;
}

// 某房型某天还剩几间
function roomsLeft(typeKey, dateStr) {
  const t = typeByKey(typeKey);
  if (!t) return 0;
  const used = (CLOUD.booked[dateStr] || {})[typeKey] || 0;
  return Math.max(0, t.rooms.length - used);
}

// 一段日期里，某房型最少还剩几间
function minLeftInRange(typeKey, checkIn, checkOut) {
  const t = typeByKey(typeKey);
  if (!t) return 0;
  const nights = nightCount(checkIn, checkOut);
  if (nights <= 0) return t.rooms.length;
  let min = t.rooms.length;
  for (let i = 0; i < nights; i++) {
    min = Math.min(min, roomsLeft(typeKey, addDays(checkIn, i)));
  }
  return min;
}

// 把一笔新订单写进云端；没开云就返回空
async function pushBooking(order) {
  if (!CLOUD_ON) return '';
  const res = await tcbDb().collection('bookings').add({
    code: order.id,
    typeKey: order.typeKey,
    typeName: order.typeName,
    checkIn: order.checkIn,
    checkOut: order.checkOut,
    nights: order.nights,
    roomCount: order.roomCount,
    guests: order.guests,
    total: order.total,
    name: order.name || '',
    phone: order.phone || '',
    remark: order.remark || '',
    ts: Date.now()
  });
  // 本地也马上记一笔，日历立刻变
  spreadBooking(CLOUD.booked, order);
  return (res && res.id) || '';
}

// 标满一天
async function pushFullDay(dateStr) {
  if (!CLOUD_ON) return '';
  const res = await tcbDb().collection('fulldays').add({ date: dateStr, ts: Date.now() });
  CLOUD.full.add(dateStr);
  CLOUD.fullIds[dateStr] = (res && res.id) || '';
  FULL_SET.add(dateStr);
  return (res && res.id) || '';
}

// 取消一天满房
async function removeFullDay(dateStr) {
  if (!CLOUD_ON) return;
  let id = CLOUD.fullIds[dateStr];
  if (!id) {
    // 没有 id 说明页面状态旧了，重拉一次再找
    await loadCloud();
    id = CLOUD.fullIds[dateStr];
  }
  if (id) await tcbDb().collection('fulldays').doc(id).remove();
  CLOUD.full.delete(dateStr);
  delete CLOUD.fullIds[dateStr];
  FULL_SET.delete(dateStr);
}

// 后台用：拉全部订单（最近的在前）
async function fetchBookings(limit) {
  if (!CLOUD_ON) return [];
  const res = await tcbDb().collection('bookings').orderBy('ts', 'desc').limit(limit || 100).get();
  return (res.data || []).map(r => Object.assign({}, r, {
    createdAt: r.ts ? new Date(r.ts).toISOString() : ''
  }));
}
