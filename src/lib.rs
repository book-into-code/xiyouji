//! 《西游记》百回重述。每幕同时包含供人阅读的叙述与供 Rust 执行的事件。
//! 全书按同一条时间线运行，跳读时也先重放前因。
mod abilities;
mod book;
mod index;
mod journey;
mod rehearsal;
pub mod render;
mod rules;

pub use abilities::assert_abilities;
pub use book::{BOOK, CLOSING_OWNERS, Chapter, Scene};
pub use index::{SceneRef, StoryThread, Transfer};
pub use journey::{Frame, Journey, Record, State, TraceError};
pub use rehearsal::{Rehearsal, Verdict};
pub use rules::*;

pub fn run() -> Result<Journey, TraceError> {
    Journey::replay(BOOK)
}

// 在 cargo test 时编译并执行 README 中的 Rust 示例。
#[cfg(doctest)]
#[doc = include_str!("../README.md")]
struct Readme;
