//! 每次选择都由 Rust 在导出时试演。页面无需另写一套规则。
use super::{Journey, Result, SceneRef, Write, esc};
use crate::{
    Art::*,
    BellEffect::*,
    Event::{self, *},
    Mountain,
    Person::*,
    Rehearsal, State,
    Status::*,
    Treasure::*,
    Verdict,
};

/// 选取这一条事件涉及的状态字段。字段取自试演前后真实快照。
fn fact(event: Event, s: &State) -> (String, String) {
    let owner = |item| {
        (
            format!("{item} · 持有人"),
            s.owner(item).unwrap_or("无").to_string(),
        )
    };
    match event {
        转身(p, ..) | 授职(p, _) => (
            format!("{p} · 身份"),
            s.ranks()
                .get(&p)
                .map_or_else(|| s.status(p).to_string(), ToString::to_string),
        ),
        易容(_, p, _) | 复貌(_, p) => (format!("{p} · 面貌"), format!("{}相", s.appearance(p))),
        习得(p, a) | 施展(p, a) => (
            format!("{p} · {a}"),
            if s.knows(p, a) {
                "已学会"
            } else {
                "尚未学会"
            }
            .to_owned(),
        ),
        得宝(t, _) | 易手(t, ..) | 套走(t, _) | 动用(t, _) | 摇铃(t, ..) => owner(t),
        出宝(t, _) | 呼名(t, ..) => (
            format!("{t} · 收在其中"),
            s.inside(t).unwrap_or("无人").to_owned(),
        ),
        起因(n) | 了结(n, _) => (
            n.to_string(),
            if s.pending().contains(n) {
                "未了"
            } else if matches!(event, 起因(_)) {
                "未起"
            } else {
                "已了结"
            }
            .to_owned(),
        ),
        历难(..) => ("难簿".into(), format!("{} 难", s.trials().len())),
        打果(..) | 落果入土(_) | 推倒果树 | 甘泉活树 => (
            "人参果 · 枝头 / 土中".into(),
            format!("{} / {}", s.orchard().on_branch, s.orchard().in_soil),
        ),
        炉砖坠地 | 挥扇(..) => (
            "火焰山".into(),
            match s.mountain() {
                Mountain::未起火 => "尚未起火".into(),
                Mountain::烈火(n) => format!("烈火 · {n}"),
                Mountain::真扇(n) => format!("真扇 · {n} 下"),
                Mountain::断根 => "火根断绝".into(),
            },
        ),
        翻越火焰山 => (
            "火焰山".into(),
            if s.has_crossed() {
                "已越过"
            } else {
                "尚未越过"
            }
            .into(),
        ),
        念紧箍咒 => ("紧箍咒 · 施咒事件".into(), format!("{} 次", s.chants())),
        取经(_) => ("经书".into(), s.sutras().to_string()),
        箍落 => owner(紧箍),
    }
}

pub(super) fn button(
    out: &mut impl Write,
    book: &Journey,
    at: SceneRef,
    step: usize,
) -> Result<()> {
    let (n, k) = (at.chapter, at.scene);
    let Some(skip) = book.rehearse(n, k, step, None) else {
        return Ok(());
    };
    let mut original = skip.before.clone();
    original.act(skip.original).map_err(std::io::Error::other)?;
    let (name, before) = fact(skip.original, &skip.before);
    let (_, after) = fact(skip.original, &original);
    write!(
        out,
        r#"<button class="try" id="c{n}-s{k}-e{step}" data-place="第{n}回 · {} · 第{step}条" data-name="{}" data-before="{}" data-after="{}" aria-label="试演第{step}条">试演</button>"#,
        esc(at.place),
        esc(&name),
        esc(&before),
        esc(&after)
    )?;
    option(out, &skip, skip.original, "删去这步", "")?;
    // 除了任意删去一步，选几个典型情境供读者换人、换物、换因由。
    let variants: &[(&str, Event)] = match (n, skip.original) {
        (27, 转身(悟空, 同行, 离队)) => &[
            ("改让八戒离队", 转身(八戒, 同行, 离队)),
            ("让悟空被擒", 转身(悟空, 同行, 被擒)),
        ],
        (79, 施展(悟空, 七十二变)) => &[
            ("唐僧使七十二变", 施展(唐僧, 七十二变)),
            ("八戒使三十六变", 施展(八戒, 三十六变)),
        ],
        (16, 易手(锦襕袈裟, "金池长老", "黑熊精")) => &[
            ("让悟空先取走", 易手(锦襕袈裟, "金池长老", "悟空")),
            ("改从唐僧手里偷", 易手(锦襕袈裟, "唐僧", "黑熊精")),
        ],
        (15, 起因("三根柳叶留作救命")) => &[
            ("改种另一条因", 起因("两根柳叶留作救命")),
            ("提前了结", 了结("三根柳叶留作救命", "已经拿来救命")),
        ],
        (71, 摇铃(假铃, _, _)) => &[
            ("假铃放烟火", 摇铃(假铃, "赛太岁", 烟火飞沙)),
            ("赛太岁摇真铃", 摇铃(紫金铃, "赛太岁", 烟火飞沙)),
        ],
        (61, 挥扇(芭蕉扇, 49)) => &[
            ("只扇四十六下", 挥扇(芭蕉扇, 46)),
            ("再用假扇", 挥扇(假扇, 49)),
        ],
        (98, 易手(紫金钵盂, _, _)) => &[
            ("把钵给沙僧", 易手(紫金钵盂, "唐僧", "沙僧")),
            ("由八戒交钵", 易手(紫金钵盂, "八戒", "阿傩、伽叶")),
        ],
        _ => &[],
    };
    for &(caption, event) in variants {
        if let Some(trial) = book.rehearse(n, k, step, Some(event)) {
            option(out, &trial, event, caption, &format!("{event:?}"))?;
        }
    }
    Ok(())
}

fn option(
    out: &mut impl Write,
    trial: &Rehearsal,
    event: Event,
    caption: &str,
    source: &str,
) -> Result<()> {
    let (field, before) = fact(event, &trial.before);
    let (_, after) = fact(event, &trial.after);
    write!(
        out,
        r#"<span hidden class="alternative" data-caption="{}" data-name="{}" data-before="{}" data-after="{}" data-expr="{}" data-count="{}" "#,
        esc(caption),
        esc(&field),
        esc(&before),
        esc(&after),
        esc(source),
        trial.followed
    )?;
    match &trial.verdict {
        Verdict::Rejected(why) => write!(out, r#"data-result="reject" data-why="{}""#, esc(why))?,
        Verdict::Conflict(err) => write!(
            out,
            r#"data-result="conflict" data-where="c{}-s{}" data-stop="第{}回第{}幕" data-next="{}" data-why="{}""#,
            err.chapter,
            err.scene,
            err.chapter,
            err.scene,
            esc(err.code),
            esc(&err.reason)
        )?,
        Verdict::Unfinished(why) => {
            write!(out, r#"data-result="unfinished" data-why="{}""#, esc(why))?
        }
        Verdict::Consistent => write!(out, r#"data-result="ok""#)?,
    }
    write!(out, " ></span>")
}
