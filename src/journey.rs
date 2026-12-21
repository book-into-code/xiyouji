use crate::abilities::Abilities;
use crate::{
    Art, Chapter, Event, Mountain, Orchard, PILGRIMS, Person, Rank, Scene, Status, Sutras, Treasure,
};
use crate::{SceneRef, StoryThread, Transfer, index::Index};
use std::collections::{BTreeMap, BTreeSet};
use std::fmt;

/// 单次运行在任意一幕结束时的完整状态。
#[derive(Clone, Debug, PartialEq, Eq)]
pub struct State {
    people: BTreeMap<Person, Status>,
    faces: BTreeMap<Person, (Person, Person)>,
    arts: Abilities,
    owners: BTreeMap<Treasure, &'static str>,
    trapped: BTreeMap<Treasure, &'static str>,
    threads: BTreeSet<&'static str>,
    trials: Vec<&'static str>,
    ranks: BTreeMap<Person, Rank>,
    sutras: Sutras,
    mountain: Mountain,
    orchard: Orchard,
    crossed: bool,
    hoop_released: bool,
    chants: u16,
}

impl Default for State {
    fn default() -> Self {
        Self {
            people: PILGRIMS.into_iter().map(|p| (p, Status::未现)).collect(),
            faces: BTreeMap::new(),
            arts: Abilities::new(),
            owners: BTreeMap::new(),
            trapped: BTreeMap::new(),
            threads: BTreeSet::new(),
            trials: Vec::new(),
            ranks: BTreeMap::new(),
            sutras: Sutras::未取经,
            mountain: Mountain::default(),
            orchard: Orchard::default(),
            crossed: false,
            hoop_released: false,
            chants: 0,
        }
    }
}

