//! Example story adapter. No knowledge of this world is needed by novel-runtime.
use novel_runtime::{Edit, walk};
use serde_json::{Value, json};
use std::collections::BTreeMap;

macro_rules! names {
    ($ty:ident { $($v:ident),+ }) => {
        #[derive(Copy,Clone,Debug,PartialEq,Eq,Ord,PartialOrd)]
        pub enum $ty { $($v),+ }
        impl $ty {
            const ALL: &'static [Self] = &[$(Self::$v),+];
            fn read(s:&str) -> Result<Self,String> {
                match s.trim() {
                    $(stringify!($v) => Ok(Self::$v),)+
                    _ => Err(format!("{} 不属于 {}",s,stringify!($ty))),
                }
            }
            fn name(self) -> &'static str {
                match self { $(Self::$v => stringify!($v)),+ }
            }
        }
    };
}
names!(Person {
    阿禾, 舟师, 海燕
});
names!(Gift {
    火种,
    潮图,
    海盐,
    铜钥,
    银鳞,
    信笺,
    彩贝,
    灯芯,
    螺笛,
    雁灯,
    松子,
    露珠
});
names!(Port {
    苇港,
    星沙,
    长礁,
    潮门,
    雾汀,
    归灯塔
});

#[derive(Clone, Copy, Debug, PartialEq)]
pub enum Event {
    抵岸(Port),
    得物(Person, Gift),
    交付(Person, Person, Gift),
    动用(Person, Gift),
    立约(Person),
    点灯(Person),
    践约(Person),
}

#[derive(Clone, Copy)]
struct Beat {
    event: Event,
    line: u32,
    column: u32,
    source: &'static str,
}
struct Chapter {
    title: &'static str,
    place: Port,
    model: &'static str,
    text: &'static str,
    beats: &'static [Beat],
}
macro_rules! beat {
    ($e:expr) => {
        Beat {
            event: $e,
            line: line!(),
            column: column!() + 6,
            source: stringify!($e),
        }
    };
}
#[path = "../story/book.rs"]
mod book;

#[derive(Default)]
struct World {
    owners: BTreeMap<Gift, Person>,
    ports: Vec<Port>,
    promise: Option<Person>,
    kept: bool,
    light: bool,
}
impl World {
    fn snapshot(&self) -> Value {
        json!({
          "owners":self.owners.iter().map(|(g,p)|(g.name(),p.name())).collect::<BTreeMap<_,_>>(),
          "ports":self.ports.iter().map(|p|p.name()).collect::<Vec<_>>(),
          "promise":self.promise.map(Person::name),
          "kept":self.kept,
          "light":self.light
        })
    }
    fn needs(&self, who: Person, thing: Gift) -> Result<(), String> {
        if self.owners.get(&thing) != Some(&who) {
            return Err(format!("{who:?} 没有 {thing:?}"));
        }
        Ok(())
    }
    fn act(&mut self, event: Event) -> Result<Value, String> {
        use Event::*;
        let before = self.snapshot();
        match event {
            抵岸(port) => {
                if book::CHAPTERS.get(self.ports.len()).map(|c| c.place) != Some(port) {
                    return Err(format!("航路断开，不能直接抵达 {port:?}"));
                }
                self.ports.push(port);
            }
            得物(who, thing) => {
                if self.owners.contains_key(&thing) {
                    return Err(format!("{thing:?} 已经有主人"));
                }
                self.owners.insert(thing, who);
            }
            交付(old, new, thing) => {
                self.needs(old, thing)?;
                if old == new {
                    return Err("不能交付给自己".into());
                }
                self.owners.insert(thing, new);
            }
            动用(who, thing) => {
                self.needs(who, thing)?;
            }
            立约(who) => {
                if self.promise.is_some() {
                    return Err("已经有人立约".into());
                }
                self.promise = Some(who);
            }
            点灯(who) => {
                if self.ports.last() != Some(&Port::归灯塔) || self.light {
                    return Err("只能在归灯塔首次点灯".into());
                }
                for gift in [Gift::火种, Gift::灯芯, Gift::雁灯] {
                    self.needs(who, gift)?
                }
                self.light = true;
            }
            践约(who) => {
                if !self.light || self.promise != Some(who) || self.kept {
                    return Err("须由立约者在灯亮后践约一次".into());
                }
                self.kept = true;
            }
        }
        let after = self.snapshot();
        let mut ops = vec![];
        for (k, val) in after.as_object().unwrap() {
            if val != &before[k] {
                ops.push(json!([k, null, before[k], val]))
            }
        }
        Ok(Value::Array(ops))
    }
}

