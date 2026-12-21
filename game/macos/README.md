# ThreeRT Remix for macOS

网页已包含游戏、Rust 规则、源码跳转和 Git 分支。在自己的 Mac 上调用 Codex 或 Claude Code，或直接生成本地裸仓库时，再使用这里的开发构建。

[ThreeRT.patch](ThreeRT.patch) 以 [ThreeRT 的 b2fc3fd5](https://github.com/meshy-dev/ThreeRT/tree/b2fc3fd5eac3687d4e651f9e96a80ddb2fcb2976) 为基线，包含 Swift 实现、协议说明和测试。它是本项目的扩展，尚未随 ThreeRT 官方客户端发布。上游代码沿用 [MIT 许可](ThreeRT-LICENSE.md)。

## 构建独立客户端

在 Apple Silicon Mac 上使用 macOS 14 或更新版本，准备 Xcode 16+、XcodeGen、Node.js 24、npm、Git 和 Rust。下面的命令在 `xiyouji` 仓库根目录执行。指定一个还不存在的目录。

```sh
rustup target add aarch64-apple-darwin
sh game/macos/build.sh ../ThreeRT-remix
open "../ThreeRT-remix/macos/build/ThreeRT Remix.app"
```

脚本拉取指定的公开提交，先检查补丁，再构建应用并给本地副本做临时签名。它不会替换 `/Applications/ThreeRT.app`。`ThreeRT Remix.app` 使用独立的应用标识、资料库和缓存，关闭 Sparkle 更新，只注册 `threert-remix` 链接。已有安装继续处理 `threert` 链接。

如果已经有应用了，打开 [悟空接过贬书的那一步](https://books-into-code.github.io/xiyouji/play/?pause&event=27.5.3&panel=edit)，点「本机 Agent → 在 ThreeRT 中打开」。首次进入时在项目详情下载游戏，也可从客户端的 Add a GitHub Project 输入 `books-into-code/xiyouji`。下载完可从资料库打开。

## 一次改写

1. 先在终端安装、登录自己选择的 Codex 或 Claude Code。客户端在 `~/.local/bin`、`/opt/homebrew/bin`、`/usr/local/bin`、`~/.npm-global/bin` 中寻找命令。检测到命令只表示文件存在。
2. 在客户端点「改写此处 → 本机 Agent」，选择工具，输入想改变的事。例如「悟空不离队，同时修正他归队的事件，保留其他情节」。
3. 「审阅并调用」会弹出原生确认框，列明 GitHub 项目、具体程序、可能产生的费用和完整请求。确认一次只启动一次。模型服务可能收到书稿片段、已有改动和输入的意图，按自己的登录账户计费。可随时停止。
4. 模型返回事件数组。游戏先解析再重放，展示差异和第一处冲突或结局。只有按下「保存为 Git 分支」才会保存建议。模型无法从这套接口选择命令、工作目录、仓库或文件路径。
5. 在「世界」选择「存储 Git bundle」或「导出 Git 裸库」。裸库在选定目录中使用新的名称，禁用钩子，不检出文件。可用 `git -C "/path/ThreeRT-xxxx.git" branch -av` 查看。

网页和客户端使用同一个 `files.json` 对应的游戏包，各有独立存档。打开客户端的链接只携带版本、事件位置和累计改动，使用 URL 转义的 Base64，限 7,000 个编码字符。链接内容可读，请勿写入秘密。客户端先核对书稿版本并用 Rust 校验改写，已有同样内容时复用分支，否则以本地原著为父提交生成「来自网页」。需要完整历史时请导出 Git bundle。

## 在其他书里使用

清单里的 `webApp.version` 为 1。Mac 用 WKWebView 运行校验后的 HTML 和 WebGL，在项目独立的数据存储里持久化。未声明 `webApp` 的原有项目仍走原本的原生渲染流程。桥接只对申请能力的包开放，检查活动窗口、来源和主框架。详见补丁中的 `docs/WEB-PACKAGES.md`。

| 能力 | 内容 |
| --- | --- |
| `localHarness` | 用 `info` 查询工具，`generate` 审阅并执行一次，`cancel` 取消。输入上限 48 KiB，输出上限 128 KiB，超时 150 秒。临时目录运行，固定参数，提示只经标准输入传递。 |
| `saveBundle` | 经系统保存面板存储至多 24 MiB 的 Git v2 bundle。 |
| `exportGit` | 用户选择父目录。系统 Git 从 bundle 创建新裸库，执行 `fsck --strict --full`，去掉临时远端并在 Finder 中选中。 |

## 本地验证

先从本仓库根目录构建网页游戏。以下测试只运行临时替身，不会启动已安装的模型程序。集成测试需要图形会话。

```sh
host=../ThreeRT-remix/macos
swiftc -parse-as-library "$host/ThreeRT/LocalHarness.swift" "$host/tests/harness.swift" -o "$host/build/test-harness"
"$host/build/test-harness"
swiftc -parse-as-library "$host/ThreeRT/WorldArchive.swift" "$host/tests/archive.swift" -o "$host/build/test-archive"
"$host/build/test-archive" /path/to/xiyouji.bundle
swiftc -parse-as-library "$host/ThreeRT/"{LocalHarness,WebPlayer,WebPackage,WorldArchive}.swift game/tests/macos.swift -o "$host/build/test-game"
"$host/build/test-game" game/dist
```

集成测试会加载真实 WKWebView，检查 WebGL、Wasm、本地 Git 持久化、网页位置交接、来自嵌入页的拒绝、单次确认、建议预演和分支重载。
