//! 把一次完整回放整理成页面用的数据。状态的每一处变化都由 `State::act` 实际执行得出，
//! 页面只按这里给出的增量折叠，不重新实现任何规则。
use crate::json::J;
use crate::spec::{self, GROUPS, KINDS, Ty};
use std::collections::BTreeMap;
use xiyouji::{
    BOOK, BellEffect, CLOSING_OWNERS, Event, Journey, PILGRIMS, Rank, State, Status,
    Sutras, Treasure, Verdict,
};

use crate::mirror::{CHECKS, Mirror, ops_json, s};

/// 全书事件的平铺位置：回、幕（从一开始）、幕内序号（从一开始）。
pub struct Flat {
    pub chapter: u8,
    pub scene: usize,
    pub step: usize,
    pub scene_index: usize,
    pub event: Event,
    pub source: &'static str,
}

pub fn flatten(book: &Journey) -> Vec<Flat> {
    let mut out = Vec::new();
    let mut scene_index = 0;
    for r in &book.records {
        for (k, f) in r.frames.iter().enumerate() {
            for (i, &(event, source)) in f.scene.events.iter().enumerate() {
                out.push(Flat {
                    chapter: r.chapter.number,
                    scene: k + 1,
                    step: i + 1,
                    scene_index,
                    event,
                    source,
                });
            }
            scene_index += 1;
        }
    }
    out
}

fn verdict_json(v: &Verdict, at: usize, followed: usize) -> J {
    match v {
        Verdict::Rejected(why) => J::obj().with("v", "rejected").with("why", why.as_str()),
        Verdict::Conflict(e) => J::obj()
            .with("v", "conflict")
            .with("why", e.reason.as_str())
            .with("code", e.code)
            .with("chapter", e.chapter)
            .with("scene", e.scene)
            .with("at", at + 1 + followed),
        Verdict::Unfinished(why) => J::obj().with("v", "unfinished").with("why", why.as_str()),
        Verdict::Consistent => J::obj().with("v", "consistent"),
    }
    .with("followed", followed)
}

fn arg_json(a: spec::Arg) -> J {
    match a {
        spec::Arg::U8(n) => J::from(n),
        other => other.text().into(),
    }
}

fn event_json(event: Event) -> (J, J) {
    let (kind, args) = spec::split(event);
    (
        J::from(kind.name),
        J::Arr(args.into_iter().map(arg_json).collect()),
    )
}

