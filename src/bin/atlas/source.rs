//! 把库里的真实源码切成片段，供天书页逐段对照。片段在编译时读入，按 rustfmt 的缩进与括号配对找边界，
//! 所以页面上的代码永远和正在运行的规则是同一份；切不出来的片段会让测试失败。
use crate::json::J;

const FILES: [(&str, &str); 6] = [
    ("src/rules.rs", include_str!("../../rules.rs")),
    ("src/journey.rs", include_str!("../../journey.rs")),
    ("src/abilities.rs", include_str!("../../abilities.rs")),
    ("src/book/mod.rs", include_str!("../../book/mod.rs")),
    ("src/rehearsal.rs", include_str!("../../rehearsal.rs")),
    ("src/book/ending.rs", include_str!("../../book/ending.rs")),
];

/// 页面用的片段：键、文件、该行开头。
const ITEMS: &[(&str, &str, &str)] = &[
    ("names", "src/rules.rs", "macro_rules! names"),
    ("Person", "src/rules.rs", "names! { pub enum Person"),
    ("PILGRIMS", "src/rules.rs", "pub const PILGRIMS"),
    ("Status", "src/rules.rs", "names! { pub enum Status"),
    ("permits", "src/rules.rs", "pub fn permits"),
    ("Treasure", "src/rules.rs", "names! { pub enum Treasure"),
    ("Art", "src/rules.rs", "names! { pub enum Art"),
    ("BellEffect", "src/rules.rs", "names! { pub enum BellEffect"),
    ("bell_effect", "src/rules.rs", "pub fn bell_effect"),
    ("Sutras", "src/rules.rs", "names! { pub enum Sutras"),
    ("scrolls", "src/rules.rs", "pub fn scrolls"),
    ("Rank", "src/rules.rs", "names! { pub enum Rank"),
    ("rank", "src/rules.rs", "pub fn rank(self)"),
    ("Mountain", "src/rules.rs", "pub enum Mountain"),
    ("can_cross", "src/rules.rs", "pub fn can_cross"),
    ("fan", "src/rules.rs", "pub(crate) fn fan"),
    ("Event", "src/rules.rs", "pub enum Event"),
    ("Orchard", "src/rules.rs", "pub struct Orchard"),
    ("Orchard::default", "src/rules.rs", "impl Default for Orchard"),
    ("knock", "src/rules.rs", "pub(crate) fn knock"),
    ("topple", "src/rules.rs", "pub(crate) fn topple"),
    ("revive", "src/rules.rs", "pub(crate) fn revive"),
    ("technique", "src/abilities.rs", "pub const fn technique"),
    ("Abilities", "src/abilities.rs", "pub(crate) struct Abilities"),
    ("Abilities::apply", "src/abilities.rs", "pub const fn apply"),
    ("assert_abilities", "src/abilities.rs", "pub const fn assert_abilities"),
    ("Chapter", "src/book/mod.rs", "pub struct Chapter"),
    ("Scene", "src/book/mod.rs", "pub struct Scene"),
    ("幕", "src/book/mod.rs", "macro_rules! 幕"),
    ("回", "src/book/mod.rs", "macro_rules! 回"),
    ("装订", "src/book/mod.rs", "macro_rules! 装订"),
    ("BOOK", "src/book/mod.rs", "装订!("),
    ("CLOSING_OWNERS", "src/book/ending.rs", "pub const CLOSING_OWNERS"),
    ("State", "src/journey.rs", "pub struct State"),
    ("State::default", "src/journey.rs", "impl Default for State"),
    ("holds", "src/journey.rs", "fn holds"),
    ("sutra_step", "src/journey.rs", "fn sutra_step"),
    ("act", "src/journey.rs", "pub fn act"),
    ("finish", "src/journey.rs", "pub fn finish"),
    ("TraceError", "src/journey.rs", "pub struct TraceError"),
    ("replay", "src/journey.rs", "pub fn replay"),
    ("Verdict", "src/rehearsal.rs", "pub enum Verdict"),
    ("rehearse", "src/rehearsal.rs", "pub fn rehearse"),
];

#[derive(Debug, PartialEq, Eq)]
pub struct Snip {
    pub file: &'static str,
    /// 首行行号，从一开始。
    pub line: usize,
    pub code: String,
}

impl Snip {
    fn json(&self) -> J {
        J::obj()
            .with("file", self.file)
            .with("line", self.line)
            .with("code", self.code.as_str())
    }
}

fn file(name: &str) -> &'static str {
    FILES.iter().find(|(f, _)| *f == name).expect("known file").1
}

fn indent(line: &str) -> usize {
    line.len() - line.trim_start().len()
}

/// 一行里各种括号的净增减。跳过字符串、字符字面量与行尾注释里的括号。
fn depth(line: &str) -> i32 {
    let mut depth = 0;
    let mut chars = line.chars().peekable();
    while let Some(c) = chars.next() {
        match c {
            '"' => {
                while let Some(d) = chars.next() {
                    match d {
                        '\\' => {
                            chars.next();
                        }
                        '"' => break,
                        _ => {}
                    }
                }
            }
            '/' if chars.peek() == Some(&'/') => break,
            '\'' => {
                // 字符字面量 'x' 或 '\n'；生命周期 'static 后面没有右引号，原样放过
                let rest: Vec<char> = chars.clone().take(3).collect();
                if rest.get(1) == Some(&'\'') {
                    chars.nth(1);
                } else if rest.first() == Some(&'\\') && rest.get(2) == Some(&'\'') {
                    chars.nth(2);
                }
            }
            '{' | '(' | '[' => depth += 1,
            '}' | ')' | ']' => depth -= 1,
            _ => {}
        }
    }
    depth
}

