/* ============================================================
   立民渔家院 · 配置文件
   要改价格、电话、房号，只改这个文件，其他文件不用动。
   ============================================================ */

const CONFIG = {
  /* ========== 老板改这一段就够了 ==========
     已满房日期：写在这里的日期，所有顾客打开网站都能看到「满」，也提交不了申请。
     单天写 '2026-10-01'；连着几天写 '2026-10-01..2026-10-03'。
     不会写不要紧：打开 admin.html 点一下日期，会自动生成这段代码，复制过来粘在这儿。 */
  fullDates: [
    '2026-12-30',
  ],

  /* ========== 云库存（已开通：腾讯云开发 CloudBase 免费版） ==========
     作用：所有顾客看到的是同一份真实余量，谁订走一间，别人那边立刻少一间；
           老板在后台标满房也不用改文件、不用令牌，手机上点了就生效。
     下面三项别删：删了（或留空）就自动退回「fullDates + 申请制」的老方式。 */
  cloud: {
    envId: 'liminyujiayuan-d9gsqry7y142c1163',
    region: 'ap-shanghai',
    accessKey: 'eyJhbGciOiJSUzI1NiIsImtpZCI6IjE5YzJkODEwLTY0MTItNGNjOC05YjIxLTJjOTliMjgxOTgyYiJ9.eyJpc3MiOiJodHRwczovL2xpbWlueXVqaWF5dWFuLWQ5Z3Nxcnk3eTE0MmMxMTYzLmFwLXNoYW5naGFpLnRjYi1hcGkudGVuY2VudGNsb3VkYXBpLmNvbSIsInN1YiI6ImFub24iLCJhdWQiOiJsaW1pbnl1amlheXVhbi1kOWdzcXJ5N3kxNDJjMTE2MyIsImV4cCI6NDEwMTQ1MDc0MSwiaWF0IjoxNzk3NzY3NTQxLCJub25jZSI6IjR0TElyYVp1U2I2ekY1ZkZnMUlYTmciLCJhdF9oYXNoIjoiNHRMSXJhWnVTYjZ6RjVmRmcxSVhOZyIsIm5hbWUiOiJBbm9ueW1vdXMiLCJzY29wZSI6ImFub255bW91cyIsInByb2plY3RfaWQiOiJsaW1pbnl1amlheXVhbi1kOWdzcXJ5N3kxNDJjMTE2MyIsIm1ldGEiOnsicGxhdGZvcm0iOiJQdWJsaXNoYWJsZUtleSJ9LCJyb2xlIjoiYW5vbiIsImlzX2Fub255bW91cyI6dHJ1ZSwiYXBwX21ldGFkYXRhIjp7InByb3ZpZGVyIjoiYW5vbnltb3VzIiwicHJvdmlkZXJzIjpbImFub255bW91cyJdfSwidXNlcl9tZXRhZGF0YSI6eyJuYW1lIjoiQW5vbnltb3VzIn0sInVzZXJfdHlwZSI6IiIsImNsaWVudF90eXBlIjoiY2xpZW50X3VzZXIiLCJpc19zeXN0ZW1fYWRtaW4iOmZhbHNlfQ.Fl5G9cH4thkz8QDYPkrAHSQ4DpTLDaQiVIgvQfBm8K_znFOh9L8dmCvmrkJq2GqtEN0EGUQgQFV57xlsGKv1t4nBGAZ91RHMUJGDAgN_Uo4nM6if__IfniHMyfIlYqfqYlAOk9ok8Fh2AhPJp-j-aMAJnKhvMLpICUkKIJUULBdr4jXhcj2AkOsCBuutEbkzRp9sTfmjRSbMkHMmCSX6hxgYYPqa8wRHDdKOQUD8pStL5nxbSR12sKTUM0CP3GhbQ7o_cJDWddHSwrcURiy4uEgNl03dXRXjbpXLHcChKe69BQfXGKW15plTQBbhxremKmEShBRdqMMsTrW07Y7x9w'
  },

  name: '立民渔家院',
  slug: 'linminyujiayuan',

  // 电话和微信，填上之后页面上的按钮会自动出现
  phone: '13352396017',          // 例如 '13900000000'
  wechat: 'Qwe965498725',         // 例如 'linmin123'
  // 老板微信二维码图片：把微信「我的二维码」截图存成 wechat-qr.png，和网页放一起
  wechatQr: 'wechat-qr.png',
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
  formEndpoint: 'https://formsubmit.co/ajax/469750544@qq.com',

  // 订单自动发到微信：需要企业微信机器人或 Server酱，先留空
  webhook: '',

  // 老板设置页（admin.html）的密码
  adminPass: '123789'
};

const ROOM_TYPES = [
  {
    key: 'twin',
    name: '2 人间',
    bed: '双床',
    cap: 2,
    price: { weekday: 160, weekend: 180 },
    rooms: ['101', '102', '103', '104', '105', '106', '107', '108', '109', '110', '111']
  },
  {
    key: 'quad',
    name: '4 人间',
    bed: '两张大床',
    cap: 4,
    price: { weekday: 200, weekend: 210 },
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

// ===== 满房日期 =====
// 把 CONFIG.fullDates 里的 '2026-10-01' 和 '2026-10-01..2026-10-03' 展开成一个日期集合
function expandFullDates(list) {
  const set = new Set();
  (list || []).forEach(item => {
    const s = String(item).trim();
    if (!s) return;
    if (s.indexOf('..') > -1) {
      const parts = s.split('..');
      let cur = parts[0].trim();
      const end = parts[1].trim();
      let guard = 0;
      while (cur && cur <= end && guard < 400) {
        set.add(cur);
        cur = addDays(cur, 1);
        guard++;
      }
    } else {
      set.add(s);
    }
  });
  return set;
}

const FULL_SET = expandFullDates(CONFIG.fullDates);

// 某一天是不是已满
function isFullDate(dateStr) {
  return FULL_SET.has(dateStr);
}

// 一段入住区间里第一个满房的日子，没有就返回空字符串
function firstFullNight(checkIn, checkOut) {
  const nights = nightCount(checkIn, checkOut);
  for (let i = 0; i < nights; i++) {
    const ds = addDays(checkIn, i);
    if (isFullDate(ds)) return ds;
  }
  return '';
}