/// 全书数据，连同天书页对照用的库源码片段。
pub fn data(book: &Journey) -> J {
    let flat = flatten(book);
    let mut events = Vec::with_capacity(flat.len());
    let mut mirror = Mirror::default();
    let initial = mirror.snapshot();
    let mut transfers = Vec::new();
    let mut threads: Vec<J> = Vec::new();
    let mut open_threads: BTreeMap<&str, usize> = BTreeMap::new();
    let mut checks = vec![(false, None::<usize>); CHECKS.len()];
    let mut history: Vec<Vec<usize>> = vec![Vec::new(); CHECKS.len()];
    {
        let start = mirror.checks();
        for (i, ok) in start.into_iter().enumerate() {
            checks[i].0 = ok;
        }
    }
    let frames: Vec<&State> = book
        .records
        .iter()
        .flat_map(|r| r.frames.iter().map(|f| &f.state))
        .collect();

    for (idx, f) in flat.iter().enumerate() {
        let ops = mirror
            .act(f.event)
            .expect("the book has already been verified");
        for o in &ops {
            if o[0] == J::from("owners") {
                transfers.push(
                    J::obj()
                        .with("e", idx)
                        .with("item", o[1].clone())
                        .with("from", o[2].clone())
                        .with("to", o[3].clone()),
                );
            }
        }
        match f.event {
            Event::起因(name) => {
                open_threads.insert(name, threads.len());
                threads.push(
                    J::obj()
                        .with("name", name)
                        .with("start", idx)
                        .with("end", J::Null),
                );
            }
            Event::了结(name, end) => {
                let t = open_threads.remove(name).expect("verified opening");
                threads[t].set("end", idx);
                threads[t].set("result", end);
            }
            _ => {}
        }
        for (i, ok) in mirror.checks().into_iter().enumerate() {
            if ok != checks[i].0 {
                history[i].push(idx);
                checks[i] = (ok, ok.then_some(idx));
            }
        }
        let (kind, args) = event_json(f.event);
        let mut ev = J::obj()
            .with("s", f.scene_index)
            .with("i", f.step)
            .with("k", kind)
            .with("a", args)
            .with("src", f.source)
            .with("literal", format!("{:?}", f.event))
            .with("d", ops_json(ops));
        if let Some((who, art)) = f.event.technique() {
            ev.set("t", vec![s(who), s(art)]);
        }
        events.push(ev);
        let last_in_scene = flat
            .get(idx + 1)
            .is_none_or(|n| n.scene_index != f.scene_index);
        if last_in_scene {
            let frame = frames[f.scene_index];
            assert_eq!(
                &mirror.state, frame,
                "回放镜像与书中第 {} 回第 {} 幕的存档不一致",
                f.chapter, f.scene
            );
            assert_eq!(
                mirror.checks().iter().all(|&ok| ok),
                frame.finish().is_ok(),
                "第 {} 回第 {} 幕：分项合卷条件与 State::finish 不一致",
                f.chapter,
                f.scene
            );
        }
    }
    assert_eq!(mirror.state, book.end);
    assert_eq!(
        mirror.checks().iter().all(|&ok| ok),
        book.end.finish().is_ok()
    );
    assert_eq!(
        transfers.len(),
        book.treasures().map(|t| book.transfers(t).count()).sum()
    );
    assert_eq!(threads.len(), book.threads().len());

    // 逐条删除试演。每一次都从上一幕的存档出发，独立执行。
    for (idx, f) in flat.iter().enumerate() {
        let trial = book
            .rehearse(f.chapter, f.scene, f.step, None)
            .expect("every event has a position");
        let v = verdict_json(&trial.verdict, idx, trial.followed);
        if let J::Obj(fields) = &mut events[idx] {
            fields.push(("o".into(), v));
        }
    }

    let mut chapters = Vec::new();
    let mut scenes = Vec::new();
    let mut volumes = Vec::new();
    let mut scene_index = 0;
    let mut n = 0;
    for (v, vol) in BOOK.iter().enumerate() {
        let mut list = Vec::new();
        for _ in vol.iter() {
            let r = &book.records[n];
            n += 1;
            let mut ids = Vec::new();
            for f in &r.frames {
                ids.push(J::from(scene_index));
                scenes.push(
                    J::obj()
                        .with("c", r.chapter.number)
                        .with("k", ids.len())
                        .with("place", f.scene.place)
                        .with("text", f.scene.paragraphs.to_vec()),
                );
                scene_index += 1;
            }
            list.push(J::from(r.chapter.number));
            chapters.push(
                J::obj()
                    .with("n", r.chapter.number)
                    .with("vol", v + 1)
                    .with("title", r.chapter.title)
                    .with("couplet", r.chapter.couplet)
                    .with("scenes", ids),
            );
        }
        volumes.push(J::from(list));
    }

    let mut enums = J::obj();
    for t in Ty::ALL {
        if let Some(values) = t.values() {
            enums.set(t.rust(), values);
        }
    }
    let mut transitions = J::obj();
    for p in PILGRIMS {
        let mut legal = Vec::new();
        for &a in Status::ALL {
            for &b in Status::ALL {
                if a.permits(p, b) {
                    legal.push(J::from(vec![s(a), s(b)]));
                }
            }
        }
        transitions.set(&p.to_string(), legal);
    }
    let mut ranks = J::obj();
    for p in PILGRIMS {
        ranks.set(&p.to_string(), s(p.rank()));
    }
    let mut bells = J::obj();
    for &t in Treasure::ALL {
        if let Some(e) = t.bell_effect() {
            bells.set(&t.to_string(), s(e));
        }
    }
    let mut scrolls = J::obj();
    for &x in Sutras::ALL {
        scrolls.set(&x.to_string(), x.scrolls());
    }
    let mut counts_by_kind: BTreeMap<&str, usize> = BTreeMap::new();
    for f in &flat {
        *counts_by_kind
            .entry(spec::split(f.event).0.name)
            .or_default() += 1;
    }
    let kinds: Vec<J> = KINDS
        .iter()
        .map(|k| {
            J::obj()
                .with("name", k.name)
                .with("group", k.group)
                .with(
                    "params",
                    k.params
                        .iter()
                        .map(|&(t, label)| J::from(vec![J::from(t.rust()), J::from(label)]))
                        .collect::<Vec<_>>(),
                )
                .with("gloss", k.gloss)
                .with("checks", k.checks.to_vec())
                .with("effects", k.effects.to_vec())
                .with("count", counts_by_kind.get(k.name).copied().unwrap_or(0))
        })
        .collect();
    let types: Vec<J> = Ty::ALL
        .iter()
        .map(|t| J::obj().with("rust", t.rust()).with("gloss", t.gloss()))
        .collect();
    let finish: Vec<J> = CHECKS
        .iter()
        .enumerate()
        .map(|(i, (name, gloss))| {
            J::obj()
                .with("name", *name)
                .with("gloss", *gloss)
                .with("ok", checks[i].0)
                .with("at", checks[i].1)
                .with("flips", history[i].clone())
        })
        .collect();
    let (scene_count, event_count, chars) = book.counts();
    let _ = (Rank::ALL, BellEffect::ALL);
    J::obj()
        .with(
            "counts",
            J::obj()
                .with("chapters", book.records.len())
                .with("scenes", scene_count)
                .with("events", event_count)
                .with("chars", chars)
                .with("treasures", book.treasures().count())
                .with("threads", book.threads().len())
                .with("pending", book.end.pending().len()),
        )
        .with("finishOk", book.end.finish().is_ok())
        .with("enums", enums)
        .with("types", types)
        .with(
            "groups",
            GROUPS
                .iter()
                .map(|&(g, n)| J::from(vec![g, n]))
                .collect::<Vec<_>>(),
        )
        .with("kinds", kinds)
        .with("transitions", transitions)
        .with("ranks", ranks)
        .with("bells", bells)
        .with("scrolls", scrolls)
        .with("volumes", volumes)
        .with("chapters", chapters)
        .with("scenes", scenes)
        .with("events", events)
        .with("transfers", transfers)
        .with("threads", threads)
        .with("finish", finish)
        .with(
            "closing",
            CLOSING_OWNERS
                .iter()
                .map(|&(t, o)| J::from(vec![s(t), J::from(o)]))
                .collect::<Vec<_>>(),
        )
        .with("initial", initial)
        .with("end", mirror.snapshot())
        .with("rust", crate::source::data())
}

