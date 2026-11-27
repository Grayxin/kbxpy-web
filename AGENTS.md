# AGENTS.md

本文档面向协助开发与修改本项目的 AI Agent，提供项目结构、核心架构、SWF 资产约定及常见修改防踩坑指南。

---

## 1. 项目概览

本项目是将经典 Flash 游戏 `狂扁小朋友.swf`（SWF v6 / AVM1）无损反编译提取资源后，使用**纯原生 HTML5 Canvas 2D + ES Modules + Web Audio API** 重写的 Web 版本，**不依赖 Flash / Ruffle**，无构建工具依赖（零打包，直接静态 HTTP 服务运行）。

- **作者署名要求**：所有标题画面、结算界面、页面标题与版权/制作人位置均统一署名为 **`Gray`**，**严禁**引入原版 SWF 中的 Newgrounds 广告或第三方赞助商开场/结尾动画。
- **核心技术栈**：Python 3 + Pillow（离线资源提取）、原生 JavaScript（ES Modules）、HTML5 Canvas 2D（`Path2D` 矢量渲染）、Web Audio API。

---

## 2. 目录结构与模块职责

```text
.
├── 狂扁小朋友.swf              # 原始 SWF 文件（仅作为资源提取源，运行时不加载）
├── 启动Web版.bat               # Windows 一键启动脚本（纯 ASCII + CRLF，支持 Python / PowerShell 零依赖自动降级）
├── tools/
│   ├── extract_swf.py          # SWF 反编译资源提取脚本（导出矢量、位图、音频、精灵与 ActionStop）
│   └── serve.ps1               # Windows 自带 PowerShell 零依赖静态 HTTP 服务器（兜底免装 Python）
└── web-game/                   # 原生 Web 游戏根目录
    ├── index.html              # 主页面外壳、工具栏与招式提示（署名 By Gray）
    ├── css/style.css           # 街机风 UI 样式
    ├── assets/                 # 由 tools/extract_swf.py 生成，一般不手改
    │   ├── swf_assets.json     # 1167 个矢量图形 + 657 个精灵时间轴 + ActionStop 帧数据
    │   ├── images/             # 161 张原版 PNG 位图（bmp_<cid>.png）
    │   └── audio/              # 74 个原版 MP3/WAV 音效与 BGM
    └── src/
        ├── main.js             # 入口加载器、按钮事件与固定 30 FPS 主循环（暴露 window.__GAME__）
        ├── swfRenderer.js      # 纯 Canvas2D SWF 矢量 & MovieClip 时间轴渲染引擎
        ├── audio.js            # Web Audio API 音效池与 BGM 切换管理
        ├── input.js            # 键盘输入、双击方向键疾跑、连招输入缓冲
        ├── entities.js         # PlayerEntity / EnemyEntity / PropEntity / FXEntity 与战斗状态机
        ├── waves.js            # 9 大区域波次触发配置、敌人生成表、交互道具初始位置
        └── game.js             # 主游戏状态机（title/playing/paused/ending/gameover）、卷轴相机、2.5D 排序与 HUD
```

---

## 3. 核心架构与开发约定

### 3.1 帧率与坐标系
- **逻辑分辨率**：`640 × 480`，主循环采用固定 `30 FPS`（`1000 / 30 ms`）逻辑步长，严格对齐原版 SWF 动画帧率。
- **2.5D 坐标系**：
  - 世界空间沿用 `Sprite 1745` 坐标，画布垂直偏移 `WORLD_OFFSET_Y = 87.1`。
  - 地面可行走 Y 轴范围：`WORLD_MIN_Y = 205` 到 `WORLD_MAX_Y = 395`。
  - 实体阴影绘制在 `(x, y)`，实体本体绘制在 `(x, y - z)`（`z >= 0` 表示离地高度）；每帧按 `y` 从小到大排序绘制实现 2.5D 遮挡。

### 3.2 关键 SWF 精灵 ID（`cid`）速查
修改美术、角色或场景道具时可直接复用以下已提取的 `cid` / 导出名：

