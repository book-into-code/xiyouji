//! 单文件离线版。正文、事件和索引均在 Rust 里生成。脚本只负责翻页和查找。
use super::{escape as esc, ink, numeral};
use crate::{Event, Frame, Journey, PILGRIMS, Record, SceneRef, Status};
use std::io::{Result, Write};

mod lab;
mod register;

/// 写出包含整部书及索引的 HTML 文件。文章地址为 #c27，具体一幕为 #c27-s5。
pub fn write(out: &mut impl Write, book: &Journey) -> Result<()> {
    writeln!(
        out,
        r#"<!doctype html>
<html lang="zh-Hans">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<meta name="description" content="西游记 · 一部可以运行的中文章回小说。Rust 百回重述，含正文、事件与故事簿。">
<title>西游记 · Rust 百回重述</title>
<style>{}</style>
</head>
<body>
<svg width="0" height="0" aria-hidden="true" class="sprites" xmlns:xlink="http://www.w3.org/1999/xlink">
<defs><g id="river">{}</g></defs></svg>
{}
<main>"#,
        include_str!("reader.css"),
        ink::landscape(),
        include_str!("toolbar.html")
    )?;
    for r in &book.records {
        chapter(out, book, r)?;
    }
    writeln!(out, "</main>")?;
    register::write(out, book)?;
    writeln!(
        out,
        r#"<footer>
<details><summary>底本与许可</summary>
<p>依明代百回本《西游记》重新讲述。参考维基文库《西游记》与古登堡计划第 23962 号电子本。回目沿用旧题，短题、白话正文与事件另写。</p>
<p>books-into-code/xiyouji · v{} · MIT</p>
<pre lang="en">{}</pre></details></footer>
<script>{}</script>
</body></html>"#,
        env!("CARGO_PKG_VERSION"),
        esc(include_str!("../../../LICENSE")),
        include_str!("reader.js")
    )
}

fn chapter(out: &mut impl Write, book: &Journey, record: &Record) -> Result<()> {
    let c = record.chapter;
    let n = c.number;
    let title = esc(c.title);
    let number = numeral(n);
    let size = if c.title.chars().count() > 9 {
        "long"
    } else {
        "short"
    };
    writeln!(
        out,
        r##"<article id="c{n}" data-number="{n}" aria-labelledby="title{n}">
<header class="mast">
<svg aria-hidden="true" class="river" viewBox="0 0 740 300"><use href="#river"/></svg>
<div class="heading"><span class="folio">卷{}<i></i>第{number}回</span>
<h1 class="{size}" id="title{n}" tabindex="-1">{title}</h1>
<div class="couplet">{}</div></div></header><div class="leaf">"##,
        numeral(n.div_ceil(5)),
        esc(c.couplet)
    )?;
    for (i, f) in record.frames.iter().enumerate() {
        let k = i + 1;
        let at = SceneRef {
            chapter: n,
            scene: k,
            place: f.scene.place,
        };
        writeln!(
            out,
            r##"<section class="scene" id="c{n}-s{k}" tabindex="-1">
<h2><a href="#c{n}-s{k}"><span>{:02}</span>{}</a></h2>"##,
            k,
            esc(at.place)
        )?;
        for p in f.scene.paragraphs {
            writeln!(out, "<p>{}</p>", esc(p))?;
        }
        events(out, book, at, f)?;
        writeln!(out, "</section>")?;
    }
    writeln!(out, r##"<nav class="turn" aria-label="第{number}回翻页">"##)?;
    if let Some(prev) = book.record(n - 1) {
        writeln!(
            out,
            r##"<a href="#c{}"><small>← 上一回</small>{}</a>"##,
            n - 1,
            esc(prev.chapter.title)
        )?;
    } else {
        writeln!(
            out,
            r##"<a class="begin" href="#register" data-view="toc"><small>全书</small>百回目录</a>"##
        )?;
    }
    if let Some(next) = n.checked_add(1).and_then(|m| book.record(m)) {
        writeln!(
            out,
            r##"<a href="#c{}"><small>下一回 →</small>{}</a>"##,
            n + 1,
            esc(next.chapter.title)
        )?;
    } else {
        writeln!(
            out,
            r##"<a href="#c1"><small>全书完</small>再读开篇 ↺</a>"##
        )?;
    }
    writeln!(out, "</nav></div></article>")
}

fn events(out: &mut impl Write, book: &Journey, at: SceneRef, f: &Frame) -> Result<()> {
    let s = &f.state;
    writeln!(
        out,
        r#"<aside aria-label="本幕 Rust 事件" class="trace"><header>Rust <span>第 {} 幕 · 已历 {} 难</span></header>"#,
        at.scene,
        s.trials().len()
    )?;
    for (i, &(event, source)) in f.scene.events.iter().enumerate() {
        let (op, args) = source.split_at(source.find('(').unwrap_or(source.len()));
        write!(
            out,
            r#"<div class="instruction"><code><b>{}</b>{}</code>"#,
            esc(op),
            esc(args)
        )?;
        // 对应两端都从执行过的事件定位，同名因缘可以在结清之后重开。
        let link = match event {
            Event::起因(name) => book
                .threads()
                .iter()
                .find(|t| t.name == name && t.start == at)
                .and_then(|t| t.resolution.map(|(end, _)| ("后果", end))),
            Event::了结(name, _) => book
                .threads()
                .iter()
                .find(|t| t.name == name && t.resolution.is_some_and(|(end, _)| end == at))
                .map(|t| ("前因", t.start)),
            _ => None,
        };
        if let Some((what, to)) = link {
            write!(
                out,
                r##"<a href="#c{}-s{}">{what} · 第{}回</a>"##,
                to.chapter, to.scene, to.chapter
            )?;
        }
        lab::button(out, book, at, i + 1)?;
        writeln!(out, "</div>")?;
    }
    write!(out, r#"<details><summary>幕末人物与未了因缘</summary>"#)?;
    for p in PILGRIMS {
        let status = s.status(p);
        if status == Status::未现 {
            continue;
        }
        let role = s
            .ranks()
            .get(&p)
            .map_or_else(|| status.to_string(), ToString::to_string);
        write!(out, "<div><strong>{p}</strong>　{role}")?;
        let face = s.appearance(p);
        if face != p {
            write!(out, " · {face}相")?;
        }
        let arts: Vec<_> = s.arts(p).map(|art| art.to_string()).collect();
        if !arts.is_empty() {
            write!(out, "<small>{}</small>", arts.join("、"))?;
        }
        writeln!(out, "</div>")?;
    }
    let open = s.pending().iter().copied().collect::<Vec<_>>().join("、");
    writeln!(
        out,
        "<div>未了因缘　{}</div></details></aside>",
        if open.is_empty() {
            "无".into()
        } else {
            esc(&open)
        }
    )
}
