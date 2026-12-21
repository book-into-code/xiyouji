//! 法术表只随人物和法术的枚举扩展。静态书稿与动态试演调用同一条学习规则。
use crate::{Art, Chapter, Event, Person};

impl Event {
    /// 返回实际学习或使用法术的人。被易容的人不因此学会变化。
    pub const fn technique(self) -> Option<(Person, Art)> {
        match self {
            Self::习得(who, a) | Self::施展(who, a) => Some((who, a)),
            Self::念紧箍咒 => Some((Person::唐僧, Art::紧箍咒)),
            Self::易容(who, ..) | Self::复貌(who, _) => Some((who, Art::七十二变)),
            _ => None,
        }
    }
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub(crate) struct Abilities([[bool; Art::ALL.len()]; Person::ALL.len()]);

impl Abilities {
    pub const fn new() -> Self {
        Self([[false; Art::ALL.len()]; Person::ALL.len()])
    }

    pub const fn knows(&self, who: Person, art: Art) -> bool {
        self.0[who as usize][art as usize]
    }

    /// 只在学习成功后修改法术表。施法或失败时都不写入。
    pub const fn apply(&mut self, event: Event) -> Result<(), &'static str> {
        let Some((p, a)) = event.technique() else {
            return Ok(());
        };
        match (event, self.knows(p, a)) {
            (Event::习得(..), false) => self.0[p as usize][a as usize] = true,
            (Event::习得(..), true) => return Err("重复学习"),
            (_, false) => return Err("尚未学会"),
            (_, true) => {}
        }
        Ok(())
    }
}

/// 装订时依卷、回、幕走一遍全书，拒绝先用后学和重复学习。
/// 单独构造的事件仍可交给 `State::act` 或 `Journey::rehearse` 动态试演。
///
/// ```compile_fail,E0080
/// use xiyouji::{Chapter, Scene, Event::施展, Person::唐僧, Art::七十二变, assert_abilities};
/// const _: () = assert_abilities(&[&[Chapter {
///     number: 1, title: "借脸", couplet: "试作",
///     scenes: &[Scene { place: "比丘国", paragraphs: &["……"],
///         events: &[(施展(唐僧, 七十二变), "施展(唐僧, 七十二变)")] }],
/// }]]);
/// ```
pub const fn assert_abilities(volumes: &[&[Chapter]]) {
    let mut table = Abilities::new();
    let mut v = 0;
    while v < volumes.len() {
        let mut c = 0;
        while c < volumes[v].len() {
            let chapter = &volumes[v][c];
            let mut m = 0;
            while m < chapter.scenes.len() {
                let scene = &chapter.scenes[m];
                let mut i = 0;
                while i < scene.events.len() {
                    let (event, expr) = scene.events[i];
                    if let Err(reason) = table.apply(event) {
                        fail(&[
                            reason,
                            " · ",
                            chapter.title,
                            " · ",
                            scene.place,
                            " · ",
                            expr,
                        ]);
                    }
                    i += 1;
                }
                m += 1;
            }
            c += 1;
        }
        v += 1;
    }
}

// Rust 1.85 的 const 上下文不能使用 format!，只在报错时拼接章节和原指令。
const fn fail(parts: &[&str]) -> ! {
    let mut buf = [0; 512];
    let mut n = 0;
    let mut i = 0;
    while i < parts.len() {
        let bytes = parts[i].as_bytes();
        if bytes.len() > buf.len() - n {
            break;
        }
        let mut j = 0;
        while j < bytes.len() {
            buf[n] = bytes[j];
            n += 1;
            j += 1;
        }
        i += 1;
    }
    if let Ok(message) = std::str::from_utf8(buf.split_at(n).0) {
        panic!("{}", message);
    }
    panic!("法术表不一致")
}
