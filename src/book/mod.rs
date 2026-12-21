//! 原著每卷五回。宏仅负责装订，事件本身是经类型检查的 Rust 表达式。
use crate::Event;
mod ending;
pub use ending::CLOSING_OWNERS;

#[derive(Debug)]
pub struct Chapter {
    pub number: u8,
    pub title: &'static str,
    pub couplet: &'static str,
    pub scenes: &'static [Scene],
}

#[derive(Debug)]
pub struct Scene {
    pub place: &'static str,
    pub paragraphs: &'static [&'static str],
    pub events: &'static [(Event, &'static str)],
}

/// 用位置、至少一条事件和至少一段正文写一幕，同时保留指令的源码。
#[macro_export]
macro_rules! 幕 {
    ($place:literal, [$($event:expr),+ $(,)?], $($text:literal),+ $(,)?) => {
        $crate::Scene {
            place: $place,
            paragraphs: &[$($text),+],
            events: &[$(($event, stringify!($event))),+],
        }
    };
}

/// 依次给出回次、短题、回目和各幕。
#[macro_export]
macro_rules! 回 {
    ($num:literal, $title:literal, $couplet:literal, $($scene:expr),+ $(,)?) => {
        $crate::Chapter {
            number: $num,
            title: $title,
            couplet: $couplet,
            scenes: &[$($scene),+],
        }
    };
}

macro_rules! 装订 {
    ($($volume:ident),+ $(,)?) => {
        $(mod $volume;)+
        pub static BOOK: &[&[Chapter]] = &[$($volume::CHAPTERS),+];
        const _: () = crate::assert_abilities(BOOK);
    };
}

装订!(
    v01, v02, v03, v04, v05, v06, v07, v08, v09, v10, v11, v12, v13, v14, v15, v16, v17, v18, v19,
    v20
);
