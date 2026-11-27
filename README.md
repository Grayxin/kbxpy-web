# 狂扁小朋友 · 原生 HTML5 Web 版（Dad 'n Me）

> **By Gray** · 将经典 Flash 游戏《狂扁小朋友》完整反编译提取资源，并使用纯原生 HTML5 Canvas 2D + Web Audio API 重写的现代 Web 版本，**无需 Flash 插件，无需 Ruffle 模拟器**，打开浏览器即可丝滑畅玩。

---

## 项目亮点

- **零 Flash 依赖**：纯原生 JavaScript（ES Modules）+ HTML5 Canvas 2D + Web Audio API 实现，支持所有现代浏览器。
- **100% 原版美术与音效还原**：通过自研 SWF 解析工具无损提取全部 **1,167 个矢量图形**、**161 张位图**、**657 个精灵时间轴动画**及 **74 个原版音效与 BGM**（普通主旋律、狂暴电吉他 BGM、Boss 战 BGM），矢量缩放高清锐利。
- **完整 9 大关卡区域**：游乐场沙坑 → 游乐场围墙（含可击飞的弹簧摇摇猫彩蛋）→ 公园秋千区 → 足球场混战 → 公路货车与 ATV 沙滩车 → 篮球场（太阳薯片小 Boss）→ 药店忍者埋伏 → 煤气罐暴走街区 → 终点最终大 Boss。
- **爽快街机连招与交互**：轻拳四连、重拳三连、上勾拳挑空追打、双击疾跑冲撞、旋风大风车、抓举投掷、煤气罐爆炸、篮球/足球/垃圾桶投掷、医疗包回血与愤怒狂暴模式。
- **纯净无广告体验**：彻底去除原版片头/失败/结局的第三方广告与推广，开局秒进游戏。

---

## 快速开始

### 方式一：Windows 一键启动（推荐，免装 Python）
直接双击项目根目录下的 `启动Web版.bat`，脚本会自动优先使用 Python，若本机未安装 Python 则自动回退到 Windows 自带 PowerShell（`tools/serve.ps1`）零依赖启动本地 HTTP 服务，并自动在默认浏览器中打开 `http://127.0.0.1:8765/`。

### 方式二：命令行启动
确保本机已安装 Python 3（或任意静态文件服务器），在项目根目录运行：

```bash
python -m http.server 8765 --directory web-game
```

然后在浏览器访问：`http://localhost:8765`

> **提示**：由于浏览器安全策略限制，ES Modules 和 `fetch()` 需要通过 HTTP 服务访问，请勿直接双击 `web-game/index.html` 打开。

---

## 按键操作

| 操作 | 按键 | 说明 |
| --- | --- | --- |
| 移动 | `↑` `↓` `←` `→` | 2.5D 自由走位 |
| 疾跑冲刺 | 双击 `←` / `→` 或按住 `Shift` | 疾跑中按 `A` 疾跑重拳，按 `S` 疾跑猛摔 |
| 轻拳（4 连击） | `A` 或 `J` | 快速四段连击，末段击飞 |
| 重拳（3 连击） | `S` 或 `K` | 高伤害重击与击飞 |
| 上勾拳挑空连击 | `A` → `A` → `S`（或 `J` → `J` → `K`） | 将敌人挑至空中后可继续按键空中追打 |
| 旋风大风车 | 同时按 `A + S` | 多段范围旋转重击 |
| 抓举 / 道具互动 | `D` 或 `Space`（空格） | 抓起敌人后再按 `A` 贴脸暴揍、按 `S` 扔飞撞人；靠近篮球/煤气罐/垃圾桶可举起投掷 |
| 暂停 / 静音 | `P` / `Esc` 暂停，`M` 静音 | 也可点击页面顶部工具栏按钮 |

---

## 目录结构

```text
.
├── README.md               # 项目说明文档
├── AGENTS.md               # AI Agent 快速上手开发指南
├── 启动Web版.bat           # Windows 一键启动脚本
├── 狂扁小朋友.swf          # 原始 Flash 源文件（用于离线资源提取）
├── tools/
│   └── extract_swf.py      # SWF 矢量/位图/音频/时间轴反编译提取脚本
└── web-game/               # 原生 Web 游戏本体
    ├── index.html          # 游戏入口页面
    ├── css/style.css       # 页面样式
    ├── assets/             # 提取后的原版资源（swf_assets.json、images/、audio/）
    └── src/
        ├── main.js         # 启动入口与 30 FPS 游戏主循环
        ├── swfRenderer.js  # 原生 Canvas 2D 矢量图形与 MovieClip 动画引擎
        ├── audio.js        # Web Audio API 音效与 BGM 管理器
        ├── input.js        # 键盘与连招缓冲输入模块
        ├── entities.js     # 主角、各类 NPC 敌人、交互道具与特效实体
        ├── waves.js        # 关卡波次与道具坐标配置
        └── game.js         # 游戏状态机、摄像机卷轴、碰撞与 HUD
```

---

## 技术原理简介

1. **资源离线反编译**：`tools/extract_swf.py` 解析 SWF v6 字节流，将 `DefineShape 1/2/3` 边缘记录重构为标准闭合多边形与二次贝塞尔路径，导出全部 `DefineBits` 位图（含 Alpha 通道还原）、`DefineSound` 音轨（MP3 / PCM→WAV）以及 `DefineSprite` 时间轴和 `ActionStop` 停帧信息。
2. **原生矢量动画渲染**：`swfRenderer.js` 将导出的矢量路径预编译为浏览器原生 `Path2D` 缓存，在 Canvas 2D 中实时支持实色/渐变/位图填充、`ColorTransform` 染色、`ClipDepth` 遮罩和嵌套 `MovieClip` 帧同步。
3. **原生游戏逻辑重写**：基于反编译的 ActionScript 核心机制，采用现代模块化 JavaScript 重新实现角色连招、物理抛物线、三段式 NPC 攻击 AI、弹簧摇摇猫互动、波次锁屏推进与愤怒狂暴系统。

---

## 作者

**Gray**