| 类别 | `cid` / ExportName | 说明 |
| --- | --- | --- |
| 主角 | `370` / `'dude'` | 含 `stand`, `walk`, `dash`, `punch1_1~4`, `punch2_1~3`, `uppercut`, `jugglehit1~3`, `dashpunch`, `dashslam`, `crazy`, `grab`, `throw`, `powerup`, `knuckles`, `die` 等 38 个标签 |
| 小朋友 | `815` / `'kid'` | 普通/沙坑/足球/忍者/头盔/ATV 敌人通用骨架 |
| 小朋友换装子元件 | `501`（衣服，59 帧）<br>`529`（帽子，25 帧） | `501`: `0~35` 普通，`36~44` 运动，`45~58` 忍者；`529`: `0~24` 各类帽子/发型/头盔 |
| 小 Boss / 大 Boss | `621` / `'sunchips'`<br>`689` / `'boss1'` | 太阳薯片小 Boss（篮球场）、最终大 Boss（终点） |
| 特效 & 阴影 | `924` / `'fx'`、`46` / `'shadow'` | `impact1~3`, `rageimpact`, `blood1~2`, `dust1~2`, `shockwave`, `explosion1`, `atv_explode`, `ragesmoke` |
| 场景图层 | `1400`（天空）、`1745`（主世界）、`1744`（前景 `bg0`） | `1745` 涵盖从游乐场到终点约 14,000px 的完整静态地图 |
| 交互道具 | `1645`（摇摇猫 `object5`）、`1663`（垃圾桶/煤气罐/割草机）、`1717`（篮球/足球）、`1731`（补血包） | 摇摇猫 `1645` 需固定动物皮肤 `1642->0` 与骑手 `1635->0/1`；`1663` 需固定 `1655`（0垃圾桶/4煤气罐/5割草机）；`1717` 需固定 `1558`（0篮球/1足球）；`1731` 需停在 `'on'` |
| 提示 UI | `1857` | 波次清空后的 `GO ->` 推进箭头 |

### 3.3 防踩坑指南（修改前必读）
1. **防止子元件闪烁变装**：`swfRenderer.js` 已支持 `ActionStop`（`def.st`）自动停帧与 `mc.setSubClipFrame(cid, frameIdx)` 向下继承。新增使用 `kid` 精灵的 NPC 时，**必须**调用 `setSubClipFrame(501, ...)` 和 `setSubClipFrame(529, ...)` 固定衣服和帽子帧号。
2. **静态场景转动态交互物体**：如果要把 `Sprite 1745` 里的某个静态物体改成可交互 `PropEntity`，**必须**先将其 `name` 加入 `web-game/src/game.js` 中的 `WORLD_BG_HIDDEN` 数组，避免原静态图与动态实体重叠（参考 `object5` 弹簧摇摇猫的做法）。
3. **`kid` 行走帧陷阱**：SWF 中 `kid (815)` 的 `soccerwalk`、`ninjawalk`、`helmetwalk` 是空脚本帧，所有小朋友兵种的行走统一使用 `'walk'` 标签。
4. **隐藏碰撞盒**：`swfRenderer.js` 中的 `HIDDEN_IDS`（如 `1467`）和 `HIDDEN_NAMES`（如 `zone`, `mask`, `limit_topleft`）用于隐藏原版调试/碰撞框，新增场景渲染时注意不要解除隐藏。
5. **音频触发限制**：浏览器要求用户交互后才能解锁 `AudioContext`，播放音效前需确保 `audio.unlock()` 已执行（`game.js` 已在键盘和点击回调中处理）。
6. **严禁广告回归**：不要重新启用 `1396`（原版片头含 Newgrounds 广告）、`1990`（原版结局含作者广告）或 `2106`（原版 GameOver 含广告按钮）作为界面背景。

---

## 4. 常用开发与验证命令

### 启动本地开发服务器
由于前端通过 `fetch()` 加载 `swf_assets.json` 与 ES Modules，不能用 `file://` 直接打开，请启动本地静态服务：
```powershell
python -m http.server 8765 --directory "web-game"
```
启动后访问 `http://localhost:8765`。

### 重新提取 SWF 资源（仅在修改 `tools/extract_swf.py` 后需要）
```powershell
python tools/extract_swf.py
```

### 调试技巧
- 浏览器控制台可通过 `window.__GAME__` 直接访问当前 `Game` 实例（例如调整 `player.x`、`player.rage`、切换 `mode` 或检查 `enemies` / `props` 状态）。
- 修改代码后在浏览器按 `Ctrl + F5` 强制刷新验证，确保 Console 无报错。
