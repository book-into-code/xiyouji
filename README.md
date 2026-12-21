# 西游记 · Rust 百回重述

> 那天，东海边的石头先睁了眼。

一部可以运行的中文章回小说。每一幕都把新写的白话故事与 Rust 事件放在一起。读到白虎岭，悟空接过贬书，真的离开了队伍。翻到宝象国，程序仍记得他不在。

**全书完结** · 二十卷一百回，501 幕，八十一难。67 件宝物可追溯，175 条因缘均有交代。从花果山第一声石响，到悟空抬手摸了摸额头，正文 71,578 字符（含标点）。

**在线看图**　[西游演算](https://books-into-code.github.io/xiyouji/)：人物、法宝、八十一难、因果、总谱，点到哪里都能就近读原文；「天书」把底层的 Rust 源码逐段摊开。另有[在线阅读器](https://books-into-code.github.io/xiyouji/reader.html)。

**直接阅读**　[离线阅读器](https://github.com/books-into-code/xiyouji/releases/download/v1.0.0/xiyouji.html) · [EPUB 电子书](https://github.com/books-into-code/xiyouji/releases/download/v1.0.0/xiyouji.epub) · [纯文本](https://github.com/books-into-code/xiyouji/releases/download/v1.0.0/xiyouji.txt) · [发行说明与校验值](https://github.com/books-into-code/xiyouji/releases/tag/v1.0.0)

下载 HTML 后用浏览器打开，点「试演 → 人物身份 → 删去这步」，看悟空若从未离队，哪一回会出错。想知道书里的事件怎样约束后文，可以直接读 [DSL 设计](#dsl-设计)。

**[进入三维西行](https://books-into-code.github.io/xiyouji/play/)**　[一分钟看完取经路](https://books-into-code.github.io/xiyouji/play/?speed=32) · [劫变挑战](https://books-into-code.github.io/xiyouji/play/?challenge=3) · [读悟空离队的源码](https://books-into-code.github.io/xiyouji/play/?pause&event=27.5.3&panel=source) · [试玩第二本《潮灯》](https://books-into-code.github.io/xiyouji/play/lantern/)

**网页存档**　新站无法读取旧域名下的分支。旧页面若仍开着，请在旧页点「世界 → 下载 Git bundle」。[查看备份和克隆方法](game/README.md#平行世界与-git)

[![万象西行，队伍走到火焰山以东](docs/west.webp)](https://books-into-code.github.io/xiyouji/play/?chapter=59&pause)

## 万象西行

你在云上看他们自己走。把镜头拉远，可以看见八十一难落在怎样一条路上。跟到近处，能看见谁还在队中、扇子有没有熄掉山火。用 32 倍速，约一分钟走完百回的 1,331 条事件。也可以挑战一局，六次劫变，只有三张护符和一次预知后果的机会。

**试着让悟空留下。** 打开[第二十七回第五幕](https://books-into-code.github.io/xiyouji/play/?pause&event=27.5.3&panel=edit)，点「跳过」。到了第三十一回，悟空要从离队变回同行，可他从未离开。把这个世界保存为 Git 分支，在「看冲突 → 改写此处」再跳过 `31.5.4`，新分支就能用 1,329 步走到经书传入东土。两个世界和原著都还在。

**读规则。** 地图上点「源码」直接读当前那一行。点「转身」能看到 Rust 如何检查旧身份，点行号能回到对应场景。文件名也能点，输入文件名、行号或 `回.幕.事件` 即可定位。

**自己写一本。** 故事与判定写在 Rust，浏览器和 ThreeRT Remix for Mac 共用游戏包。用 `node game/tools/new-book.js ../my-book 我的书` 从六岛航行的样书开始。可直接在网页手改和导出多分支 Git 仓库。需要使用自己登录的 Codex 或 Claude Code 时，再由网页唤起扩展版客户端并逐次确认。

[游戏、Git 与创作指南](game/README.md) · [macOS 扩展与构建](game/macos/README.md) · [另一部书的规则和场景](game/kit/lantern/README.md)

<details>
<summary>看全程地图、劫变和只读代码窗口</summary>

![西行全程与地标](docs/west-map.webp)

![六次劫变中的第一次，等待决定是否使用护符](docs/west-challenge.webp)

![打开第二十七回，代码窗口直接定位高亮悟空离队的一行](docs/west-source.webp)

</details>

## 开卷

小说、命令行、阅读器和图谱只需 Rust 1.85 或更高版本和 Cargo，无第三方依赖，克隆后可离线运行。三维游戏另需 WebAssembly 目标和 Node.js，见[本地构建](game/README.md#本地构建)。

```sh
git clone https://github.com/books-into-code/xiyouji.git
cd xiyouji
cargo run --offline -- 1
cargo run --offline -- verify
cargo run --offline -- read 27..31
cargo run --offline -- trace 34
cargo run --offline -- state 30
cargo run --offline -- find 芭蕉扇
cargo run --offline -- person 悟空
cargo run --offline -- art 七十二变
cargo run --offline -- treasure 紫金铃
cargo run --offline -- omit 27.5.3
cargo run --offline -- threads 柳叶
cargo run --offline -- trials
cargo test --offline
```

`toc` 查看目录，`read all` 输出全书正文，`trace` 逐幕显示实际执行的事件。跳读也从第一回重放前因。

## 离线阅读器与电子书

```sh
cargo run --offline --quiet -- html > xiyouji.html
cargo run --offline --quiet -- epub > xiyouji.epub
cargo run --offline --quiet -- read all > xiyouji.txt
```

**EPUB** 适合手机和电子书阅读器，正文按回分章。卷末的八十一难、宝物流转、前因后果三份索引都可以点回对应的场景。生成器用 Rust 标准库写出 EPUB 3，包含内嵌的矢量封面。

**HTML** 适合对照事件和试演。用浏览器打开生成的文件。书页、图画与索引都已内嵌，断网也能读。允许本地存储时会记住停读的幕次和阅读设置。禁用脚本后可以直接滚动读完整部书。

- 点 **Rust** 对照每幕的事件，展开「幕末人物与未了因缘」查看角色、面貌和已会的法术。点「前因」或「后果」在对应两幕之间跳转。
- 点 **试演**，可以改一条指令，看第一处冲突出现在哪一回。想自己挑一条，打开 Rust 对照后点那一行的「试演」。
- **故事簿** 里有五圣行迹、法术、宝物、因缘与八十一难。查「紫金铃」能看到剥皮亭那一夜的三次易手。
- 按 `/` 搜索全书，左右方向键翻回，`Aa` 调整字号、字体和夜读配色。地址末尾的 `#c27-s5` 直达第二十七回第五幕，`?trace=c27-s5` 同时展开事件和人物状态。

<details>
<summary>展开看第一回书页</summary>

![离线阅读器，第一回「水帘后面有座桥」](docs/reader.png)

</details>

## 西游演算

[在线版](https://books-into-code.github.io/xiyouji/)由 `main` 分支自动构建。本地运行：

```sh
cargo run --offline --release --bin atlas
cargo run --offline --release --bin atlas -- export xiyouji-atlas.html
```

第一行在 `127.0.0.1:7878` 起一个本地服务，第二行输出单文件静态页，断网也能打开。页面数据和源码片段都在构建时从库里取出：改了剧情或规则，重新运行就会更新。

- **人物** 是首页。五位取经人各有一本账：被擒、负伤、离队、变虎，一次一张卡，配原文、难簿上记作第几难、后来怎么脱身、同时落难的还有谁。下面是神通、行囊、身份变化和全书行迹。
- **法宝** 是 67 件宝物的图鉴：每件经过谁的手、在谁手里多久，以及人宝关系网。
- **八十一难** 九难一组，每难附一句原文。
- **因果** 把 175 条伏笔画成从埋下到收束的红线。
- **总谱** 一列一幕，把 501 幕里的难簿、人物处境、神通和宝物持有排成一张谱。
- **天书** 摊开库里的原样源码：`幕!` 宏、`names!` 生成的枚举、`enum Event`、`struct State`、`State::act` 的每一支 `match`、`Status::permits`、编译期的 `assert_abilities`、几处机关、`State::finish` 和 `Journey::rehearse`。代码旁标着它在书里管着的东西，拖动书页可以看任意一回结束时 `State` 的每个字段。

点页面里的任何一回、一件宝物或一个人名，右侧会抽出一卷侧卷，当前页面原地不动。侧卷里读那一幕原文，朱批所指的段落已经标出，可以往前、往后接着读，也可以从侧卷里继续点下去。顶上的来路记着走过的每一卷，‹ 退回上一卷，Esc 收起；要真正跳转，点「整页打开」。

![人物页：点悟空第二次被擒，侧卷展开第三十三回原文](docs/atlas-people.webp)

![天书：拖到第二十七回结束时，State 的每个字段与改动它的指令](docs/atlas-rust.webp)

<details>
<summary>展开看更多截图</summary>

![天书·规则：State::act 中「转身」一支，旁注每条检查与改动](docs/atlas-act.webp)

![法宝：紫金铃在第七十至七十一回间五度易手](docs/atlas-treasure.webp)

![八十一难：九难一组，每难附一句原文](docs/atlas-trials.webp)

![总谱：第二十七回第五幕，悟空接过贬书离队](docs/atlas-score.webp)

</details>

## DSL 设计

这套领域专用语言（DSL）用来写一部**有记忆的小说**。作者写一幕时要回答两件事。读者在这里看见了什么？这件事发生以后，下一幕还能做什么？

比如三打白骨精，贬书上的字和悟空在海边落的泪写进正文。谁拿走了贬书、谁离开了队伍、师徒间还有什么事没了结，则写成事件。下面把[第二十七回](src/book/v06.rs)最后一幕缩短，保留影响后文的五条指令。

```text
幕!("山石作砚", [
    得宝(贬书, "唐僧"),
    易手(贬书, "唐僧", "悟空"),
    转身(悟空, 同行, 离队),
    历难(20, "贬退心猿"),
    起因("白虎岭师徒失和"),
],
    "三藏在石头上磨墨，悟空站在一旁，看他一笔一画写完贬书。",
    "到了东海，他停在云里，抹了许久的眼睛。"
)
```

### 剧情怎样变成状态

| 写的是什么 | 书里的 Rust 表达式 | 程序记住并检查的事 |
| --- | --- | --- |
| 人物身份与处境 | `转身(悟空, 同行, 离队)` | `Person` 标记始终是同一个人，`Status` 记录眼下的身份或处境。既要匹配旧状态，也要符合这个人的转变规则。悟空可以从石猴成为猴王，唐僧不能。 |
| 法术能力 | `习得(悟空, 七十二变)`、`施展(悟空, 七十二变)` | 按人物分别记下会用的神通。前者登记，后者查验。悟空学过的七十二变，八戒仍然使不出来。 |
| 宝物流转 | `易手(锦襕袈裟, "金池长老", "黑熊精")` | `得宝` 首次登记，`易手` 核对交出方后改记新主人，`动用` 检查持有权。第十六回失窃后，唐僧要等到第十八回收回袈裟。 |
| 故事因果 | `起因("白虎岭师徒失和")`、`了结("白虎岭师徒失和", "唐僧认徒，悟空归队")` | 同名线索跨回保留。第二十七回埋下，到第三十一回才销账。重开未结的线索、无因而结都会报错，终局还会检查有没有漏掉的交代。 |
| 取经难簿 | `历难(20, "贬退心猿")` | 回次和难次分开计数。一回可记多难，也可一难不记。序号必须连续，名称不能重复。 |
| 全书结局 | `取经(有字经)`、`授职(悟空, 斗战胜佛)`、`箍落` | 先交钵换经，再经落水、晒经、东传。五人的果位各有归属，悟空成佛后才能脱箍。 |

**换脸以后，谁还是谁？** [第七十八回](src/book/v16.rs)悟空替师父进宫献心。`易容(悟空, 唐僧, 悟空)` 的三个位置依次是施法者、本人、旁人看见的面貌。再写 `易容(悟空, 悟空, 唐僧)` 让悟空扮成师父。运行 `cargo run --offline -- state 78` 会看到“唐僧〔同行·悟空相〕 悟空〔同行·唐僧相〕”。唐僧仍不会七十二变，金箍棒也仍归悟空。第七十九回由原施法者逐一 `复貌`。

人物的身份与所持之物彼此独立。悟空离队时仍会筋斗云，仍戴着紧箍。第五十七回，真悟空留在南海，行李可以从沙僧手里转给“六耳猕猴”。这件事不会让真悟空提前归队。

### 有些情节要专门写规则

- **五庄观的果子**有三种去向，挂在树上、落入土里、已被摘走。三处相加始终是三十。清点时枝头有二十二枚，树活过来多出的一枚，正是悟空头一回失手没接住的果子。[第二十四至二十五回](src/book/v05.rs) · [第二十六回](src/book/v06.rs)
- **紫金红葫芦**把喊出的名字和应声的人分开。银角叫“者行孙”，第一次传入 `None`，无人应答。第二次传入 `Some("悟空")`，即使用的是化名，葫芦里也多了悟空。[第三十四回](src/book/v07.rs)
- **火焰山**从第七回的 `炉砖坠地` 开始燃烧。假扇添火，真扇先熄火、生风、落雨，达到可以通行的条件。要永断火根，还要另行连扇四十九下。[规则见 Mountain](src/rules.rs)

### 同一幕里，宝物转了几次手

[第七十回](src/book/v14.rs)剥皮亭一幕开始和结束时，紫金铃都在赛太岁手里。只对比前后两张快照，整场盗铃就不见了。[事件索引](src/index.rs)在每个事件执行前后分别读一次实际持有人。运行 `cargo run --offline -- treasure 紫金铃` 能查到这三笔。

```text
第70回第5幕 · 剥皮亭　赛太岁 → 金圣宫
第70回第5幕 · 剥皮亭　金圣宫 → 悟空
第70回第5幕 · 剥皮亭　悟空 → 赛太岁
```

到了[第七十一回](src/book/v15.rs)，悟空把真铃换成假铃。两件东西各有去处，`摇铃(假铃, "赛太岁", 空响)` 能通过，若改成 `烟火飞沙` 就会在这一幕停下。程序既查持有人，也查宝物能产生的效果。

因果也能反查。运行 `cargo run --offline -- threads 柳叶`，可从第十五回观音赠毫毛，直接查到第七十五回悟空钻破阴阳二气瓶。省略关键词会列出所有起因、结果和所在幕次。库中相应接口是 `Journey::transfers` 和 `Journey::threads`。`Journey::events` 还可按原顺序遍历事件、所在场景及对应源码。

### Rust 如何执行一幕

1. [`装订!`、`回!`、`幕!`](src/book/mod.rs) 把各卷编成静态的章节与场景。事件是 [`Event`](src/rules.rs) 枚举的构造表达式。`幕!` 同时用 `stringify!` 保留表达式的文字，供 `trace` 显示。
2. **编译时**检查事件名、参数个数和类型。把法术写成 `施展(悟空, 金箍棒)` 就通不过编译，因为第二个参数要求传入 `Art`，金箍棒属于 `Treasure`。装订时还会用 [`const fn assert_abilities`](src/abilities.rs) 按事件顺序走一遍全书，拒绝重复学习和未学先用。
3. **运行时**，[Journey::replay](src/journey.rs) 从空白行程按卷、回、幕重放，依次调用 `State::act`。一次事件失败会给出回次、幕次、原表达式和原因。每幕结束保存一份 `Frame`，所以跳读到第三十回，也能查到此前二十九回留下的状态。
4. **合卷时**，`verify` 核对百回、八十一难、经书东传、五圣受封、火根断绝、紧箍脱落和未了因缘。还要按[合卷清单](src/book/ending.rs)核对 24 件宝物的最终归处。第六十一回若忘了还扇，虽然后文无人再用它，合卷仍会指出芭蕉扇留在悟空手里。

程序只检查作者明确写进事件的事实。人物、法术、宝物有枚举类型。配角、物品持有人、伏笔名称使用字符串，前后要保持同名。正文中的对话和动作由作者写定，程序不从自然语言猜剧情。

### Rust 与 TypeScript 的取舍

对静态书稿，`cargo check` 能发现两类错误。`施展(悟空, 金箍棒)` 是[参数类型错误](src/rules.rs)。`施展(唐僧, 七十二变)` 的参数类型正确，装订时仍会根据前面的习得记录报出“尚未学会”，并附短题、幕名和原指令。这里用的是 Rust 的常量求值。

单独构造一个事件交给 `State::act` 时，仍能在运行中尝试并收到失败原因。两条路径共用同一个法术表和同一个判定函数。`易容`、`复貌` 与 `念紧箍咒` 也会检查实际施法者。见[第七十八回换面测试](tests/continuity.rs)。

[TypeScript 对照实验](examples/typescript)用同一份事件，只推导「先学再用」。分回传递法术表后，编辑器能把第七十八回的唐僧收窄到 `紧箍咒 | 心经`。这适合做写作提示。全书的跨回判定继续用 Rust，浏览器直接读取回放结果。实验可选，不影响离线阅读。

### 改掉一条指令，会影响多少回

[试演引擎](src/rehearsal.rs)从上幕存档出发，执行到所选指令前。跳过它或换一条，继续按原来的顺序执行。它会区分当场被拒绝、后文第一次冲突、合卷未过和现有检查全部通过。每次试演独立进行，原书不变。

命令 `omit 27.5.3` 依次指定回、幕、指令号，全部从 1 开始。删掉贬书送到悟空手里之后的那次离队，后面还能走过 46 条指令。直到第三十一回第五幕，悟空要归队时，程序才发现他根本没走。

```rust
use xiyouji::{run, Verdict};

let book = run().unwrap();
let test = book.rehearse(27, 5, 3, None).unwrap();
assert_eq!(test.followed, 46);
assert!(matches!(test.verdict, Verdict::Conflict(e) if e.chapter == 31));
```

离线版导出时，Rust 对全书每条指令各做一次删除试验，还在七个场景预设了换人、换物等选项。网页直接展示这些结果。要替换为任意合法的 Rust 事件，可把上例的 `None` 改成 `Some(事件)`。地址末尾加 `?lab=c79-s1-e1` 可直达第七十九回第一幕第一条指令。

<details>
<summary>展开看换面之后的法术试演</summary>

![将施法者从悟空换成唐僧，试演当场拒绝七十二变](docs/rehearsal.png)

</details>

### 用 Rust 写自己的短篇

`回!` 和 `幕!` 都由库导出。以下短篇用一件宝物串起两幕。`Journey::replay` 可独立运行短篇，`State::finish` 则专门核对整部《西游记》的结局。

```rust
use xiyouji::{回, 幕, Chapter, Event::*, Journey, Treasure::芭蕉扇};

const 短篇: &[&[Chapter]] = &[&[
    回!(1, "掌心里的秋天", "人间借一阵风　扇底藏半场雨",
        幕!("洞口", [
            得宝(芭蕉扇, "铁扇公主"),
            易手(芭蕉扇, "铁扇公主", "悟空"),
            起因("借扇"),
        ], "她张开手掌。一片叶子，便把整座山遮住了。"),
        幕!("山那边", [
            易手(芭蕉扇, "悟空", "铁扇公主"),
            了结("借扇", "还扇"),
        ], "风停了。叶子回到手心，还带着山那边的雨。"),
    ),
]];

let tale = Journey::replay(短篇).unwrap();
assert_eq!(tale.end.owner(芭蕉扇), Some("铁扇公主"));
assert!(tale.end.pending().is_empty());
```

### 从一个回末的状态接着写

下面是可以用 `cargo test --doc --offline` 执行的例子。从第十六回末复制一份状态，试着让唐僧提前动用已经失窃的袈裟，再查真正归还的时间。试演只改动局部副本。

```rust
use xiyouji::{run, Event::动用, Treasure::锦襕袈裟};

let book = run().unwrap();
let mut night = book.after(16).unwrap().clone();
assert_eq!(night.owner(锦襕袈裟), Some("黑熊精"));
assert!(night.act(动用(锦襕袈裟, "唐僧")).is_err());
assert_eq!(book.after(17).unwrap().owner(锦襕袈裟), Some("悟空"));
assert_eq!(book.after(18).unwrap().owner(锦襕袈裟), Some("唐僧"));
```

[章节源码](src/book)每卷五回，按原回目另拟短题。[连续性测试](tests/continuity.rs)覆盖合法路径，也会主动试演错误的归属、名号和次序。

## 底本与许可

按明代百回本的回次改写。第九回写江流僧身世。章次与情节参考[维基文库《西游记》](https://zh.wikisource.org/wiki/西遊記)及 [Project Gutenberg 第 23962 号电子本](https://www.gutenberg.org/ebooks/23962)。对白、细节与篇幅有改写，未收录底本全文。

本项目新写的代码与重述采用 [MIT 许可](LICENSE)。
