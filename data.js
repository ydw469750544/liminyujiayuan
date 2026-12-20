/* ============================================================
   立民渔家院 · 配置文件
   要改价格、电话、房号，只改这个文件，其他文件不用动。
   ============================================================ */

const CONFIG = {
  name: '立民渔家院',
  slug: 'linminyujiayuan',

  // 电话和微信，填上之后页面上的按钮会自动出现
  phone: '13352396017',          // 例如 '13900000000'
  wechat: 'Qwe965498725',         // 例如 'linmin123'
  address: '辽宁省葫芦岛市绥中县小李村',        // 例如 '辽宁省葫芦岛市绥中县……'

  // 计价方式：'per_person' 每人每晚 ／ 'per_room' 每间每晚
  priceMode: 'per_person',

  // 哪几天算周末价（0=周日, 5=周五, 6=周六）
  weekendDays: [5, 6],

  mealNote: '房价均含三餐',
  depositNote: '到店付款，无需预付',

  // 订单自动发到邮箱：填上后每笔预订都会邮件通知你，免费。
  // 用法：把下面的邮箱换成你的，第一次收到邮件时点一下激活链接即可。
  // 例如 'https://formsubmit.co/ajax/123456@qq.com'
  formEndpoint: 'https://formsubmit.co/ajax/871627659@qq.com',

  // 订单自动发到微信：需要企业微信机器人或 Server酱，先留空
  webhook: '',

  // 后台管理密码，自己改掉
  adminPass: '1234'
};

const ROOM_TYPES = [
  {
    key: 'twin',
    name: '2 人间',
    bed: '双床',
    cap: 2,
    price: { weekday: 180, weekend: 200 },
    rooms: ['101', '102', '103', '104', '105', '106', '107', '108', '109', '110', '111']
  },
  {
    key: 'quad',
    name: '4 人间',
    bed: '两张大床',
    cap: 4,
    price: { weekday: 200, weekend: 220 },
    rooms: ['112', '113', '114', '115', '116']
  }
];

/* ---------- 下面是工具函数，一般不用改 ---------- */

// 统一按本地日期字符串处理，避免时区把日子算错
function toDate(str) {
  const [y, m, d] = str.split('-').map(Number);
  return new Date(y, m - 1, d);
}
function toStr(date) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}
function addDays(str, n) {
  const d = toDate(str);
  d.setDate(d.getDate() + n);
  return toStr(d);
}
function isWeekend(str) {
  return CONFIG.weekendDays.includes(toDate(str).getDay());
}
function nightPrice(type, dateStr) {
  return isWeekend(dateStr) ? type.price.weekend : type.price.weekday;
}
function nightCount(checkIn, checkOut) {
  const a = toDate(checkIn).getTime();
  const b = toDate(checkOut).getTime();
  return Math.max(0, Math.round((b - a) / 86400000));
}
function typeByKey(key) {
  return ROOM_TYPES.find(t => t.key === key);
}

// 算总价：逐晚判断周五周六，跨周中也算得准
function calcTotal(type, checkIn, checkOut, guests, roomCount) {
  const nights = nightCount(checkIn, checkOut);
  let sum = 0;
  for (let i = 0; i < nights; i++) {
    sum += nightPrice(type, addDays(checkIn, i));
  }
  const mult = CONFIG.priceMode === 'per_person' ? guests : roomCount;
  return { nights, total: sum * mult, perNight: sum };
}

function money(n) {
  return '¥' + Number(n).toLocaleString('zh-CN');
}

function loadOrders() {
  try {
    return JSON.parse(localStorage.getItem('lm_orders') || '[]');
  } catch (e) {
    return [];
  }
}
function saveOrders(list) {
  localStorage.setItem('lm_orders', JSON.stringify(list));
}

// 某个房型在某一晚已订出的间数
function bookedOn(typeKey, dateStr, orders) {
  return orders
    .filter(o => o.status !== 'cancelled' && o.typeKey === typeKey)
    .filter(o => dateStr >= o.checkIn && dateStr < o.checkOut)
    .reduce((s, o) => s + Number(o.roomCount || 0), 0);
}

function remainOn(typeKey, dateStr, orders) {
  const type = typeByKey(typeKey);
  return Math.max(0, type.rooms.length - bookedOn(typeKey, dateStr, orders));
}
