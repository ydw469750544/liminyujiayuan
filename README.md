# 立民渔家院 · 在线预订站

一套纯静态的预订页面，不需要服务器、不需要数据库、不需要备案域名，直接传到 Cloudflare Pages 就能用，费用 0 元。

## 文件说明

| 文件 | 作用 | 需要改吗 |
|---|---|---|
| `data.js` | 名称、电话、微信、价格、房号、后台密码 | **要**，改这一个就够 |
| `index.html` | 顾客看到的预订页 | 不用 |
| `admin.html` | 老板后台，看订单、确认、取消 | 不用 |
| `app.js` / `admin.js` | 页面逻辑 | 不用 |
| `style.css` | 配色和排版 | 不用 |

## 上线前必改的 4 处（都在 data.js）

1. `phone`：填手机号，页面上的“打电话”按钮才会出现
2. `wechat`：填微信号，下单成功后会出现加微信的按钮
3. `address`：填地址，会显示在页脚
4. `adminPass`：后台密码，默认 `1234`，务必改掉

## 价格怎么改

价格在 `ROOM_TYPES` 里，每类房型一组：

```js
price: { weekday: 180, weekend: 200 }
```

- `weekday`：周日到周四
- `weekend`：周五、周六
- 想改哪几天算周末，改上面的 `weekendDays: [5, 6]`（0=周日，5=周五，6=周六）

`priceMode` 决定这是每人价还是每间价：

- `'per_person'`：每人每晚，总价 = 单价 × 人数（现在的设置）
- `'per_room'`：每间每晚，总价 = 单价 × 间数

**这一项一定要确认清楚**，报错价会直接影响顾客信任。

## 上传到 GitHub Pages（完全免费，国内能打开）

1. 注册 GitHub 账号：https://github.com/signup
2. 右上角 **+** → **New repository**
3. Repository name 填 `liminyujiayuan`，选 **Public**，点 **Create repository**
4. 仓库页面点 **Add file** → **Upload files**
5. 把本文件夹里的 8 个文件全选拖进去（`.nojekyll`、`index.html`、`admin.html`、`app.js`、`admin.js`、`data.js`、`style.css`、`README.md`），点 **Commit changes**
6. 仓库 **Settings** → 左侧 **Pages**
7. Source 选 **Deploy from a branch**，Branch 选 **main**，目录选 **/(root)**，点 **Save**
8. 等 1–2 分钟，页面顶部会出现 `Your site is live at https://你的用户名.github.io/liminyujiayuan/`

注意：仓库必须是 **Public**，免费账号的 Pages 不支持私有仓库。更新内容时重复第 4 步补传同名文件即可。

## 上传到 Cloudflare Pages（国内打不开 workers.dev / pages.dev，仅作备用）

1. 登录 https://dash.cloudflare.com
2. 左侧 **Workers & Pages** → **Create application** → **Pages** → **Upload assets**
3. 项目名填 `linminyujiayuan`
4. 把本文件夹里的所有文件一起拖进去（不是拖最外层文件夹，要拖里面的文件）
5. 点 **Deploy site**
6. 地址就是 `https://linminyujiayuan.pages.dev`

以后改价格：回到项目 → **Create new deployment** → 重新拖一次文件，几十秒生效。

## 订单怎么到你手里

这是这套方案最关键的短板，必须处理：**顾客在自己手机上下单，订单存在他手机的浏览器里，你的后台看不到。**

三个解决办法，按推荐顺序：

### 1. 订单自动发到邮箱（免费，推荐）

去 `data.js` 里填：

```js
formEndpoint: 'https://formsubmit.co/ajax/你的邮箱@qq.com'
```

顾客下单后，订单会自动发一封邮件到你邮箱。第一次提交时 FormSubmit 会发一封激活邮件，点一下链接就通了。之后每笔订单都进邮箱，手机上就能看。

### 2. 顾客把订单发给你

下单成功后页面会显示一段订单文字，顾客点“复制”，发到你的微信。稳，但靠顾客配合。

### 3. 升级到真后台（要动代码）

用 Cloudflare D1 存订单，Workers 提供接口，那才是真正的多端同步。到那一步跟我说，我把后端补上。

## 已知限制

- 房态日历算的是**这台设备上**的订单，不是全店真实房态。等接了 D1 才是真实库存。
- 页面没有在线支付，是“提交申请 + 老板确认”的模式。要在线收款需要营业执照和微信支付商户号。
- 顾客入住仍需按当地规定实名登记，这套系统不替代公安的登记系统。

## 本地预览

直接双击 `index.html` 就能看。改了 `data.js` 刷新一下即可。
