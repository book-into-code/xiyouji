//! 演算图谱和三维世界共用的增量与合卷标准。规则只由 State::act 执行。
use crate::json::J;
use std::collections::BTreeMap;
use xiyouji::{CLOSING_OWNERS, Event, Mountain, PILGRIMS, Person, State, Sutras, Treasure};

/// 库只公开面貌与紧箍的结果。施法者和脱箍与否在这里随事件记下。
#[derive(Clone, Debug, Default)]
pub struct Mirror {
    pub state: State,
    casters: BTreeMap<Person, Person>,
    pub(crate) hoop: bool,
}

/// 一处状态变化：字段、键、旧值、新值。
pub type Op = [J; 4];

pub fn mountain(m: Mountain) -> J {
    match m {
        Mountain::未起火 => J::from(vec![J::from("未起火"), J::Null]),
        Mountain::烈火(n) => J::from(vec![J::from("烈火"), J::from(n)]),
        Mountain::真扇(n) => J::from(vec![J::from("真扇"), J::from(n)]),
        Mountain::断根 => J::from(vec![J::from("断根"), J::Null]),
    }
}

fn orchard(s: &State) -> J {
    let o = s.orchard();
    J::from(vec![
        J::from(o.on_branch),
        J::from(o.in_soil),
        J::from(o.harvested),
        J::from(o.standing),
    ])
}

pub fn s<T: ToString>(v: T) -> J {
    J::Str(v.to_string())
}

impl Mirror {
    fn face(&self, who: Person) -> J {
        let face = self.state.appearance(who);
        if face == who {
            return J::Null;
        }
        J::from(vec![s(self.casters[&who]), s(face)])
    }

    /// 执行事件，返回实际发生的变化。失败时状态不变。
    pub fn act(&mut self, event: Event) -> Result<Vec<Op>, String> {
        let before = self.clone();
        self.state.act(event)?;
        match event {
            Event::易容(caster, who, _) => {
                self.casters.insert(who, caster);
            }
            Event::箍落 => self.hoop = true,
            _ => {}
        }
        let ops = diff(&before, self);
        if let Event::复貌(_, who) = event {
            self.casters.remove(&who);
        }
        Ok(ops)
    }

    pub fn snapshot(&self) -> J {
        let st = &self.state;
        let mut people = J::obj();
        let mut faces = J::obj();
        let mut arts = J::obj();
        for p in PILGRIMS {
            people.set(&p.to_string(), s(st.status(p)));
            if st.appearance(p) != p {
                faces.set(&p.to_string(), self.face(p));
            }
            let known: Vec<J> = st.arts(p).map(s).collect();
            if !known.is_empty() {
                arts.set(&p.to_string(), known);
            }
        }
        let mut owners = J::obj();
        for (t, who) in st.owners() {
            owners.set(&t.to_string(), *who);
        }
        let mut trapped = J::obj();
        for &t in Treasure::ALL {
            if let Some(v) = st.inside(t) {
                trapped.set(&t.to_string(), v);
            }
        }
        let mut ranks = J::obj();
        for (p, r) in st.ranks() {
            ranks.set(&p.to_string(), s(r));
        }
        J::obj()
            .with("people", people)
            .with("faces", faces)
            .with("arts", arts)
            .with("owners", owners)
            .with("trapped", trapped)
            .with(
                "threads",
                st.pending().iter().map(|&t| J::from(t)).collect::<Vec<_>>(),
            )
            .with(
                "trials",
                st.trials().iter().map(|&t| J::from(t)).collect::<Vec<_>>(),
            )
            .with("ranks", ranks)
            .with("sutras", s(st.sutras()))
            .with("mountain", mountain(st.mountain()))
            .with("orchard", orchard(st))
            .with("crossed", st.has_crossed())
            .with("hoop", self.hoop)
            .with("chants", st.chants())
    }

