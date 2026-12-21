use std::process::{Command, Output};

fn cli(args: &[&str]) -> Output {
    Command::new(env!("CARGO_BIN_EXE_xiyouji"))
        .args(args)
        .output()
        .unwrap()
}

fn read(args: &[&str]) -> String {
    let out = cli(args);
    assert!(
        out.status.success(),
        "{args:?} {}",
        String::from_utf8_lossy(&out.stderr)
    );
    assert_eq!(out.stderr, b"");
    String::from_utf8(out.stdout).unwrap()
}

#[test]
fn inclusive_ranges_and_trace_have_distinct_outputs() {
    assert_eq!(read(&[]), read(&["1"]));
    let text = read(&["read", "27..31"]);
    assert!(text.starts_with("\n第二十七回"));
    assert!(text.contains("第三十一回"));
    assert!(!text.contains("第三十二回"));
    assert!(!text.contains("转身("));
    let trace = read(&["trace", "27"]);
    assert!(trace.contains("转身(悟空, 同行, 离队)"));
    assert!(trace.contains("悟空〔离队〕"));
    assert!(read(&["state", "78"]).contains("唐僧〔同行·悟空相〕"));
    assert!(read(&["threads", "柳叶"]).contains("第75回"));
    let glimpse = read(&["person", "唐僧"]);
    assert!(glimpse.contains("易容(悟空, 唐僧, 悟空)"));
    assert!(glimpse.contains("复貌(悟空, 唐僧)"));
    assert!(glimpse.contains("修习　紧箍咒、心经"));
    let spells = read(&["art", "七十二变"]);
    assert!(spells.contains("习得(悟空, 七十二变)"));
    assert!(spells.contains("易容(悟空, 唐僧, 悟空)"));
    let test = read(&["omit", "15.4.2"]);
    assert!(test.contains("又执行 808 条指令"));
    assert!(test.contains("第75回第3幕"));
    assert_eq!(read(&["trials"]).lines().count(), 81);
    assert!(read(&["treasure", "紧箍"]).contains("悟空 → 脱落"));
    assert!(read(&["find", "芭蕉扇"]).contains("芭蕉扇"));
    assert!(read(&["verify"]).contains("已历 81 难"));
}

#[test]
fn invalid_queries_fail_before_producing_any_output() {
    for args in [
        &["0"][..],
        &["101"],
        &["999999999999999999999999999999"],
        &["state", "all"],
        &["read", "100..1"],
        &["read", "..3"],
        &["trace", "87..101"],
        &["find", "  "],
        &["person", "观音"],
        &["art", "金箍棒"],
        &["omit", "27.5.3."],
        &["omit", "27.5.0"],
        &["omit", "9999.1.1"],
        &["treasure", "孙悟空"],
        &["verify", "anything"],
        &["toc", "1", "2"],
    ] {
        let out = cli(args);
        assert!(!out.status.success(), "{args:?}");
        assert_eq!(out.stdout, b"");
        assert!(!out.stderr.is_empty());
    }
}
