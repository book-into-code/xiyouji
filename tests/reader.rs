use std::collections::HashSet;
use xiyouji::{Chapter, Event, Journey, Scene, render::reader, run};

fn render(book: &Journey) -> String {
    let mut bytes = Vec::new();
    reader::write(&mut bytes, book).unwrap();
    String::from_utf8(bytes).unwrap()
}

#[test]
fn every_scene_and_event_reaches_the_offline_edition() {
    let book = run().unwrap();
    let html = render(&book);
    let (scenes, events, _) = book.counts();
    assert_eq!(html.matches("<article ").count(), book.records.len());
    assert_eq!(html.matches(r#"class="scene""#).count(), scenes);
    for scene in html.split(r#"class="scene""#).skip(1) {
        let (before_text, _) = scene.split_once("<p>").unwrap();
        assert!(before_text.contains(r#"class="trace""#));
    }
    assert_eq!(html.matches("<code>").count(), events);
    assert_eq!(html.matches(r#"class="try""#).count(), events);
    assert_eq!(html.matches(r#"data-caption="删去这步""#).count(), events);
    for prefix in [r#"data-step=""#, r#"data-where=""#] {
        for tail in html.split(prefix).skip(1) {
            let target = tail.split('"').next().unwrap();
            assert!(html.contains(&format!(r#" id="{target}""#)));
        }
    }
    assert_eq!(html.matches("后果 · 第").count(), book.threads().len());
    assert_eq!(html.matches("前因 · 第").count(), book.threads().len());
    assert!(html.contains("第100回 · 第5幕"));
    assert!(html.contains("唐僧相"));
    assert!(!html.contains("<script src="));
    assert!(!html.contains("<link rel="));
    let mut ids = HashSet::new();
    for tail in html.split(" id=\"").skip(1) {
        let id = tail.split('"').next().unwrap();
        assert!(ids.insert(id), "duplicate identifier {id}");
    }
    for tail in html.split("href=\"#").skip(1) {
        let id = tail.split('"').next().unwrap();
        assert!(ids.contains(id), "unknown target {id}");
    }
    for (place, _, _) in book.events() {
        let id = format!("c{}-s{}", place.chapter, place.scene);
        assert!(ids.contains(id.as_str()));
    }
}

#[test]
fn chapter_data_cannot_introduce_markup() {
    const STORY: &[&[Chapter]] = &[&[Chapter {
        number: 1,
        title: "<例子>",
        couplet: "A & B",
        scenes: &[Scene {
            place: "<场景>",
            paragraphs: &["</p><script>错误</script>"],
            events: &[(Event::起因("文 & 字"), "起因(\"文 & 字\")")],
        }],
    }]];
    let html = render(&Journey::replay(STORY).unwrap());
    assert!(html.contains("&lt;例子&gt;"));
    assert!(html.contains("A &amp; B"));
    assert!(html.contains("&lt;场景&gt;"));
    assert!(html.contains("&lt;/p&gt;&lt;script&gt;错误&lt;/script&gt;"));
    assert!(!html.contains("文 & 字"));
    assert_eq!(html.matches("<script>").count(), 1);
}
