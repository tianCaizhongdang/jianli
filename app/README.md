# 食相 V2 · 前端源码

> 食相，看懂你吃成了什么。

面向中餐 / 外卖场景的 AI 饮食结构诊断 App 演示前端。当前版本为 **V2.0 演示版**，纯静态 HTML + CSS + JavaScript，**无需 npm、无需构建、无第三方运行时依赖**。

后端接入请先看：**[BACKEND_HANDOFF.md](./BACKEND_HANDOFF.md)**。

---

## 快速运行

```bash
cd shixiang-v2-frontend
python3 -m http.server 8900
# 浏览器打开 http://127.0.0.1:8900/
```

也可以直接双击 `index.html` 打开（纯静态）；但仍建议用本地 HTTP 服务，行为与线上一致。

移动端/桌面端都适配：桌面浏览器会在页面中央显示 390 × 844 手机框，手机浏览器全屏显示。

---

## 目录结构

```text
index.html                 页面入口与脚本加载顺序
css/
  app.css                  全部样式（设计令牌、组件、手机框、页面样式）
js/
  data.js                  静态数据：食物库、膳食分类、套餐、会员权益、徽章
  store.js                 本地状态、热量预算、localStorage、演示数据
  ui.js                    图标、路由、Tabbar、弹层、Toast、图表小组件
  screens-auth.js          隐私后登录、新用户建档
  screens-home.js          首页、体重、日期报告、今日饮食结构、目标、对比、分享
  screens-ai.js            AI 拍照、识别结果、食物详情、修正、建议、记录详情
  screens-team.js          减重战队、队员状态、踢人、全服排行榜
  screens-me.js            我的、身体档案、会员、订单、徽章、成就殿堂、设置
  app.js                   启动流程、舞台缩放、演示控制
assets/
  meal.svg                 演示相机画面使用的本地餐食图
tools/                     可选的自动化测试与构建脚本（Node 18+，不参与线上运行）
```

当前主流程页面：

- 5 个底部 Tab：**首页 / 膳食结构 / AI 拍照（居中）/ 组队 / 我的**
- 首页：深色体重卡 + 本周周报 + 时间线
- 膳食结构：完整膳食宝塔与结构诊断
- 组队：减重战队排位赛、踢人、全服排行榜
- 我的：徽章、成就殿堂、会员、档案、设置

---

## 演示数据

所有数据默认存在浏览器 `localStorage`，key 为：

```text
ai_weight_demo_v1
```

首次使用可以走「隐私 → 登录 → 建档」流程；也可以在「我的 → 演示控制台」或组队页注入演示数据。

注入演示数据会生成近 7 天饮食与体重、演示战队、排行榜数据，便于路演。

> 后端接入时请勿在生产环境自动调用 `Store.seedDemoData()`。

---

## 测试（可选）

测试脚本只依赖 Node 18+ 与本机 Chrome / Chromium / Edge，不需要 `npm install`。

```bash
node tools/smoke.mjs     # 端到端冒烟：49 / 49
node tools/audit.mjs     # data-act / 路由死链审计，未捕获异常 0
node tools/bundle.mjs    # 生成单文件版 AI减重Demo-单文件版.html
node tools/flows2.mjs    # PRD 关键分支
node tools/shots.mjs     # 页面截图
```

浏览器不在默认路径时：

```bash
CHROME_BIN="/path/to/chrome" node tools/smoke.mjs
```

---

## 说明

- 当前登录、支付、AI 识别、Apple 健康同步均为**本地演示**，没有真实网络请求。
- 所有健康相关文案保留「可能 / 仅供参考 / 不构成医疗或营养诊断建议」。
- 单文件版不包含在本源码包中，可用 `node tools/bundle.mjs` 生成。
- `v1_backup/` 是旧版对照备份，未放入本代码包，避免后端同学误用旧路由。