impl State {
    pub fn status(&self, who: Person) -> Status {
        self.people[&who]
    }
    /// 身份是查询的键。仅当取经人之间易容时，这里返回另一个人的面貌。
    pub fn appearance(&self, who: Person) -> Person {
        self.faces.get(&who).map_or(who, |&(_, face)| face)
    }
    pub fn owner(&self, what: Treasure) -> Option<&'static str> {
        self.owners.get(&what).copied()
    }
    pub fn owners(&self) -> &BTreeMap<Treasure, &'static str> {
        &self.owners
    }
    pub fn arts(&self, who: Person) -> impl Iterator<Item = Art> + '_ {
        Art::ALL
            .iter()
            .copied()
            .filter(move |&a| self.arts.knows(who, a))
    }
    pub fn inside(&self, item: Treasure) -> Option<&'static str> {
        self.trapped.get(&item).copied()
    }
    pub fn knows(&self, who: Person, art: Art) -> bool {
        self.arts.knows(who, art)
    }
    pub fn pending(&self) -> &BTreeSet<&'static str> {
        &self.threads
    }
    pub fn trials(&self) -> &[&'static str] {
        &self.trials
    }
    pub fn ranks(&self) -> &BTreeMap<Person, Rank> {
        &self.ranks
    }
    pub fn sutras(&self) -> Sutras {
        self.sutras
    }
    pub fn orchard(&self) -> Orchard {
        self.orchard
    }
    pub fn mountain(&self) -> Mountain {
        self.mountain
    }
    pub fn has_crossed(&self) -> bool {
        self.crossed
    }
    pub fn chants(&self) -> u16 {
        self.chants
    }

    fn holds(&self, item: Treasure, p: &str) -> Result<(), String> {
        match self.owner(item) {
            Some(q) if p == q => Ok(()),
            Some(q) => Err(format!("{item}在{q}处，{p}不能动用")),
            None => Err(format!("{item}尚未出场")),
        }
    }

    fn sutra_step(&mut self, next: Sutras) -> Result<(), String> {
        use Sutras::*;
        match (self.sutras, next) {
            (未取经, 无字经)
                if self.trials.len() == 80
                    && PILGRIMS.iter().all(|&p| self.status(p) == Status::同行) => {}
            (无字经, 有字经) => self.holds(Treasure::紫金钵盂, "阿傩、伽叶")?,
            (有字经, 经卷落水) if self.trials.len() == 80 => {}
            (经卷落水, 晒经留痕) if self.trials.len() == 81 => {}
            (晒经留痕, 传入东土) => self.holds(Treasure::通关文牒, "唐太宗")?,
            _ => return Err(format!("不能由{}直接转为{next}", self.sutras)),
        }
        self.sutras = next;
        Ok(())
    }

    /// 执行一个事件。失败时保留先前状态，便于独立试演别的情节。
    pub fn act(&mut self, event: Event) -> Result<(), String> {
        use Event::*;
        use Person::*;
        use Status::*;
        use Treasure::*;
        if let Some((who, art)) = event.technique() {
            if self.status(who) == 未现 {
                return Err(format!("{who}尚未出场，不能修习或施展{art}"));
            }
            if let Err(reason) = self.arts.apply(event) {
                return Err(format!("{who}{reason}{art}"));
            }
        }
        match event {
            转身(who, old, new) => {
                let current = self.status(who);
                if current != old {
                    return Err(format!(
                        "{who}此时为「{current}」，这一步却要求先处于「{old}」"
                    ));
                }
                if !old.permits(who, new) {
                    return Err(format!("{who}不能从「{old}」转为「{new}」"));
                }
                self.people.insert(who, new);
            }
            易容(caster, who, face) => {
                if self.status(who) == 未现
                    || self.status(face) == 未现
                    || who == face
                    || self.faces.contains_key(&who)
                {
                    return Err(format!("{who}不能再易容为{face}"));
                }
                self.faces.insert(who, (caster, face));
            }
            复貌(caster, who) => {
                if !matches!(self.faces.get(&who), Some(&(p, _)) if caster == p) {
                    return Err(format!("{caster}并未替{who}易容"));
                }
                self.faces.remove(&who);
            }
            习得(..) | 施展(..) => {}
            得宝(item, to) => {
                if to.trim().is_empty()
                    || self.owners.contains_key(&item)
                    || (item == 紧箍 && self.hoop_released)
                {
                    return Err(format!("{item}不可重复入册或无主"));
                }
                self.owners.insert(item, to);
            }
            易手(item, from, to) => {
                self.holds(item, from)?;
                if from == to || to.trim().is_empty() {
                    return Err(format!("{item}没有新主人"));
                }
                self.owners.insert(item, to);
            }
            动用(item, who) => self.holds(item, who)?,
            起因(name) => {
                if name.is_empty() || !self.threads.insert(name) {
                    return Err(format!("因由「{name}」为空或重复"));
                }
            }
            了结(name, end) => {
                if end.trim().is_empty() {
                    return Err(format!("「{name}」还没有写明结果"));
                }
                if !self.threads.remove(name) {
                    return Err(format!("找不到尚未了结的前因「{name}」"));
                }
            }
            历难(n, name) => {
                if n as usize != self.trials.len() + 1
                    || n > 81
                    || name.is_empty()
                    || self.trials.contains(&name)
                {
                    return Err(format!(
                        "难簿已记{}难，不能记第{n}难「{name}」",
                        self.trials.len()
                    ));
                }
                if n == 81 && self.sutras != Sutras::经卷落水 {
                    return Err("老鼋还没有沉入水里".into());
                }
                self.trials.push(name);
            }
            套走(item, from) => {
                self.holds(金刚琢, "独角兕")?;
                if !matches!(item, 金箍棒 | 六般神兵 | 火部器械 | 金丹砂) {
                    return Err(format!("{item}并未投入此战"));
                }
                self.act(易手(item, from, "独角兕"))?;
            }
            呼名(item, who, name, answer) => {
                self.holds(item, who)?;
                if !matches!(item, 紫金红葫芦 | 羊脂玉净瓶) || name.is_empty() {
                    return Err(format!("{item}无法呼名收人"));
                }
                // 咒语只认答应的那个人，用化名也逃不掉。
                if let Some(victim) = answer {
                    if victim.is_empty()
                        || self.trapped.contains_key(&item)
                        || self.trapped.values().any(|&v| v == victim)
                    {
                        return Err("这一宝物已有俘虏，或此人已被收服".into());
                    }
                    self.trapped.insert(item, victim);
                }
            }
            出宝(item, who) => {
                if self.inside(item) != Some(who) {
                    return Err(format!("{who}并不在{item}里"));
                }
                self.trapped.remove(&item);
            }
            打果(who, n) => {
                self.holds(金击子, who)?;
                self.orchard.knock(n, true)?;
            }
            落果入土(who) => {
                self.holds(金击子, who)?;
                self.orchard.knock(1, false)?;
            }
            推倒果树 => {
                self.holds(金箍棒, "悟空")?;
                self.orchard.topple()?;
            }
            甘泉活树 => {
                self.holds(净瓶, "观音")?;
                self.orchard.revive()?;
            }
            炉砖坠地 => {
                if self.mountain != Mountain::未起火 || self.status(悟空) != 齐天大圣 {
                    return Err("兜率宫的炉子此时不能打翻".into());
                }
                self.mountain = Mountain::烈火(1);
            }
            挥扇(item, count) => {
                self.holds(item, "悟空")?;
                self.mountain = self.mountain.fan(item, count)?;
            }
            翻越火焰山 => {
                if !self.mountain.can_cross() || self.crossed {
                    return Err("尚未息火落雨，或已经翻过火焰山".into());
                }
                self.crossed = true;
            }
            摇铃(bell, who, expected) => {
                self.holds(bell, who)?;
                let actual = bell
                    .bell_effect()
                    .ok_or_else(|| format!("{bell}不是铃铛"))?;
                if actual != expected {
                    return Err(format!("{who}摇动{bell}只会{actual}，不能{expected}"));
                }
            }
            念紧箍咒 => {
                self.holds(紧箍, "悟空")?;
                self.chants = self.chants.checked_add(1).ok_or("诵咒次数过多")?;
            }
            取经(next) => self.sutra_step(next)?,
            授职(who, rank) => {
                if self.sutras != Sutras::传入东土 || self.status(who) != 同行 || rank != who.rank()
                {
                    return Err(format!("{who}此时不能受封为{rank}"));
                }
                self.ranks.insert(who, rank);
                self.people.insert(who, 正果);
            }
            箍落 => {
                self.holds(紧箍, "悟空")?;
                if self.status(悟空) != 正果 {
                    return Err("悟空还未成佛".into());
                }
                self.owners.remove(&紧箍);
                self.hoop_released = true;
            }
        }
        Ok(())
    }

    pub fn finish(&self) -> Result<(), String> {
        if self.trials.len() != 81 {
            return Err(format!("难簿只有 {} 难，尚不足八十一难", self.trials.len()));
        }
        if self.sutras != Sutras::传入东土 {
            return Err("经书尚未传到东土".into());
        }
        if self.ranks.len() != PILGRIMS.len() {
            return Err("五圣还没有全部受封".into());
        }
        if !self.crossed {
            return Err("取经人还没有翻过火焰山".into());
        }
        if self.mountain != Mountain::断根 {
            return Err("雨水只熄了眼前的火，火焰山的火根仍在".into());
        }
        if !self.hoop_released {
            return Err("悟空的紧箍尚未脱落".into());
        }
        for &(item, expected) in crate::CLOSING_OWNERS {
            match self.owner(item) {
                Some(actual) if actual == expected => {}
                Some(actual) => return Err(format!("{item}应归{expected}，合卷时仍在{actual}处")),
                None => return Err(format!("{item}没有入册，合卷时应归{expected}")),
            }
        }
        if !self.faces.is_empty() {
            return Err("取经人尚未恢复本来面目".into());
        }
        if !self.trapped.is_empty() {
            return Err("金银二童尚未脱身".into());
        }
        if !self.threads.is_empty() {
            return Err(format!("尚有未了因缘 {:?}", self.threads));
        }
        Ok(())
    }
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct TraceError {
    pub chapter: u8,
    pub scene: usize,
    pub code: &'static str,
    pub reason: String,
}

