use xiyouji::{Art::七十二变, Event::*, Person::*, Status::*, Treasure::*, Verdict::*, run};

#[test]
fn skipping_the_exile_blocks_the_reunion_without_changing_the_book() {
    let book = run().unwrap();
    let trial = book.rehearse(27, 5, 3, None).unwrap();
    assert_eq!(trial.original, 转身(悟空, 同行, 离队));
    assert_eq!(trial.before, trial.after);
    assert_eq!(trial.after.status(悟空), 同行);
    assert!(trial.followed > 0);
    let Conflict(err) = trial.verdict else {
        panic!("missing conflict")
    };
    assert_eq!(err.chapter, 31);
    assert_eq!(err.code, "转身(悟空, 离队, 同行)");
    assert_eq!(book.after(27).unwrap().status(悟空), 离队);
    assert_eq!(
        book.rehearse(27, 5, 3, Some(trial.original))
            .unwrap()
            .verdict,
        Consistent
    );
    book.end.finish().unwrap();
}

#[test]
fn the_same_trial_can_fail_now_later_or_at_the_end() {
    let b = run().unwrap();
    let t = b.rehearse(79, 1, 1, Some(施展(唐僧, 七十二变))).unwrap();
    assert_eq!(t.before.appearance(唐僧), 悟空);
    assert_eq!(t.after, t.before);
    assert_eq!(t.verdict, Rejected("唐僧尚未学会七十二变".into()));
    let t = b
        .rehearse(16, 4, 2, Some(易手(锦襕袈裟, "金池长老", "悟空")))
        .unwrap();
    assert_eq!(t.before.owner(锦襕袈裟), Some("金池长老"));
    assert_eq!(t.after.owner(锦襕袈裟), Some("悟空"));
    assert!(matches!(t.verdict, Conflict(e) if e.chapter==17));
    let t = b.rehearse(15, 4, 2, None).unwrap();
    assert!(matches!(t.verdict,Conflict(e) if e.chapter==75));
    assert!(matches!(
        b.rehearse(61, 5, 1, None).unwrap().verdict,
        Unfinished(_)
    ));
    assert!(matches!(
        b.rehearse(100, 5, 1, None).unwrap().verdict,
        Unfinished(_)
    ));
}

#[test]
fn same_scene_predecessors_and_invalid_indices_are_handled() {
    let b = run().unwrap();
    let t = b.rehearse(70, 5, 2, None).unwrap();
    assert_eq!(t.before.owner(紫金铃), Some("金圣宫"));
    assert_eq!(t.followed, 0);
    assert!(matches!(t.verdict,Conflict(e) if e.chapter==70 && e.scene==5));
    for (n, k, i) in [
        (0, 1, 1),
        (101, 1, 1),
        (1, 0, 1),
        (1, 6, 1),
        (1, 1, 0),
        (1, 1, 2),
    ] {
        assert!(b.rehearse(n, k, i, None).is_none());
    }
}

#[test]
fn final_owners_matter_even_when_no_one_uses_the_item_again() {
    let book = run().unwrap();
    for (chapter, k, step, item) in [(61, 5, 3, 芭蕉扇), (71, 4, 2, 紫金铃)] {
        let trial = book.rehearse(chapter, k, step, None).unwrap();
        let Unfinished(why) = trial.verdict else {
            panic!("missing handover {item}")
        };
        assert!(why.contains(&item.to_string()));
        assert!(why.contains("悟空"));
    }
    let mut seen = std::collections::BTreeSet::new();
    for &(item, holder) in xiyouji::CLOSING_OWNERS {
        assert!(seen.insert(item));
        let mut state = book.end.clone();
        state.act(易手(item, holder, "六耳猕猴")).unwrap();
        assert!(state.finish().unwrap_err().contains(&item.to_string()));
    }
}
