# ThreeRT 小说模板

这里有一部完整的六回样书《潮灯》，可以直接运行。先验证它，再替换成你的故事。书名、GitHub 仓库和发布地址在根目录 `threert.json`，目录名 `lantern` 是这个模板的 Rust 包名，可保留。

在生成新书时，没有提供 GitHub 仓库的项目会获得独立的本机标识。即使两本样稿书名相同，在同一站点预览时也各用自己的存档。发布时请保留根目录清单中的 `id`，更换标识会打开新的存档。

## 运行

使用 Rust 1.85 或更高版本，Node.js 22 或更高版本。

```sh
rustup target add wasm32-unknown-unknown
cargo test --manifest-path game/kit/lantern/Cargo.toml
cargo run --manifest-path game/kit/lantern/Cargo.toml
npm --prefix game ci
npm --prefix game run build
python3 -m http.server 8080 --bind 127.0.0.1 --directory game/dist
```

浏览器打开 `http://127.0.0.1:8080/`。点击「改写此处」并使用「不带火种」，第六回点灯时将缺少必要物品。点击「世界」下载 Git bundle，再用 `git clone 路径.bundle 我的版本` 解包。切换分支后重复上面的 Cargo 命令和网页构建即可检验结局。

## 换一本书

1. 编辑 `game/kit/lantern/story/book.rs`。每回包含地名、实体模型、叙述与若干条 `beat!` 事件。一条事件写一行，程序记录行列号。海岛视图建议使用两处以上地点，支持 `village`、`spire`、`cliffs`、`arch`、`forest` 和 `beacon`。
2. 编辑 `game/kit/lantern/src/lib.rs` 中的人物、宝物、地点和事件枚举。`World::act` 检查前提并执行事件，`replay` 判断结局，`parse` 只接受可验证的事件，`atlas` 输出图谱。需同步修改同目录的事件测试和 `story/universe.rs` 的导入。
3. 用 `game/kit/lantern/adapter.js` 定义成员、进度、图谱分组、模型提示和预设改写。更换地图时实现 `view({book,adapter,seek,setCamera})`，返回带 `mode(name)` 与 `draw(frame,dt)` 的对象。帧里有实际事件位置、世界快照、速度、暂停状态以及 Rust 事件字面量。
4. 保留每个故事的稳定事件地址。标准格式是从 1 开始的 `回.幕.事件`。挑战局默认把整本书平分六段，每段都应当有可删除与不可删除的事件。每局先在规则引擎里验证解法。短故事可以通过适配器关闭挑战。
5. 站点发布时将 `game/dist` 的完整内容上传到受控 HTTPS 目录。更新根目录 `threert.json` 的 `web`、`package`、`id` 与 `novel.repo`。浏览器可在无原生客户端的情况下独立使用。Mac 调用需要带 `webApp` 支持的 ThreeRT 客户端和已登录的本机 CLI。

根目录的 `game/engine/rust` 是公用 Rust 运行库，`game/engine` 还提供了时间轴、看图、查看 Rust 源文件、分支和本地模型的接口。`game/tools` 负责生成校验过的资源包。无需 TypeScript 或外部模型就可以运行这本书。
