# 西游记 · Rust 百回重述

> 那天，东海边的石头先睁了眼。

一部可以运行的中文章回小说。每一幕都把新写的白话故事与 Rust 事件放在一起。读到白骨岭，悟空接过贬书，真的离开了队伍。翻到宝象国，程序仍记得他不在。

**连载至第六十回**，共十二卷，已历四十八难。正在续写到第一百回。全书完成前，`verify` 会报告还没满百回。

## 开卷

只需 Rust 1.85 或更高版本和 Cargo。无第三方依赖，克隆后可离线运行。

```sh
git clone https://github.com/pocket-nexus/xiyouji.git
cd xiyouji
cargo run --offline -- 1
cargo run --offline -- read 27..31
cargo run --offline -- trace 34
cargo run --offline -- state 30
cargo run --offline -- find 芭蕉扇
cargo run --offline -- trials
cargo test --offline
```

`toc` 查看目录，`read all` 输出当前全部正文，`trace` 逐幕显示实际执行的事件。跳读也从第一回重放前因。

## 翻开源码

[第三十四回](src/book/v07.rs)里，银角拿葫芦喊“者行孙”。悟空想，名字倒过来还灵吗？

```rust
呼名(紫金红葫芦, "银角", "者行孙", None),
呼名(紫金红葫芦, "银角", "者行孙", Some("悟空")),
转身(悟空, 同行, 被擒),
```

宝物只认应声的人。第一次不答，第二次答了，即使报了化名，也照样被装进去。

- [正文](src/book)每卷五回，保留原回目，另作短题和现代中文重述。
- [事件与规则](src/rules.rs)定义五位取经人、神通、法宝、因果与难簿。
- [行程](src/journey.rs)逐幕检查人物状态与物品归属，保留每幕结束时的快照。
- [连续性测试](tests/continuity.rs)核对人参果、锦襕袈裟、真假姓名和师徒聚散。

## 底本与许可

按明代百回本的回次改写。第九回写江流僧身世。章次与情节参考[维基文库《西游记》](https://zh.wikisource.org/wiki/西遊記)及 [Project Gutenberg 第 23962 号电子本](https://www.gutenberg.org/ebooks/23962)。对白、细节与篇幅有改写，未收录底本全文。

本项目新写的代码与重述采用 [MIT 许可](LICENSE)。
