use xiyouji::{Event::*, Mountain, Orchard, Person::*, State, Status::*, Treasure::*, run};
fn after(n: u8) -> State {
    run()
        .unwrap()
        .record(n)
        .unwrap()
        .frames
        .last()
        .unwrap()
        .state
        .clone()
}

#[test]
fn gifts_change_hands_exactly_once_at_a_time() {
    let mut s = after(16);
    assert_eq!(s.owner(锦襕袈裟), Some("黑熊精"));
    assert_eq!(s.owner(辟火罩), Some("广目天王"));
    let old = s.clone();
    assert!(s.act(易手(锦襕袈裟, "唐僧", "悟空")).is_err());
    assert!(s.act(得宝(锦襕袈裟, "悟空")).is_err());
    assert_eq!(s, old);
    assert_eq!(after(18).owner(锦襕袈裟), Some("唐僧"));
}

#[test]
fn one_fruit_remains_in_the_ground() {
    let j = run().unwrap();
    let s = &j.record(24).unwrap().frames.last().unwrap().state;
    assert_eq!(
        s.orchard(),
        Orchard {
            on_branch: 22,
            in_soil: 1,
            harvested: 7,
            standing: true
        }
    );
    let s = &j.record(25).unwrap().frames.last().unwrap().state;
    assert_eq!(s.orchard().in_soil, 23);
    let mut s = s.clone();
    assert!(s.act(打果("清风明月", 1)).is_err());
    s.act(甘泉活树).unwrap();
    assert_eq!(s.orchard().on_branch, 23);
    assert!(s.act(甘泉活树).is_err());
    assert_eq!(after(26).orchard().on_branch, 13);
    for f in j.records.iter().flat_map(|r| &r.frames) {
        let o = f.state.orchard();
        assert_eq!(o.on_branch + o.in_soil + o.harvested, 30);
    }
}

#[test]
fn a_single_traveller_can_still_seek_help() {
    let s = after(30);
    assert_eq!(s.status(唐僧), 虎身);
    assert_eq!(s.status(悟空), 离队);
    assert_eq!(s.status(八戒), 同行);
    assert_eq!(s.status(沙僧), 被擒);
    assert_eq!(s.status(白龙马), 受伤);
    assert_eq!(s.trials().len(), 23);
    assert_eq!(s.mountain(), Mountain::烈火(1));
    assert_eq!(s.owner(紧箍), Some("悟空"));
}

#[test]
fn no_skipping_a_trial_or_a_vow() {
    let mut s = State::default();
    assert!(s.act(历难(2, "出胎几杀")).is_err());
    assert!(s.act(了结("山下等一个揭帖的人", "得释")).is_err());
    assert!(s.act(念紧箍咒).is_err());
    assert!(s.act(转身(唐僧, 未现, 猴王)).is_err());
    assert!(s.act(转身(悟空, 猴王, 学道)).is_err());
    assert_eq!(s, State::default());
}

#[test]
fn reunion_needs_every_traveller() {
    let s = after(31);
    for p in xiyouji::PILGRIMS {
        assert_eq!(s.status(p), 同行);
    }
    assert!(!s.pending().contains("白虎岭师徒失和"));
}

#[test]
fn the_gourd_catches_whoever_answers_even_under_an_alias() {
    let mut s = after(33);
    s.act(呼名(紫金红葫芦, "悟空", "大王", None)).unwrap();
    assert_eq!(s.inside(紫金红葫芦), None);
    s.act(呼名(紫金红葫芦, "悟空", "大王", Some("银角")))
        .unwrap();
    assert_eq!(s.inside(紫金红葫芦), Some("银角"));
    assert!(s.act(出宝(紫金红葫芦, "悟空")).is_err());
    let j = run().unwrap();
    let f = &j.record(34).unwrap().frames;
    assert_eq!(f[3].state.inside(紫金红葫芦), Some("悟空"));
    assert_eq!(f[4].state.inside(紫金红葫芦), None);
    let end = after(35);
    for item in [紫金红葫芦, 羊脂玉净瓶, 老君扇, 七星剑, 幌金绳] {
        assert_eq!(end.owner(item), Some("太上老君"));
        assert_eq!(end.inside(item), None);
    }
}

