use super::{Event, Journey, PILGRIMS, Result, SceneRef, Write, esc, numeral};
use crate::{Art, Person};

pub(super) fn write(out: &mut impl Write, book: &Journey) -> Result<()> {
    writeln!(
        out,
        r#"
<dialog id="shelf" aria-label="目录与故事簿"></dialog>
<div id="register">
<header><h2>西游记</h2><button class="close" aria-label="关闭">×</button>
<nav class="tabs" aria-label="查阅">
<button data-tab="toc">目录</button><button data-tab="cast">人物</button>
<button data-tab="arts">法术</button><button data-tab="items">宝物</button>
<button data-tab="threads">因缘</button><button data-tab="trials">难簿</button>
<button data-tab="search">搜索</button>
</nav>
<input type="search" placeholder="按回次或篇名查找" autocomplete="off" aria-label="筛选或搜索">
<div class="note" aria-live="polite"></div></header>
<div class="listings">
<section id="toc"><h3>百回目录</h3>"#
    )?;
    for volume in book.records.chunks(5) {
        let number = volume[0].chapter.number.div_ceil(5);
        writeln!(out, r#"<div class="volume"><h4>卷{}</h4>"#, numeral(number))?;
        for r in volume {
            let c = r.chapter;
            let n = c.number;
            writeln!(
                out,
                r##"<a class="entry" href="#c{n}" data-ch="{n}"><em>第{}回</em><div>{}<small>{}</small></div></a>"##,
                numeral(n),
                esc(c.title),
                esc(c.couplet)
            )?;
        }
        writeln!(out, "</div>")?;
    }
    writeln!(out, r#"</section><section id="cast"><h3>五圣行迹</h3>"#)?;
    for p in PILGRIMS {
        writeln!(out, r#"<details class="entry"><summary>{p}</summary>"#)?;
        for (at, event, _) in book.events() {
            let label = match event {
                Event::转身(q, a, b) if p == q => format!("{a} → {b}"),
                Event::易容(_, q, face) if p == q => format!("变作{face}模样"),
                Event::复貌(_, q) if p == q => "恢复本相".to_string(),
                Event::授职(q, rank) if p == q => format!("受封{rank}"),
                Event::箍落 if p == Person::悟空 => "紧箍脱落".to_owned(),
                _ => continue,
            };
            row(out, at, &label)?;
        }
        writeln!(out, "</details>")?;
    }
    writeln!(out, r#"</section><section id="arts"><h3>神通与修行</h3>"#)?;
    for p in PILGRIMS {
        for art in book.end.arts(p) {
            writeln!(
                out,
                r#"<details class="entry"><summary>{art}<small>{p}</small></summary>"#
            )?;
            for (at, event, _) in book.events() {
                let action = match event {
                    Event::习得(q, a) if (p, art) == (q, a) => "习得",
                    Event::施展(q, a) if (p, art) == (q, a) => "施展",
                    Event::念紧箍咒 if (p, art) == (Person::唐僧, Art::紧箍咒) => "念咒",
                    Event::易容(q, ..) if (p, art) == (q, Art::七十二变) => "易容",
                    _ => continue,
                };
                row(out, at, &format!("{p} · {action}"))?;
            }
            writeln!(out, "</details>")?;
        }
    }
    writeln!(out, r#"</section><section id="items"><h3>宝物流转</h3>"#)?;
    for item in book.treasures() {
        let count = book.transfers(item).count();
        writeln!(
            out,
            r#"<details class="entry"><summary>{item}<small>{count} 笔</small></summary>"#
        )?;
        for m in book.transfers(item) {
            row(
                out,
                m.at,
                &format!("{} → {}", m.from.unwrap_or("入册"), m.to.unwrap_or("脱落")),
            )?;
        }
        writeln!(out, "</details>")?;
    }
    writeln!(out, r#"</section><section id="threads"><h3>前因后果</h3>"#)?;
    for t in book.threads() {
        writeln!(out, r#"<div class="entry">"#)?;
        row(out, t.start, t.name)?;
        if let Some((at, ending)) = t.resolution {
            row(out, at, &format!("→ {ending}"))?;
        }
        writeln!(out, "</div>")?;
    }
    writeln!(out, r#"</section><section id="trials"><h3>八十一难</h3>"#)?;
    for (n, name, ch, k, place) in book.trials() {
        writeln!(
            out,
            r##"<a class="entry" href="#c{ch}-s{k}"><em>{n:02}</em><div>{}<small>第{ch}回 · {}</small></div></a>"##,
            esc(name),
            esc(place)
        )?;
    }
    writeln!(
        out,
        r#"</section><section id="search"><h3>全书检索</h3></section></div></div>"#
    )
}

fn row(out: &mut impl Write, at: SceneRef, label: &str) -> Result<()> {
    writeln!(
        out,
        r##"<a href="#c{}-s{}">{}<small>第{}回 · 第{}幕　{}</small></a>"##,
        at.chapter,
        at.scene,
        esc(label),
        at.chapter,
        at.scene,
        esc(at.place)
    )
}