fn parse(src: &str) -> Result<Event, String> {
    use Event::*;
    let (name, rest) = src.trim().split_once('(').ok_or("缺少左括号")?;
    let args = rest
        .strip_suffix(')')
        .ok_or("缺少右括号")?
        .split(',')
        .collect::<Vec<_>>();
    Ok(match (name.trim(), args.as_slice()) {
        ("抵岸", [p]) => 抵岸(Port::read(p)?),
        ("得物", [w, g]) => 得物(Person::read(w)?, Gift::read(g)?),
        ("交付", [w, x, g]) => 交付(Person::read(w)?, Person::read(x)?, Gift::read(g)?),
        ("动用", [w, g]) => 动用(Person::read(w)?, Gift::read(g)?),
        ("立约", [w]) => 立约(Person::read(w)?),
        ("点灯", [w]) => 点灯(Person::read(w)?),
        ("践约", [w]) => 践约(Person::read(w)?),
        _ => return Err("未知事件或参数数量不符".into()),
    })
}

const HEADER: &str = r#"// ThreeRT · 事件覆盖
#[allow(unused_imports)]
use lantern::{Event, Event::*, Gift::*, Person::*, Port::*};
pub const EDITS: &[(&str, Option<Event>)] = &[
"#;

fn events() -> impl Iterator<Item = (String, Event)> {
    book::CHAPTERS.iter().enumerate().flat_map(|(c, ch)| {
        ch.beats
            .iter()
            .enumerate()
            .map(move |(i, b)| (format!("{}.1.{}", c + 1, i + 1), b.event))
    })
}

pub fn replay(edits: &[Edit<'_, Event>]) -> Result<String, String> {
    let mut world = World::default();
    let r = walk(events(), edits, HEADER, |e| world.act(e))?;
    let checks = [
        world.ports.len() == book::CHAPTERS.len(),
        world.light,
        world.kept,
    ];
    let end = if checks.iter().all(|&b| b) {
        Ok(())
    } else {
        Err("航程、点灯和践约须全部完成".into())
    };
    Ok(r.finish(world.snapshot(), &checks, end).to_string())
}

pub fn request(data: &[u8]) -> Result<String, String> {
    novel_runtime::request(data, parse, replay)
}
novel_runtime::expose!(request);

pub fn atlas() -> Value {
    let mut chapters = vec![];
    let mut scenes = vec![];
    let mut list = vec![];
    let mut arms = json!({});
    let rules = include_str!("lib.rs");
    for (s, ch) in book::CHAPTERS.iter().enumerate() {
        chapters.push(json!({"n":s+1,"title":ch.title,"scenes":[s],"couplet":ch.place.name()}));
        scenes
            .push(json!({"c":s+1,"k":1,"place":ch.place.name(),"model":ch.model,"text":[ch.text]}));
        for (i, b) in ch.beats.iter().enumerate() {
            let at = format!("{}.1.{}", s + 1, i + 1);
            let trial: Value = serde_json::from_str(&replay(&[(&at, None)]).unwrap()).unwrap();
            let verdict = if !trial["conflict"].is_null() {
                "conflict"
            } else if trial["passed"] == true {
                "consistent"
            } else {
                "unfinished"
            };
            let literal = format!("{:?}", b.event);
            let (kind, tail) = literal.split_once('(').unwrap();
            let args = tail.trim_end_matches(')').split(", ").collect::<Vec<_>>();
            let line = rules
                .lines()
                .position(|l| l.trim_start().starts_with(&format!("{kind}(")) && l.contains("=>"))
                .unwrap()
                + 1;
            arms[kind] = json!({"file":"game/kit/lantern/src/lib.rs","line":line});
            list.push(json!({"s":s,"i":i+1,"at":at,"k":kind,"a":args,"literal":literal,"src":b.source,"o":{"v":verdict},
                "loc":{"file":"game/kit/lantern/story/book.rs","line":b.line,"col":b.column,"code":b.source}}));
        }
    }
    json!({"chapters":chapters,"scenes":scenes,"events":list,"initial":World::default().snapshot(),
        "enums":{
            "Person":Person::ALL.iter().map(|v|v.name()).collect::<Vec<_>>(),
            "Gift":Gift::ALL.iter().map(|v|v.name()).collect::<Vec<_>>(),
            "Port":Port::ALL.iter().map(|v|v.name()).collect::<Vec<_>>()
        },
        "finish":[{"name":"六岛齐至"},{"name":"灯火复燃"},{"name":"诺言兑现"}],
        "rust":{"arms":arms}
    })
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn adapter_contract() {
        let data = atlas();
        assert_eq!(data["events"].as_array().unwrap().len(), 30);
        for (_, e) in events() {
            assert_eq!(parse(&format!("{e:?}")).unwrap(), e)
        }
        let first: Value = serde_json::from_str(&replay(&[]).unwrap()).unwrap();
        assert_eq!(first["passed"], true);
        let change: Value = serde_json::from_str(&replay(&[("1.1.2", None)]).unwrap()).unwrap();
        assert_eq!(change["conflict"]["at"], "6.1.3");
        assert!(parse("点灯(火种)").is_err());
    }
}