#[test]
fn the_fan_must_be_real_borrowed_and_eventually_returned() {
    let mut s = after(59);
    assert_eq!(s.mountain(), Mountain::烈火(4));
    assert!(s.act(翻越火焰山).is_err());
    assert!(s.act(挥扇(芭蕉扇, 1)).is_err());
    let mut s = after(60);
    assert_eq!(s.owner(芭蕉扇), Some("悟空"));
    s.act(易手(芭蕉扇, "悟空", "牛魔王")).unwrap();
    assert!(s.act(挥扇(芭蕉扇, 1)).is_err());
    s.act(易手(芭蕉扇, "牛魔王", "悟空")).unwrap();
    s.act(挥扇(芭蕉扇, 3)).unwrap();
    assert!(s.mountain().can_cross());
    assert!(s.act(挥扇(芭蕉扇, 46)).is_err());
    s.act(挥扇(芭蕉扇, 49)).unwrap();
    assert_eq!(s.mountain(), Mountain::断根);
}

#[test]
fn a_second_capture_undoes_the_rescue_at_little_thunderclap() {
    let j = run().unwrap();
    let chapter = j.record(65).unwrap();
    assert_eq!(chapter.frames[1].state.status(悟空), 被擒);
    assert_eq!(chapter.frames[2].state.status(悟空), 同行);
    assert_eq!(chapter.frames[3].state.status(悟空), 被擒);
    let s = j.after(65).unwrap();
    assert_eq!(s.status(悟空), 同行);
    for p in [唐僧, 八戒, 沙僧, 白龙马] {
        assert_eq!(s.status(p), 被擒);
    }
    assert_eq!(s.owner(行李), Some("黄眉"));
    for item in [通关文牒, 锦襕袈裟, 紫金钵盂] {
        let chain = j
            .transfers(item)
            .filter(|m| (65..=66).contains(&m.at.chapter))
            .map(|m| m.to.unwrap())
            .collect::<Vec<_>>();
        assert_eq!(chain, ["黄眉", "悟空", "黄眉", "唐僧"]);
        assert_eq!(s.owner(item), Some("黄眉"));
        assert_eq!(j.after(66).unwrap().owner(item), Some("唐僧"));
    }
    let s = j.after(66).unwrap();
    assert_eq!(s.owner(人种袋), Some("弥勒"));
    assert_eq!(s.owner(金铙), Some("弥勒"));
    assert_eq!(s.owner(行李), Some("八戒"));
    assert!(xiyouji::PILGRIMS.iter().all(|&p| s.status(p) == 同行));
}

#[test]
fn owning_a_counterfeit_does_not_grant_the_real_power() {
    use xiyouji::BellEffect::*;
    let mut s = after(70);
    assert_eq!(s.owner(紫金铃), Some("赛太岁"));
    assert_eq!(s.owner(假铃), None);
    s.act(易手(紫金铃, "赛太岁", "悟空")).unwrap();
    s.act(得宝(假铃, "赛太岁")).unwrap();
    let before = s.clone();
    assert!(s.act(摇铃(紫金铃, "赛太岁", 烟火飞沙)).is_err());
    assert!(s.act(摇铃(假铃, "赛太岁", 烟火飞沙)).is_err());
    assert!(s.act(摇铃(金箍棒, "悟空", 烟火飞沙)).is_err());
    assert_eq!(before, s);
    s.act(摇铃(假铃, "赛太岁", 空响)).unwrap();
    s.act(摇铃(紫金铃, "悟空", 烟火飞沙)).unwrap();
}

#[test]
fn a_scenes_last_owner_cannot_tell_the_whole_story() {
    let j = run().unwrap();
    let moves = j
        .transfers(紫金铃)
        .map(|m| (m.at.chapter, m.at.scene, m.to))
        .collect::<Vec<_>>();
    assert_eq!(
        moves,
        [
            (70, 2, Some("赛太岁")),
            (70, 5, Some("金圣宫")),
            (70, 5, Some("悟空")),
            (70, 5, Some("赛太岁")),
            (71, 2, Some("悟空")),
            (71, 4, Some("观音")),
        ]
    );
    assert_eq!(j.after(71).unwrap().owner(假铃), Some("赛太岁"));
    assert_eq!(j.after(71).unwrap().owner(紫金铃), Some("观音"));
    assert_eq!(
        j.transfers(金箍棒)
            .filter(|e| e.to == Some("独角兕"))
            .count(),
        2
    );
}

