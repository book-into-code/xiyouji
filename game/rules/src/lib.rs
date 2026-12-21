//! 一次请求只产生一条新世界线。原有故事不做修改，后文遇到首个不满足的前提时停止。
#[allow(dead_code)]
#[path = "../../../src/bin/atlas/json.rs"]
mod json;
#[path = "../../../src/bin/atlas/mirror.rs"]
mod mirror;
#[allow(dead_code)]
#[path = "../../../src/bin/atlas/spec.rs"]
mod spec;
use json::J;
use mirror::{Mirror, ops_json};
use serde_json::Value;
#[cfg(any(target_arch = "wasm32", test))]
use spec::{Arg, Ty};
use xiyouji::{BOOK, Event};

const HEADER: &str = r#"// ThreeRT · 分支中覆盖的事件。位置从 1 起算，None 表示跳过。
#[allow(unused_imports)]
use xiyouji::{Art::*, BellEffect::*, Event, Event::*, Person::*, Rank::*, Status::*, Sutras::*, Treasure::*};
pub const EDITS: &[(&str, Option<Event>)] = &[
"#;

#[cfg(any(target_arch = "wasm32", test))]
fn split_arguments(s: &str) -> Result<Vec<&str>, String> {
    let mut result = Vec::new();
    let (mut quoted, mut escape, mut offset) = (false, false, 0);
    for (i, ch) in s.char_indices() {
        if escape {
            escape = false;
            continue;
        }
        match ch {
            '\\' if quoted => escape = true,
            '"' => quoted = !quoted,
            ',' if !quoted => {
                result.push(s[offset..i].trim());
                offset = i + 1
            }
            _ => {}
        }
    }
    if quoted || escape {
        return Err("字符串没有闭合".into());
    }
    if !s.trim().is_empty() {
        result.push(s[offset..].trim())
    }
    Ok(result)
}

/// Event 使用书中静态字串。浏览器对每次请求实例化一个独立模块，返回后整块内存释放。
/// 此函数仅供单次请求使用，所有字串之和受 LIMIT 限制。
#[cfg(any(target_arch = "wasm32", test))]
fn literal(input: &str) -> Result<&'static str, String> {
    let s: String =
        serde_json::from_str(input).map_err(|_| format!("名字须用双引号标明，收到 {input}"))?;
    if s.chars().any(char::is_control) || s.len() > 640 {
        return Err("名字过长或含控制字符".into());
    }
    Ok(Box::leak(s.into_boxed_str()))
}

#[cfg(any(target_arch = "wasm32", test))]
fn parse_event(src: &str) -> Result<Event, String> {
    let src = src.trim();
    let (name, args) = if let Some((name, rest)) = src.split_once('(') {
        let rest = rest.strip_suffix(')').ok_or("缺少右括号")?;
        (name.trim(), split_arguments(rest)?)
    } else {
        (src, Vec::new())
    };
    let k = spec::kind(name).ok_or_else(|| format!("未知事件 {name}"))?;
    if k.params.len() != args.len() {
        return Err(format!("{} 需要 {} 项参数", name, k.params.len()));
    }
    let mut typed = vec![];
    for (&(ty, field), v) in k.params.iter().zip(args) {
        let invalid = || {
            format!(
                "{} 的{}不是有效的 {} 值，收到 {}",
                name,
                field,
                ty.rust(),
                v
            )
        };
        typed.push(match ty {
            Ty::Person => Arg::Person(v.parse().map_err(|_| invalid())?),
            Ty::Status => Arg::Status(v.parse().map_err(|_| invalid())?),
            Ty::Art => Arg::Art(v.parse().map_err(|_| invalid())?),
            Ty::Treasure => Arg::Treasure(v.parse().map_err(|_| invalid())?),
            Ty::Sutras => Arg::Sutras(v.parse().map_err(|_| invalid())?),
            Ty::Bell => Arg::Bell(v.parse().map_err(|_| invalid())?),
            Ty::Rank => Arg::Rank(v.parse().map_err(|_| invalid())?),
            Ty::U8 => Arg::U8(v.parse().map_err(|_| invalid())?),
            Ty::Str => Arg::Str(literal(v)?),
            Ty::OptStr if v == "None" => Arg::OptStr(None),
            Ty::OptStr => Arg::OptStr(Some(literal(
                v.strip_prefix("Some(")
                    .and_then(|s| s.strip_suffix(')'))
                    .ok_or_else(invalid)?,
            )?)),
        })
    }
    spec::build(name, &typed).ok_or_else(|| format!("无法组装 {name}"))
}

fn convert(j: J) -> Value {
    match j {
        J::Null => Value::Null,
        J::Bool(x) => x.into(),
        J::Int(x) => x.into(),
        J::Str(x) => x.into(),
        J::Arr(items) => Value::Array(items.into_iter().map(convert).collect()),
        J::Obj(entries) => Value::Object(
            entries
                .into_iter()
                .map(|(key, v)| (key, convert(v)))
                .collect(),
        ),
    }
}

pub fn replay(edits: &[(&str, Option<Event>)]) -> Result<String, String> {
    let mut world = Mirror::default();
    let events = BOOK.iter().flat_map(|v| v.iter()).flat_map(|ch| {
        ch.scenes.iter().enumerate().flat_map(move |(s, scene)| {
            scene
                .events
                .iter()
                .enumerate()
                .map(move |(i, &(e, _))| (format!("{}.{}.{}", ch.number, s + 1, i + 1), e))
        })
    });
    let result = novel_runtime::walk(events, edits, HEADER, |event| {
        world.act(event).map(|ops| convert(ops_json(ops)))
    })?;
    Ok(result
        .finish(
            convert(world.snapshot()),
            &world.checks(),
            world.state.finish(),
        )
        .to_string())
}

#[cfg(any(target_arch = "wasm32", test))]
fn request(input: &[u8]) -> Result<String, String> {
    novel_runtime::request(input, parse_event, replay)
}
novel_runtime::expose!(request);

#[cfg(test)]
mod tests {
    use super::*;
    fn play(edits: &[(&str, Option<Event>)]) -> serde_json::Value {
        serde_json::from_str(&replay(edits).unwrap()).unwrap()
    }
    #[test]
    fn every_literal_is_typed() {
        for (_, e, _) in xiyouji::run().unwrap().events() {
            assert_eq!(parse_event(&format!("{e:?}")), Ok(e))
        }
        assert!(parse_event("施展(悟空, 金箍棒)").is_err());
        assert!(parse_event("动用(金箍棒, \"悟空\"); panic!()").is_err());
        assert!(parse_event("转身(悟空, 猴王, 石猴)").is_ok());
    }
    #[test]
    fn canonical_and_forks() {
        let run = play(&[]);
        assert_eq!(run["passed"], true);
        assert_eq!(run["steps"], 1331);
        assert_eq!(run["source"], format!("{HEADER}];\n"));
        let run = play(&[("27.5.3", None)]);
        assert!(run["conflict"]["at"].as_str().unwrap().starts_with("31."));
        let cut = play(&[("61.5.1", None), ("61.5.2", None)]);
        assert!(!cut["passed"].as_bool().unwrap());
        assert!(cut["conflict"].is_null());
        assert_eq!(cut["end"]["sutras"], "传入东土");
        assert_eq!(cut["steps"], 1329);
        assert!(request(br#"[{"at":"1.1.1","code":null},{"at":"1.1.1","code":null}]"#).is_err());
        assert!(request(br#"[{"at":"900.2.3","code":null}]"#).is_err());
    }
}
