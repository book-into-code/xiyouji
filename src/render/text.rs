use super::numeral;
use crate::{Journey, PILGRIMS, Record, State};
use std::io::{Result, Write};

pub fn toc(out: &mut impl Write, book: &Journey) -> Result<()> {
    for r in &book.records {
        let ch = r.chapter;
        if ch.number % 5 == 1 {
            writeln!(out, "\n卷{}\n", numeral(ch.number.div_ceil(5)))?;
        }
        writeln!(out, "{:03}  {}　〈{}〉", ch.number, ch.couplet, ch.title)?;
    }
    Ok(())
}

pub fn show(out: &mut impl Write, r: &Record, code: bool) -> Result<()> {
    let ch = r.chapter;
    writeln!(
        out,
        "\n第{}回　{}\n{}\n",
        numeral(ch.number),
        ch.title,
        ch.couplet
    )?;
    for (k, f) in r.frames.iter().enumerate() {
        writeln!(out, "〔{}〕\n", f.scene.place)?;
        for p in f.scene.paragraphs {
            writeln!(out, "　　{p}\n")?;
        }
        if code {
            for &(_, source) in f.scene.events {
                writeln!(out, "    {source}")?;
            }
            writeln!(
                out,
                "    // 第 {} 幕 · 难簿已记 {} 难\n",
                k + 1,
                f.state.trials().len()
            )?;
        }
    }
    if code {
        state(
            out,
            &r.frames
                .last()
                .expect("replay rejects empty chapters")
                .state,
        )?;
    }
    Ok(())
}

pub fn state(out: &mut impl Write, s: &State) -> Result<()> {
    for who in PILGRIMS {
        let status = s
            .ranks()
            .get(&who)
            .map_or_else(|| s.status(who).to_string(), ToString::to_string);
        let face = s.appearance(who);
        if face != who {
            write!(out, "{who}〔{status}·{face}相〕 ")?;
        } else {
            write!(out, "{who}〔{status}〕 ")?;
        }
    }
    writeln!(
        out,
        "\n已历 {} 难 · {} · 有字经 {} 卷",
        s.trials().len(),
        s.sutras(),
        s.sutras().scrolls()
    )?;
    if !s.pending().is_empty() {
        writeln!(
            out,
            "未了因缘　{}",
            s.pending().iter().copied().collect::<Vec<_>>().join("、")
        )?;
    }
    Ok(())
}

pub fn trials(out: &mut impl Write, book: &Journey) -> Result<()> {
    for (n, name, chapter, scene, place) in book.trials() {
        writeln!(out, "{n:02}  {name}　·　第{chapter}回 第{scene}幕　{place}")?;
    }
    Ok(())
}

/// Return a short window in Unicode scalars. Byte indices could split a Chinese character.
fn excerpt(s: &str, term: &str) -> Option<String> {
    let (left, right) = s.split_once(term)?;
    let prefix: String = left
        .chars()
        .rev()
        .take(14)
        .collect::<Vec<_>>()
        .into_iter()
        .rev()
        .collect();
    let suffix: String = right.chars().take(22).collect();
    Some(format!(
        "{}{}{}{}{}",
        if left.len() > prefix.len() { "…" } else { "" },
        prefix,
        term,
        suffix,
        if right.len() > suffix.len() {
            "…"
        } else {
            ""
        }
    ))
}

pub fn find(out: &mut impl Write, book: &Journey, term: &str) -> Result<()> {
    let mut count = 0;
    for r in &book.records {
        let c = r.chapter;
        if c.title.contains(term) || c.couplet.contains(term) {
            writeln!(out, "{:03}　{}　{}", c.number, c.title, c.couplet)?;
            count += 1;
        }
        for (i, f) in r.frames.iter().enumerate() {
            let s = f.scene;
            let snippet = s
                .paragraphs
                .iter()
                .copied()
                .chain(s.events.iter().map(|&(_, code)| code))
                .chain([s.place])
                .find_map(|text| excerpt(text, term));
            if let Some(line) = snippet {
                writeln!(out, "{:03}.{}　{}　{}", c.number, i + 1, s.place, line)?;
                count += 1;
            }
        }
    }
    writeln!(out, "共 {count} 处（每幕至多一条）")
}

pub fn treasure(out: &mut impl Write, book: &Journey, item: crate::Treasure) -> Result<()> {
    writeln!(out, "〔{item}〕")?;
    let mut entries = book.transfers(item).peekable();
    if entries.peek().is_none() {
        return writeln!(out, "尚未出场");
    }
    for e in entries {
        writeln!(
            out,
            "{}　{} → {}",
            e.at,
            e.from.unwrap_or("入册"),
            e.to.unwrap_or("脱落")
        )?;
    }
    Ok(())
}

pub fn threads(out: &mut impl Write, book: &Journey, word: &str) -> Result<()> {
    let mut count = 0;
    for thread in book.threads() {
        if !thread.name.contains(word)
            && !thread.resolution.is_some_and(|(_, end)| end.contains(word))
        {
            continue;
        }
        count += 1;
        writeln!(out, "{}　{}", thread.start, thread.name)?;
        match thread.resolution {
            Some((at, end)) => writeln!(out, "  → {at}　{end}")?,
            None => writeln!(out, "  → 未了")?,
        }
    }
    writeln!(out, "共 {count} 条因缘")
}

pub fn person(out: &mut impl Write, book: &Journey, who: crate::Person) -> Result<()> {
    writeln!(out, "〔{who}〕")?;
    for (at, _, source) in book.identities(who) {
        writeln!(out, "{at}　{source}")?;
    }
    let learned = book
        .end
        .arts(who)
        .map(|a| a.to_string())
        .collect::<Vec<_>>();
    writeln!(out, "修习　{}", learned.join("、"))
}

pub fn art(out: &mut impl Write, book: &Journey, what: crate::Art) -> Result<()> {
    writeln!(out, "〔{what}〕")?;
    for (at, _, _, source) in book.art_history(what) {
        writeln!(out, "{at}　{source}")?;
    }
    Ok(())
}

pub fn rehearsal(out: &mut impl Write, t: &crate::Rehearsal) -> Result<()> {
    use crate::Verdict::*;
    writeln!(out, "{}　删去 {}", t.at, t.source)?;
    if t.followed != 0 {
        writeln!(out, "又执行 {} 条指令", t.followed)?;
    }
    match &t.verdict {
        Rejected(why) => writeln!(out, "当场拒绝　{why}"),
        Conflict(err) => writeln!(out, "后文冲突　{err}"),
        Unfinished(why) => writeln!(out, "合卷未过　{why}"),
        Consistent => writeln!(out, "现有检查全部通过"),
    }
}