#[test]
fn three_willow_leaves_wait_sixty_chapters() {
    let j = run().unwrap();
    let t = j
        .threads()
        .iter()
        .find(|t| t.name.contains("三根柳叶"))
        .unwrap();
    assert_eq!(t.start.chapter, 15);
    assert_eq!(t.resolution.unwrap().0.chapter, 75);
    assert!(!j.after(14).unwrap().pending().contains(t.name));
    for n in 15..75 {
        let s = j.after(n).unwrap();
        assert_eq!(s.owner(救命毫毛), Some("悟空"));
        assert!(s.pending().contains(t.name));
    }
    assert!(!j.after(75).unwrap().pending().contains(t.name));
}

#[test]
fn borrowed_faces_leave_powers_and_possessions_alone() {
    use xiyouji::Art::七十二变;
    let j = run().unwrap();
    let mut s = j.after(78).unwrap().clone();
    assert_eq!(s.appearance(唐僧), 悟空);
    assert_eq!(s.appearance(悟空), 唐僧);
    assert!(!s.knows(唐僧, 七十二变));
    assert_eq!(s.owner(金箍棒), Some("悟空"));
    assert_eq!(s.owner(九环锡杖), Some("唐僧"));
    assert!(s.act(施展(唐僧, 七十二变)).is_err());
    assert!(s.act(复貌(八戒, 唐僧)).is_err());
    assert!(s.act(易容(悟空, 悟空, 唐僧)).is_err());
    assert_eq!(&s, j.after(78).unwrap());
    for p in [悟空, 唐僧] {
        assert_eq!(j.after(79).unwrap().appearance(p), p);
    }
}

#[test]
fn weapons_used_as_models_are_recovered_by_their_owners() {
    let j = run().unwrap();
    for (weapon, teacher, prince) in [
        (金箍棒, "悟空", "大王子"),
        (九齿钉耙, "八戒", "二王子"),
        (降妖宝杖, "沙僧", "三王子"),
    ] {
        let owners = j
            .transfers(weapon)
            .filter(|t| (88..=90).contains(&t.at.chapter))
            .map(|t| t.to.unwrap())
            .collect::<Vec<_>>();
        assert_eq!(owners, [prince, "玉华王府铁厂", "黄狮精", teacher]);
        let mut s = j.after(88).unwrap().clone();
        assert!(s.act(动用(weapon, teacher)).is_err());
        assert_eq!(j.after(90).unwrap().owner(weapon), Some(teacher));
    }
}

#[test]
fn all_hundred_chapters_reach_their_ending() {
    use xiyouji::{BOOK, PILGRIMS, Sutras::*};
    let j = run().unwrap();
    assert_eq!(BOOK.len(), 20);
    assert!(BOOK.iter().all(|v| v.len() == 5));
    assert_eq!(j.records.len(), 100);
    assert_eq!(j.trials().count(), 81);
    assert_eq!(j.after(98).unwrap().trials().len(), 80);
    assert_eq!(j.after(98).unwrap().sutras(), 有字经);
    assert_eq!(j.after(99).unwrap().sutras(), 晒经留痕);
    assert_eq!(j.after(99).unwrap().trials().len(), 81);
    assert_eq!(j.after(99).unwrap().owner(紧箍), Some("悟空"));
    assert_eq!(j.end.sutras(), 传入东土);
    assert_eq!(j.end.sutras().scrolls(), 5048);
    assert_eq!(j.end.owner(紧箍), None);
    assert_eq!(j.end.owner(通关文牒), Some("唐太宗"));
    assert!(j.threads().iter().all(|t| t.resolution.is_some()));
    assert!(j.end.pending().is_empty());
    for p in PILGRIMS {
        assert_eq!(j.end.status(p), 正果);
        assert_eq!(j.end.ranks()[&p], p.rank());
        assert_eq!(j.end.appearance(p), p);
    }
    j.end.finish().unwrap();
}

