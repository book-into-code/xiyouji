# 万象西行 · ThreeRT 小说游戏

[跟随队伍](https://books-into-code.github.io/xiyouji/play/?speed=4) · [全程山河](https://books-into-code.github.io/xiyouji/play/?view=sky&pause) · [劫变挑战](https://books-into-code.github.io/xiyouji/play/?challenge=3) · [六岛航行《潮灯》](https://books-into-code.github.io/xiyouji/play/lantern/)

玩家可以一直在云上看，也可以在一个事件发生时，改变它，看看这部书还能不能走到结局。原著、被改坏的世界和后来修好的世界都能各自重播。

## 第一局

1. 选「全程」，在地图上点火焰山。跟随镜头会落到取经人身边。拖动旋转视角，滚轮或双指调整缩放，双击复位。
2. 点「一分钟速通」按 32 倍速前进，或用 128 倍速快速查看结局。演算仍逐条检查事件。空格控制播放，左右方向键逐事件移动，`G` 打开回目，`R` 改写当前一步。
3. 点「图谱」读当前幕的前因后果，可以从图谱回到对应事件。原著图谱保留了整部原书，即使当前分支已经在途中停下。
4. 点「源码」看高亮的 Rust。点事件名进入对应的规则代码，点人物、法术、宝物或身份名查看它们在 Rust 枚举中的定义，点左上角上一个位置回去。点行号可跳回场景。有覆盖时先显示分支源码，点其中的事件地址读原文。
5. 另开「劫变挑战」。六个事件面临消失，只能花三张护符。看看此时谁持有法宝、谁学会了法术，再决定是否保护这一步。每局可以点一次「窥因」，提前看到删掉该事件的后果。结算可同局重试，也可把已产生的改动存成分支。

![劫变会打断自动行程](../docs/west-challenge.webp)

## 读代码与改写

[第二十七回的源码](https://books-into-code.github.io/xiyouji/play/?pause&event=27.5.3&panel=source)打开后只有代码和位置。点文件名或按 `⌘P` / `Ctrl+P` 临时打开查找，输入 `v06.rs`、`src/journey.rs:139`、`:56`、`转身` 或 `31.5.4`。点路径后的数字或按 `⌘G` / `Ctrl+G` 直接定位行号。按退格键可回到前一处，Esc 关闭。

![源码直接定位到转身事件](../docs/west-source.webp)

[改写这一步](https://books-into-code.github.io/xiyouji/play/?pause&event=27.5.3&panel=edit)在独立窗口进行。手动输入一个有类型的事件，按「预演」检查后文。也可以跳过，或恢复原书的事件。游戏展示当前分支与建议的差异，只有「保存为 Git 分支」才会创建新世界。

| 改动 | 实际结果 |
| --- | --- |
| 不改动 | 1,331 步，走完百回，十项合卷检查通过 |
| 跳过 `27.5.3` 的 `转身(悟空, 同行, 离队)` | 到 `31.5.4` 时，悟空一直「同行」，无法从「离队」回到「同行」 |
| 在上个世界继续跳过 `31.5.4` | 1,329 步，十项检查仍通过 |
| 在原著中同时跳过 `61.5.1` 和 `61.5.2` | 经书传入东土，仍有合卷条件未达成 |
| 把法术写成 `施展(悟空, 金箍棒)` | 金箍棒属于宝物，输入在推演前就会被拒绝 |

![编辑时查看差异和首个冲突](../docs/west-editor.webp)

## 平行世界与 Git

游戏用 isomorphic-git 把 Git 对象和引用持久化到浏览器的 IndexedDB。初次打开会从可重建的源码快照创建独立仓库，`main` 是起点，每次保存新建一个 `world/<提交号前十二位>`。父提交取自当前世界。相同位置可以向不同方向分岔。保存时由 Rust 把校验过的枚举值写成 [story/universe.rs](story/universe.rs)，原书正文保持完整。举例来说，留下悟空又略去归队的源文件会包含下面两行。

```rust
("27.5.3", None),
("31.5.4", None),
```

仓库已迁入 [Books Into Code](https://github.com/books-into-code)。浏览器按域名隔离数据，新站不会自动显示旧站的本地分支。如果旧版页面还开着，请先在「世界」里导出 Git 存档，再关闭页面。已下载的 `xiyouji.bundle` 仍可按下文克隆。

点「世界」可以比较、回放和下载。`xiyouji.bundle` 是包含所有本地分支、提交和重建源码的标准 Git v2 bundle。`HEAD` 指向导出时选择的世界。它的历史从这本书的源码快照开始，不含 GitHub 项目的历史、已编译资源和文档截图。游戏不会把私人改动推到公共仓库。

```sh
git clone xiyouji.bundle 我的西游
cd 我的西游
git branch -a
git log --oneline --graph --decorate --all
git diff origin/main HEAD -- game/story/universe.rs
git fsck --strict --full
cargo run --quiet --locked --manifest-path game/rules/Cargo.toml > world.json
node -e 'const {passed, steps, checks, conflict, edits} = require("./world.json"); console.log({passed, steps, checks, conflict, edits})'
```

克隆后也可以按照下节重新生成当前分支的网页。第一次运行 Cargo 可能需要取依赖。编译他人的仓库前先审阅源码。浏览器按站点、书籍和 Rust 书稿版本区分存档，清除站点数据或更换浏览器会失去这里的分支。更新书稿或换设备前建议先导出。网页与客户端各自保存，跳转只带当前世界的事件位置和累计改写。

## 本地构建

在 `xiyouji` 仓库根目录使用稳定版 Rust、Node.js 24、npm 和 Git。

```sh
rustup target add wasm32-unknown-unknown
npm --prefix game ci
npm --prefix game run build
python3 -m http.server 8080 --bind 127.0.0.1 --directory game/dist
```

打开 `http://127.0.0.1:8080/`。第二本书在 `/lantern/`。需要支持 WebGL 2 和 WebAssembly 的现代浏览器，持久化存档还需允许 IndexedDB。构建的两个站点可以分别发布到 HTTPS 静态目录。

| 地址参数 | 效果 |
| --- | --- |
| `?chapter=59&pause` | 停在火焰山以东 |
| `?speed=32&view=sky` | 全程视角速通 |
| `?event=27.5.3&pause&panel=source` | 定位书中该事件并高亮 Rust |
| `?event=27.5.3&pause&panel=edit` | 直接改写 |
| `?challenge=3` | 重演指定种子的劫变 |

## 把另一本书做成游戏

```sh
node game/tools/new-book.js ../my-book 我的书
cd ../my-book
npm --prefix game ci
npm --prefix game run build
npm --prefix game test
python3 -m http.server 8081 --bind 127.0.0.1 --directory game/dist
```

可在书名后提供 `owner/repo`，为独立仓库生成项目标识与 Pages 默认地址。脚本只写入新目录。生成物里有一部完整的原创短篇《潮灯》，六座岛、三名船员、物品、承诺、三十条事件和自己的结局。先跑通，再照[作者指南](kit/lantern/README.md)替换正文、人物、动作、约束和地图。作者仍需设计每部书的事件和景观。

![潮灯有自己的地图、故事状态和 Git 存档](../docs/west-lantern.webp)

| 位置 | 分工 |
| --- | --- |
| [engine/rust](engine/rust/src/lib.rs) | 公用 Rust 运行库。解析有界改写，拒绝未知或重复位置，顺序执行，生成覆盖源码、每步差量和首个冲突，并提供 Wasm 接口。 |
| [rules](rules/src/lib.rs) | 西游记适配器。复用原书的 `Event`、`State::act`、`State::finish`、[事件签名](../src/bin/atlas/spec.rs)和[状态镜像](../src/bin/atlas/mirror.rs)。 |
| [story/journey.js](story/journey.js) | 将人物身份、法术、持宝人、未了因缘和历难投射到地图。规则判定仍由 Rust 执行。 |
| [engine](engine) | 通用镜头接口、时间轴、挑战、文件定位、图谱、编辑、Git 仓库和本机能力接口。每次重放使用新的 Wasm 实例。 |
| [view](view) | 西游三维景观、角色、特效与镜头。38 处路线地标外加凌霄殿、龙宫和方寸山。多幕共享一地，回程可以重访同一地点。 |
| [kit/lantern](kit/lantern) | 独立样书，使用通用[海岛地图](engine/islands.js)和[图谱](engine/atlas.js)，具备自己的 Rust 状态机。 |
| [tools](tools) | 绑定事件与实际源文件行列，构建网站和 ThreeRT 清单。源文件、原著图谱、阅读器和 Wasm 一起打包。 |

改写语义有意限定在既有事件地址。原书决定后续的事件序列，规则决定下一步是否可执行。中断的世界可以继续修复，能抵达终点的世界还要单独接受合卷检查。修改事件不会自动改写正文、凭空生成新剧情或增加地图模型。要添加新的法术、行动类别或道路，直接修改 Rust、书稿或三维适配器并重新构建。

## 本地 Agent 与 ThreeRT

网页不要求登录或模型密钥。想批量建议改动，可以在「改写此处 → 本机 Agent」粘贴已有结果，或跳转至[支持本机模型的 macOS 客户端](macos/README.md)。下面是一次建议的完整格式。

```json
[
  {"at":"27.5.3","code":null},
  {"at":"31.5.4","code":null}
]
```

`null` 表示跳过，字符串必须是签名允许的 Rust 事件字面量。单次建议最多 32 条，整个世界最多覆盖 256 条，输入总量不超过 64 KiB。模型只提出数据变更，游戏不会编译或执行返回的任意代码。

## 验证

```sh
cargo test --offline --locked
cargo test --locked --manifest-path game/engine/rust/Cargo.toml
cargo test --locked --manifest-path game/rules/Cargo.toml
cargo test --locked --manifest-path game/kit/lantern/Cargo.toml
npm --prefix game run build
npm --prefix game test
npm --prefix game run smoke
```

最后一条使用本机 Chrome 或 Chromium，可通过 `CHROME` 指定路径。测试会在临时浏览器里实际通关、触发胜负、跳转源码与图谱、创建两代 Git 分支、导出后用系统 Git 克隆，并在临时目录里重新运行 Rust 判定。默认仅加载本机构建。只对自己信任的部署地址使用 `GAME_URL`，测试会执行站点导出仓库里的 Cargo 工程。
