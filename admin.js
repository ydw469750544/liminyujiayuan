/* ============================================================
   立民渔家院 · 老板后台
   ============================================================ */

const $ = (id) => document.getElementById(id);
const KEY = 'lm_admin_ok';

function gatePass() {
  const pw = $('pw').value.trim();
  if (pw === CONFIG.adminPass) {
    sessionStorage.setItem(KEY, '1');
    openPanel();
  } else {
    alert('密码不对');
    $('pw').value = '';
  }
}

function openPanel() {
  $('gate').hidden = true;
  $('panel').hidden = false;
  const d = new Date();
  $('dateLine').textContent = `${d.getFullYear()} 年 ${d.getMonth() + 1} 月 ${d.getDate()} 日 · ${ROOM_TYPES.map(t => t.name + ' ' + t.rooms.length + ' 间').join(' / ')}`;
  render();
}

function render() {
  const orders = loadOrders();

  const pending = orders.filter(o => o.status === 'pending');
  const confirmed = orders.filter(o => o.status === 'confirmed');
  $('stPending').textContent = pending.length;
  $('stConfirmed').textContent = confirmed.length;
  $('stMoney').textContent = money(confirmed.reduce((s, o) => s + Number(o.total), 0));

  if (!orders.length) {
    $('list').innerHTML = '<div class="empty">暂时没有订单。<br>顾客在这台设备上下单后会显示在这里。</div>';
    return;
  }

  const map = { pending: '待确认', confirmed: '已确认', cancelled: '已取消' };

  $('list').innerHTML = orders.map(o => `
    <div class="ord">
      <div class="top">
        <span class="id">${o.id}</span>
        <span class="st ${o.status}">${map[o.status] || o.status}</span>
      </div>
      <div class="kv">
        <b>${o.typeName}</b> × ${o.roomCount} 间 · ${o.guests} 人<br>
        ${o.checkIn.replace(/-/g, '/')} → ${o.checkOut.replace(/-/g, '/')}（${o.nights} 晚）<br>
        房费 <b>${money(o.total)}</b> · ${CONFIG.mealNote}<br>
        ${o.name} · <a href="tel:${o.phone}" style="color:var(--sea)">${o.phone}</a>${o.remark ? '<br>备注：' + o.remark : ''}
      </div>
      <div class="acts">
        ${o.status !== 'confirmed' ? `<button class="ok" data-act="confirm" data-id="${o.id}">确认接单</button>` : ''}
        ${o.status !== 'cancelled' ? `<button class="no" data-act="cancel" data-id="${o.id}">取消</button>` : ''}
        <button data-act="copy" data-id="${o.id}">复制</button>
      </div>
    </div>
  `).join('');

  $('list').querySelectorAll('button[data-act]').forEach(b => {
    b.addEventListener('click', () => {
      const orders = loadOrders();
      const o = orders.find(x => x.id === b.dataset.id);
      if (!o) return;
      if (b.dataset.act === 'confirm') o.status = 'confirmed';
      if (b.dataset.act === 'cancel') {
        if (!confirm('确定取消这个订单？取消后房间会重新放出。')) return;
        o.status = 'cancelled';
      }
      if (b.dataset.act === 'copy') {
        const text = `${o.id} ${o.typeName}×${o.roomCount}间 ${o.checkIn}至${o.checkOut} ${o.guests}人 ${o.name} ${o.phone} ${money(o.total)}`;
        navigator.clipboard?.writeText(text);
        b.textContent = '已复制';
        setTimeout(() => b.textContent = '复制', 1500);
        return;
      }
      saveOrders(orders);
      render();
    });
  });
}

$('pwBtn').addEventListener('click', gatePass);
$('pw').addEventListener('keydown', e => { if (e.key === 'Enter') gatePass(); });

if (sessionStorage.getItem(KEY) === '1') openPanel();