impl fmt::Display for TraceError {
    fn fmt(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result {
        write!(
            f,
            "第{}回第{}幕 {} · {}",
            self.chapter, self.scene, self.code, self.reason
        )
    }
}
impl std::error::Error for TraceError {}

#[derive(Debug)]
pub struct Frame {
    pub scene: &'static Scene,
    pub state: State,
}

#[derive(Debug)]
pub struct Record {
    pub chapter: &'static Chapter,
    pub frames: Vec<Frame>,
}

#[derive(Debug)]
pub struct Journey {
    index: Index,
    pub records: Vec<Record>,
    pub end: State,
}

impl Journey {
    pub fn replay(volumes: &'static [&'static [Chapter]]) -> Result<Self, TraceError> {
        let mut index = Index::default();
        let mut state = State::default();
        let mut records = Vec::new();
        for chapter in volumes.iter().flat_map(|v| v.iter()) {
            let number = chapter.number;
            if number as usize != records.len() + 1 || chapter.scenes.is_empty() {
                return Err(TraceError {
                    chapter: number,
                    scene: 0,
                    code: "开回",
                    reason: "回次错乱或空回".into(),
                });
            }
            let mut frames = Vec::new();
            for (idx, scene) in chapter.scenes.iter().enumerate() {
                let at = SceneRef {
                    chapter: number,
                    scene: idx + 1,
                    place: scene.place,
                };
                for &(event, code) in scene.events {
                    index
                        .apply(at, event, &mut state)
                        .map_err(|reason| TraceError {
                            chapter: number,
                            scene: idx + 1,
                            code,
                            reason,
                        })?;
                }
                frames.push(Frame {
                    scene,
                    state: state.clone(),
                });
            }
            records.push(Record { chapter, frames });
        }
        Ok(Self {
            index,
            records,
            end: state,
        })
    }