#[test]
fn the_stolen_baggage_does_not_contain_the_bowl_sent_for_water() {
    let j = run().unwrap();
    let s = j.after(57).unwrap();
    assert_eq!(s.owner(紫金钵盂), Some("唐僧"));
    for item in [锦襕袈裟, 通关文牒] {
        assert_eq!(s.owner(item), Some("六耳猕猴"));
        assert_eq!(j.after(58).unwrap().owner(item), Some("唐僧"));
    }
}

#[test]
fn transfer_log_reconstructs_every_inventory() {
    use std::collections::BTreeMap;
    let j = run().unwrap();
    let mut owners = BTreeMap::new();
    let mut changes = BTreeMap::new();
    for item in j.treasures() {
        assert!(changes.insert(item, j.transfers(item).peekable()).is_none());
    }
    for r in &j.records {
        for (k, frame) in r.frames.iter().enumerate() {
            for (&item, log) in &mut changes {
                while let Some(m) =
                    log.next_if(|m| m.at.chapter == r.chapter.number && m.at.scene == k + 1)
                {
                    assert_eq!(m.at.place, frame.scene.place);
                    assert_eq!(m.from, owners.remove(&item));
                    if let Some(person) = m.to {
                        owners.insert(item, person);
                    }
                }
            }
            assert_eq!(frame.state.owners(), &owners);
        }
    }
    assert!(changes.values_mut().all(|log| log.next().is_none()));
}

#[test]
fn the_last_trial_and_the_empty_bowl_cannot_be_skipped() {
    use xiyouji::{Rank::*, Sutras::*};
    let j = run().unwrap();
    let mut s = j.record(98).unwrap().frames[2].state.clone();
    assert_eq!(s.sutras(), 无字经);
    assert!(s.act(取经(有字经)).is_err());
    assert!(s.act(取经(传入东土)).is_err());
    assert!(s.act(授职(悟空, 斗战胜佛)).is_err());
    s.act(易手(紫金钵盂, "唐僧", "阿傩、伽叶")).unwrap();
    s.act(取经(有字经)).unwrap();
    assert!(s.act(历难(81, "通天河落水")).is_err());
    s.act(取经(经卷落水)).unwrap();
    assert!(s.act(取经(晒经留痕)).is_err());
    s.act(历难(81, "通天河落水")).unwrap();
    assert!(s.act(历难(82, "再来一难")).is_err());
    s.act(取经(晒经留痕)).unwrap();
    assert!(s.act(取经(传入东土)).is_err());
    s.act(易手(通关文牒, "唐僧", "唐太宗")).unwrap();
    s.act(取经(传入东土)).unwrap();
    assert!(s.act(授职(八戒, 斗战胜佛)).is_err());
    assert!(s.act(箍落).is_err());
    let mut s = j.end;
    assert!(s.act(箍落).is_err());
    assert!(s.act(得宝(紧箍, "观音")).is_err());
    s.finish().unwrap();
}

#[test]
fn the_spell_belongs_to_the_caster_even_when_the_target_borrows_a_face() {
    use xiyouji::Art::{七十二变, 紧箍咒};
    let book = run().unwrap();
    let spells = book
        .art_history(七十二变)
        .filter(|&(at, _, _, _)| at.chapter == 78)
        .map(|(_, p, e, _)| (p, e))
        .collect::<Vec<_>>();
    assert!(spells.contains(&(悟空, 易容(悟空, 唐僧, 悟空))));
    assert!(spells.iter().all(|&(p, _)| p == 悟空));
    let chants = book
        .art_history(紧箍咒)
        .filter(|&(_, p, e, _)| p == 唐僧 && e == 念紧箍咒)
        .count();
    assert_eq!(chants, book.end.chants() as usize);
    let changed = book
        .identities(唐僧)
        .filter(|&(at, _, _)| at.chapter == 78)
        .map(|(_, e, _)| e)
        .collect::<Vec<_>>();
    assert_eq!(changed, [易容(悟空, 唐僧, 悟空)]);
}