    /// 与 `State::finish` 同序的合卷条件，分开求值以便标出各自的完成时刻。
    pub fn checks(&self) -> [bool; CHECKS.len()] {
        let st = &self.state;
        [
            st.trials().len() == 81,
            st.sutras() == Sutras::传入东土,
            st.ranks().len() == PILGRIMS.len(),
            st.has_crossed(),
            st.mountain() == Mountain::断根,
            self.hoop,
            CLOSING_OWNERS.iter().all(|&(t, o)| st.owner(t) == Some(o)),
            PILGRIMS.iter().all(|&p| st.appearance(p) == p),
            Treasure::ALL.iter().all(|&t| st.inside(t).is_none()),
            st.pending().is_empty(),
        ]
    }
}

pub const CHECKS: [(&str, &str); 10] = [
    ("八十一难", "难簿记满八十一难"),
    ("经传东土", "经书传入东土"),
    ("五圣受封", "五位取经人全部受封"),
    ("翻越火焰山", "取经人翻过火焰山"),
    ("火根断绝", "芭蕉扇连扇四十九下，断了火根"),
    ("紧箍脱落", "悟空成佛，紧箍自落"),
    ("宝物归处", "合卷名单上的宝物都已物归原主"),
    ("本来面目", "取经人都恢复本相"),
    ("宝中无人", "葫芦和净瓶里没有被收的人"),
    ("因缘了结", "所有起因都有了结"),
];

fn op(field: &str, key: impl Into<J>, before: impl Into<J>, after: impl Into<J>) -> Op {
    [J::from(field), key.into(), before.into(), after.into()]
}

pub fn diff(a: &Mirror, b: &Mirror) -> Vec<Op> {
    let (x, y) = (&a.state, &b.state);
    let mut ops = Vec::new();
    for p in PILGRIMS {
        if x.status(p) != y.status(p) {
            ops.push(op("people", s(p), s(x.status(p)), s(y.status(p))));
        }
        if x.appearance(p) != y.appearance(p) {
            ops.push(op("faces", s(p), a.face(p), b.face(p)));
        }
        for art in y.arts(p) {
            if !x.knows(p, art) {
                ops.push(op("arts", s(p), J::Null, s(art)));
            }
        }
    }
    for &t in Treasure::ALL {
        if x.owner(t) != y.owner(t) {
            ops.push(op("owners", s(t), x.owner(t), y.owner(t)));
        }
        if x.inside(t) != y.inside(t) {
            ops.push(op("trapped", s(t), x.inside(t), y.inside(t)));
        }
    }
    for &t in x.pending().symmetric_difference(y.pending()) {
        ops.push(op(
            "threads",
            t,
            x.pending().contains(t),
            y.pending().contains(t),
        ));
    }
    for (n, &name) in y.trials().iter().enumerate().skip(x.trials().len()) {
        ops.push(op("trials", n + 1, J::Null, name));
    }
    for (p, r) in y.ranks() {
        if x.ranks().get(p) != Some(r) {
            ops.push(op("ranks", s(p), J::Null, s(r)));
        }
    }
    if x.sutras() != y.sutras() {
        ops.push(op("sutras", J::Null, s(x.sutras()), s(y.sutras())));
    }
    if x.mountain() != y.mountain() {
        ops.push(op(
            "mountain",
            J::Null,
            mountain(x.mountain()),
            mountain(y.mountain()),
        ));
    }
    if x.orchard() != y.orchard() {
        ops.push(op("orchard", J::Null, orchard(x), orchard(y)));
    }
    if x.has_crossed() != y.has_crossed() {
        ops.push(op("crossed", J::Null, x.has_crossed(), y.has_crossed()));
    }
    if a.hoop != b.hoop {
        ops.push(op("hoop", J::Null, a.hoop, b.hoop));
    }
    if x.chants() != y.chants() {
        ops.push(op("chants", J::Null, x.chants(), y.chants()));
    }
    ops
}

pub fn ops_json(ops: Vec<Op>) -> J {
    J::Arr(ops.into_iter().map(|o| J::Arr(o.to_vec())).collect())
}
