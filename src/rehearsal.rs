//! 在一份独立状态里改写一条指令，再让原有后文逐条通过同一组检查。
use crate::{Event, Journey, SceneRef, State, TraceError};

#[derive(Debug, Clone, PartialEq, Eq)]
pub enum Verdict {
    /// 替换事件当场被拒绝。
    Rejected(String),
    /// 替换成功，后面出现的第一处冲突。
    Conflict(TraceError),
    /// 能走到末尾，但无法通过合卷检查。
    Unfinished(String),
    /// 所有已编码的规则均通过。正文没有随之改写。
    Consistent,
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct Rehearsal {
    pub at: SceneRef,
    pub original: Event,
    pub source: &'static str,
    pub before: State,
    /// 紧接替换事件之后的状态。删除或当场拒绝时与 before 相同。
    pub after: State,
    /// 替换之后又顺利执行了几条原有指令。
    pub followed: usize,
    pub verdict: Verdict,
}

impl Journey {
    /// 用一条新指令临时替换原文中的某一步。传 None 则跳过这一步。
    /// 回、幕、幕内指令序号均从 1 开始。不存在的位置返回 None。
    ///
    /// ```
    /// use xiyouji::{run, Verdict};
    /// let book = run().unwrap();
    /// // 第二十七回第五幕，删去悟空离队的指令。
    /// let trial = book.rehearse(27, 5, 3, None).unwrap();
    /// assert!(matches!(trial.verdict, Verdict::Conflict(e) if e.chapter == 31));
    /// ```
    pub fn rehearse(
        &self,
        chapter: u8,
        scene: usize,
        step: usize,
        replacement: Option<Event>,
    ) -> Option<Rehearsal> {
        let record = self.record(chapter)?;
        let k = scene.checked_sub(1)?;
        let frame = record.frames.get(k)?;
        let idx = step.checked_sub(1)?;
        let &(original, source) = frame.scene.events.get(idx)?;
        let mut before = match record.frames[..k].last() {
            Some(prev) => prev.state.clone(),
            None => self.after(chapter - 1).cloned().unwrap_or_default(),
        };
        for &(event, _) in &frame.scene.events[..idx] {
            before.act(event).ok()?;
        }
        let mut after = before.clone();
        let mut followed = 0;
        let local = match replacement {
            Some(event) => after.act(event),
            None => Ok(()),
        };
        let verdict = match local {
            Err(why) => Verdict::Rejected(why),
            Ok(()) => {
                let mut future = after.clone();
                let conflict = self
                    .events()
                    .skip_while(|(at, _, _)| (at.chapter, at.scene) != (chapter, scene))
                    .skip(step)
                    .find_map(|(at, event, code)| {
                        if let Err(reason) = future.act(event) {
                            return Some(TraceError {
                                chapter: at.chapter,
                                scene: at.scene,
                                code,
                                reason,
                            });
                        }
                        followed += 1;
                        None
                    });
                match conflict {
                    Some(err) => Verdict::Conflict(err),
                    None => match future.finish() {
                        Ok(()) => Verdict::Consistent,
                        Err(why) => Verdict::Unfinished(why),
                    },
                }
            }
        };
        Some(Rehearsal {
            at: SceneRef {
                chapter,
                scene,
                place: frame.scene.place,
            },
            original,
            source,
            before,
            after,
            followed,
            verdict,
        })
    }
}
