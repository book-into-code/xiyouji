//! 从已通过校验的事件建索引。幕末的状态无法还原同一幕内的多次易手。
use crate::{Event, State, Treasure};
use std::fmt;

#[derive(Clone, Copy, Debug, Eq, PartialEq, Ord, PartialOrd)]
pub struct SceneRef {
    pub chapter: u8,
    pub scene: usize,
    pub place: &'static str,
}

impl fmt::Display for SceneRef {
    fn fmt(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result {
        write!(f, "第{}回第{}幕 · {}", self.chapter, self.scene, self.place)
    }
}

#[derive(Clone, Copy, Debug, Eq, PartialEq)]
pub struct Transfer {
    pub at: SceneRef,
    pub item: Treasure,
    /// 首次入册前为 None。
    pub from: Option<&'static str>,
    /// 紧箍脱落后为 None。
    pub to: Option<&'static str>,
}

#[derive(Clone, Copy, Debug, Eq, PartialEq)]
pub struct StoryThread {
    pub name: &'static str,
    pub start: SceneRef,
    pub resolution: Option<(SceneRef, &'static str)>,
}

#[derive(Debug, Default)]
pub(crate) struct Index {
    pub transfers: Vec<Transfer>,
    pub threads: Vec<StoryThread>,
}

impl Event {
    fn moved_item(self) -> Option<Treasure> {
        match self {
            Self::得宝(item, _) | Self::易手(item, ..) | Self::套走(item, _) => Some(item),
            Self::箍落 => Some(Treasure::紧箍),
            _ => None,
        }
    }
}

impl Index {
    // 交出者和接手者取自实际执行前后的状态，避免为金刚琢等专用规则另写一套逻辑。
    pub fn apply(&mut self, at: SceneRef, event: Event, state: &mut State) -> Result<(), String> {
        let moving = event.moved_item().map(|item| (item, state.owner(item)));
        state.act(event)?;
        if let Some((item, from)) = moving {
            self.transfers.push(Transfer {
                at,
                item,
                from,
                to: state.owner(item),
            });
        }
        match event {
            Event::起因(name) => self.threads.push(StoryThread {
                name,
                start: at,
                resolution: None,
            }),
            Event::了结(name, end) => {
                let thread = self
                    .threads
                    .iter_mut()
                    .rev()
                    .find(|t| t.name == name && t.resolution.is_none())
                    .expect("the state has already verified this opening");
                thread.resolution = Some((at, end));
            }
            _ => {}
        }
        Ok(())
    }
}

/// 人物行迹包括本尊的身份、面貌和果位变化。冒充他人的演员不改变本尊的经历。
impl crate::Journey {
    pub fn identities(
        &self,
        who: crate::Person,
    ) -> impl Iterator<Item = (SceneRef, Event, &'static str)> + '_ {
        self.events().filter(move |&(_, event, _)| match event {
            Event::转身(p, ..) | Event::易容(_, p, _) | Event::复貌(_, p) | Event::授职(p, _) => {
                p == who
            }
            Event::箍落 => who == crate::Person::悟空,
            _ => false,
        })
    }

    /// 点出实际施法者。易容和复貌均归在七十二变之下。
    pub fn art_history(
        &self,
        art: crate::Art,
    ) -> impl Iterator<Item = (SceneRef, crate::Person, Event, &'static str)> + '_ {
        use crate::{Art, Person};
        self.events().filter_map(move |(at, event, source)| {
            let (who, a) = match event {
                Event::习得(p, a) | Event::施展(p, a) => (p, a),
                Event::念紧箍咒 => (Person::唐僧, Art::紧箍咒),
                Event::易容(p, ..) | Event::复貌(p, _) => (p, Art::七十二变),
                _ => return None,
            };
            (art == a).then_some((at, who, event, source))
        })
    }
}