#[cfg(test)]
mod tests {
    use super::*;

    /// 从开卷重放到第 `upto` 条事件之前（不含）。
    fn mirror_before(flat: &[Flat], upto: usize) -> Mirror {
        let mut m = Mirror::default();
        for f in &flat[..upto.min(flat.len())] {
            m.act(f.event).expect("the book has already been verified");
        }
        m
    }

    #[test]
    fn mirror_tracks_disguise_casters_and_the_hoop() {
        let book = xiyouji::run().unwrap();
        let flat = flatten(&book);
        let at = flat
            .iter()
            .position(|f| matches!(f.event, Event::易容(..)))
            .unwrap();
        let mut m = mirror_before(&flat, at);
        let ops = m.act(flat[at].event).unwrap();
        assert_eq!(ops.len(), 1);
        assert_eq!(ops[0][0], J::from("faces"));
        assert_eq!(ops[0][3], J::from(vec![J::from("悟空"), J::from("悟空")]));
        let end = mirror_before(&flat, flat.len());
        assert!(end.hoop);
        assert!(end.checks().iter().all(|&ok| ok));
    }

    #[test]
    fn data_is_complete() {
        let book = xiyouji::run().unwrap();
        let text = data(&book).text();
        assert!(text.contains("\"finishOk\":true"));
        assert!(text.contains("山石作砚"));
    }
}
