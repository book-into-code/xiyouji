//! Book-independent replay and browser ABI. The author supplies the event type and the rules.
//! Never evaluate user text. Decode an allow-listed literal, then regenerate source from the enum.
use serde_json::{Value, json};
use std::collections::BTreeMap;
use std::fmt::Debug;

pub const LIMIT: usize = 64 * 1024;
pub const MAX_EDITS: usize = 256;
pub type Edit<'a, E> = (&'a str, Option<E>);

pub fn request<E>(
    input: &[u8],
    parse: impl Fn(&str) -> Result<E, String>,
    run: impl Fn(&[Edit<'_, E>]) -> Result<String, String>,
) -> Result<String, String> {
    if input.len() > LIMIT {
        return Err("改写超过 64 KiB".into());
    }
    let rows: Vec<Value> = serde_json::from_slice(input).map_err(|_| "改写必须是 JSON 数组")?;
    if rows.len() > MAX_EDITS {
        return Err("改写数量过多".into());
    }
    let mut edits = Vec::with_capacity(rows.len());
    for row in &rows {
        let id = row
            .get("at")
            .and_then(Value::as_str)
            .ok_or("每一项都需要 at")?;
        let event = match row.get("code") {
            Some(Value::Null) => None,
            Some(Value::String(literal)) => {
                Some(parse(literal).map_err(|err| format!("{id} · {err}"))?)
            }
            _ => return Err(format!("{id} 需要字符串或 null 类型的 code")),
        };
        edits.push((id, event));
    }
    run(&edits)
}

pub struct Replay {
    pub steps: usize,
    pub deltas: Vec<Value>,
    pub conflict: Option<Value>,
    pub source: String,
    pub edits: Vec<Value>,
}

impl Replay {
    pub fn finish(self, end: Value, checks: &[bool], result: Result<(), String>) -> Value {
        json!({
            "passed": self.conflict.is_none() && result.is_ok(),
            "reason": result.err(),
            "end": end, "checks": checks, "steps": self.steps, "deltas": self.deltas,
            "conflict": self.conflict, "source": self.source, "edits": self.edits
        })
    }
}

/// Every story step has a stable address. A skipped step consumes time but does not act.
/// A failed precondition terminates the simulation. Edits further ahead remain in the source
/// so that the player can repair this branch without losing later decisions.
pub fn walk<E: Copy + Debug>(
    events: impl IntoIterator<Item = (String, E)>,
    edits: &[Edit<'_, E>],
    header: &str,
    mut act: impl FnMut(E) -> Result<Value, String>,
) -> Result<Replay, String> {
    if edits.len() > MAX_EDITS {
        return Err("每个世界最多修改 256 条事件".into());
    }
    let mut overrides = BTreeMap::new();
    for &(at, event) in edits {
        if overrides.insert(at, event).is_some() {
            return Err(format!("重复修改 {at}"));
        }
    }
    let mut r = Replay {
        steps: 0,
        deltas: Vec::new(),
        conflict: None,
        edits: Vec::new(),
        source: header.to_owned(),
    };
    for (index, (at, original)) in events.into_iter().enumerate() {
        let event = if let Some(change) = overrides.remove(at.as_str()) {
            r.source.push_str(&format!("    ({at:?}, {change:?}),\n"));
            r.edits
                .push(json!({"at":at, "code":change.map(|e|format!("{e:?}"))}));
            change
        } else {
            Some(original)
        };
        if r.conflict.is_some() {
            continue;
        }
        match event {
            None => r.deltas.push(Value::Array(Vec::new())),
            Some(e) => match act(e) {
                Ok(d) => {
                    r.steps += 1;
                    r.deltas.push(d);
                }
                Err(why) => {
                    r.conflict =
                        Some(json!({"at":at, "index":index, "reason":why, "code":format!("{e:?}")}))
                }
            },
        }
    }
    if let Some((at, _)) = overrides.first_key_value() {
        return Err(format!("原书没有这个事件 {at}"));
    }
    r.source.push_str("];\n");
    Ok(r)
}

#[doc(hidden)]
pub fn error_json(err: String) -> String {
    json!({"error":err}).to_string()
}

/// Host creates a fresh WebAssembly instance per request. No memory allocation ABI or eval required.
#[macro_export]
macro_rules! expose {
    ($request:path) => {
        #[cfg(target_arch = "wasm32")]
        mod wasm {
            use super::*;
            use std::cell::RefCell;
            thread_local! {
                static INPUT: RefCell<Vec<u8>> = const { RefCell::new(Vec::new()) };
                static OUTPUT: RefCell<String> = const { RefCell::new(String::new()) };
            }
            #[unsafe(no_mangle)]
            pub extern "C" fn push(byte: u8) {
                INPUT.with_borrow_mut(|v| {
                    if v.len() <= $crate::LIMIT {
                        v.push(byte)
                    }
                });
            }
            #[unsafe(no_mangle)]
            pub extern "C" fn run() -> usize {
                OUTPUT.with_borrow_mut(|out| {
                    if out.is_empty() {
                        *out =
                            INPUT.with_borrow(|v| $request(v).unwrap_or_else($crate::error_json));
                    }
                    out.as_ptr() as usize
                })
            }
            #[unsafe(no_mangle)]
            pub extern "C" fn length() -> usize {
                OUTPUT.with_borrow(String::len)
            }
        }
    };
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn stop_once_preserve_future_changes() {
        let mut count = 0;
        let r = walk(
            [("a".into(), 1), ("b".into(), 2), ("c".into(), 3)],
            &[("c", None), ("a", Some(4))],
            "H",
            |e| {
                count += 1;
                if e == 2 {
                    Err("missing".into())
                } else {
                    Ok(json!([e]))
                }
            },
        )
        .unwrap();
        assert_eq!(count, 2);
        assert_eq!(r.steps, 1);
        assert_eq!(r.edits.len(), 2);
        assert_eq!(r.deltas[0], json!([4]));
        assert_eq!(r.conflict.unwrap()["index"], 1);
    }
}