    pub fn record(&self, number: u8) -> Option<&Record> {
        self.records.get(number.checked_sub(1)? as usize)
    }

    /// 指定回次的最后一幕。回次从一开始，超出正文范围时返回 None。
    pub fn after(&self, number: u8) -> Option<&State> {
        Some(&self.record(number)?.frames.last()?.state)
    }

    /// 按首次入册顺序列出宝物，包括后来脱落的紧箍。
    pub fn treasures(&self) -> impl Iterator<Item = Treasure> + '_ {
        self.index
            .transfers
            .iter()
            .filter_map(|entry| entry.from.is_none().then_some(entry.item))
    }

    /// 按事件顺序列出一件宝物的全部转移，保留同一幕内的往返。
    pub fn transfers(&self, item: Treasure) -> impl Iterator<Item = &Transfer> {
        self.index
            .transfers
            .iter()
            .filter(move |entry| entry.item == item)
    }

    /// 保留开篇顺序，包括已经了结的因缘。
    pub fn threads(&self) -> &[StoryThread] {
        &self.index.threads
    }

    /// 保留同幕内的先后次序，并附上写作时的 Rust 表达式。
    pub fn events(&self) -> impl Iterator<Item = (SceneRef, Event, &'static str)> + '_ {
        self.records.iter().flat_map(|r| {
            r.frames.iter().enumerate().flat_map(move |(idx, f)| {
                let at = SceneRef {
                    chapter: r.chapter.number,
                    scene: idx + 1,
                    place: f.scene.place,
                };
                f.scene
                    .events
                    .iter()
                    .map(move |&(event, code)| (at, event, code))
            })
        })
    }

    pub fn trials(&self) -> impl Iterator<Item = (u8, &'static str, u8, usize, &'static str)> + '_ {
        self.events().filter_map(|(at, event, _)| match event {
            Event::历难(n, name) => Some((n, name, at.chapter, at.scene, at.place)),
            _ => None,
        })
    }

    pub fn counts(&self) -> (usize, usize, usize) {
        let (mut scenes, mut events, mut chars) = (0, 0, 0);
        for f in self.records.iter().flat_map(|r| &r.frames) {
            scenes += 1;
            events += f.scene.events.len();
            chars += f
                .scene
                .paragraphs
                .iter()
                .map(|p| p.chars().count())
                .sum::<usize>();
        }
        (scenes, events, chars)
    }
}