/// 找到以 `head` 开头的那一行，连同上方紧挨着的文档注释与属性，一直取到括号配平。
pub fn block(name: &'static str, head: &str) -> Option<Snip> {
    let lines: Vec<&str> = file(name).lines().collect();
    let at = lines.iter().position(|l| l.trim_start().starts_with(head))?;
    let ind = indent(lines[at]);
    let mut start = at;
    while start > 0 {
        let prev = lines[start - 1];
        let t = prev.trim_start();
        let attached = t.starts_with("///") || t.starts_with("#[") || t.starts_with("// ");
        if indent(prev) == ind && attached {
            start -= 1;
        } else {
            break;
        }
    }
    let mut level = 0;
    let mut end = at;
    for (i, l) in lines.iter().enumerate().skip(at) {
        level += depth(l);
        end = i;
        if level <= 0 {
            break;
        }
    }
    let code = lines[start..=end]
        .iter()
        .map(|l| l.get(ind..).unwrap_or(l.trim_start()))
        .collect::<Vec<_>>()
        .join("\n");
    Some(Snip { file: name, line: start + 1, code })
}

/// `State::act` 里每个变体的那一支 match。键是变体名；`习得(..) | 施展(..)` 这样合写的一支分给两个变体。
pub fn arms() -> Vec<(String, Snip)> {
    let act = block("src/journey.rs", "pub fn act").expect("State::act");
    let lines: Vec<&str> = act.code.lines().collect();
    let m = lines.iter().position(|l| l.trim() == "match event {").expect("match event");
    let base = indent(lines[m]) + 4;
    let mut starts = Vec::new();
    let mut close = lines.len();
    for (i, l) in lines.iter().enumerate().skip(m + 1) {
        if indent(l) == base - 4 && l.trim() == "}" {
            close = i;
            break;
        }
        if indent(l) == base && !l.trim_start().starts_with('}') && l.contains("=>") {
            starts.push(i);
        }
    }
    let mut out = Vec::new();
    for (n, &s) in starts.iter().enumerate() {
        let e = starts.get(n + 1).copied().unwrap_or(close);
        let code = lines[s..e]
            .iter()
            .map(|l| l.get(base..).unwrap_or(l.trim_start()))
            .collect::<Vec<_>>()
            .join("\n");
        let pattern = lines[s].split("=>").next().unwrap_or("");
        for alt in pattern.split('|') {
            let name: String = alt.trim().chars().take_while(|c| !matches!(c, '(' | ' ')).collect();
            if !name.is_empty() {
                out.push((
                    name,
                    Snip { file: act.file, line: act.line + s, code: code.clone() },
                ));
            }
        }
    }
    out
}

/// `State::act` 在进入 match 之前的公共检查（法术表）。
pub fn act_head() -> Snip {
    let act = block("src/journey.rs", "pub fn act").expect("State::act");
    let lines: Vec<&str> = act.code.lines().collect();
    let m = lines.iter().position(|l| l.trim() == "match event {").expect("match event");
    let code = lines[..m].join("\n");
    Snip { file: act.file, line: act.line, code }
}

pub fn data() -> J {
    let mut items = J::obj();
    for &(key, name, head) in ITEMS {
        let snip = block(name, head).unwrap_or_else(|| panic!("源码里找不到 {head}"));
        items.set(key, snip.json());
    }
    let mut arms_json = J::obj();
    for (name, snip) in arms() {
        arms_json.set(&name, snip.json());
    }
    J::obj()
        .with("items", items)
        .with("arms", arms_json)
        .with("actHead", act_head().json())
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::spec::KINDS;

    #[test]
    fn every_item_is_found_and_balanced() {
        for &(key, name, head) in ITEMS {
            let snip = block(name, head).unwrap_or_else(|| panic!("{key}"));
            let first = snip.code.lines().find(|l| !l.starts_with("//") && !l.starts_with("#[")).unwrap();
            assert!(first.starts_with(head), "{key}: {first}");
            let open: i32 = snip.code.lines().map(depth).sum();
            assert_eq!(open, 0, "{key} 括号未配平");
        }
        let permits = block("src/rules.rs", "pub fn permits").unwrap();
        assert!(permits.code.starts_with("/// 人物能否"));
        assert!(permits.code.ends_with('}'));
        let names = block("src/rules.rs", "names! { pub enum Person").unwrap();
        assert_eq!(names.code.lines().count(), 1);
        let book = block("src/book/mod.rs", "装订!(").unwrap();
        assert!(book.code.ends_with(");"), "{}", book.code);
    }

    #[test]
    fn every_event_has_its_own_arm() {
        let arms = arms();
        for k in KINDS {
            let arm = arms.iter().find(|(n, _)| n == k.name).unwrap_or_else(|| panic!("{}", k.name));
            assert!(arm.1.code.starts_with(k.name) || arm.1.code.contains(&format!("| {}", k.name)));
        }
        let (_, turn) = arms.iter().find(|(n, _)| n == "转身").unwrap();
        let src = file("src/journey.rs");
        assert_eq!(src.lines().nth(turn.line - 1).unwrap().trim_start(), turn.code.lines().next().unwrap());
        assert!(act_head().code.contains("technique()"));
    }
}
