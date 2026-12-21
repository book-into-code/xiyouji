use std::collections::BTreeMap;
use xiyouji::{render::epub, run};

// 此项目只用未压缩的 ASCII 名称条目。独立读取文件头，检查顺序、目录与实际内容。
fn entries(bytes: &[u8]) -> BTreeMap<&str, &str> {
    let mut at = 0;
    let mut files = BTreeMap::new();
    let u16at = |i| u16::from_le_bytes(bytes[i..i + 2].try_into().unwrap()) as usize;
    let u32at = |i| u32::from_le_bytes(bytes[i..i + 4].try_into().unwrap()) as usize;
    while bytes[at..].starts_with(b"PK\x03\x04") {
        assert_eq!(u16at(at + 8), 0);
        assert_eq!(u16at(at + 28), 0);
        let start = at + 30 + u16at(at + 26);
        let end = start + u32at(at + 18);
        let name = std::str::from_utf8(&bytes[at + 30..start]).unwrap();
        let data = std::str::from_utf8(&bytes[start..end]).unwrap();
        if at == 0 {
            assert_eq!(name, "mimetype");
            assert_eq!(data, "application/epub+zip");
        }
        assert!(files.insert(name, data).is_none());
        at = end;
    }
    let eocd = bytes.len() - 22;
    assert_eq!(&bytes[eocd..eocd + 4], b"PK\x05\x06");
    assert_eq!(u16at(eocd + 10), files.len());
    assert_eq!(u32at(eocd + 16), at);
    assert_eq!(u32at(eocd + 12), eocd - at);
    files
}

#[test]
fn the_portable_book_contains_the_same_story_and_links() {
    let book = run().unwrap();
    let mut first = Vec::new();
    epub::write(&mut first, &book).unwrap();
    let mut second = Vec::new();
    epub::write(&mut second, &book).unwrap();
    assert_eq!(first, second);
    let files = entries(&first);
    let manifest = files["Book/book.opf"];
    let toc = files["Book/toc.xhtml"];
    for r in &book.records {
        let name = format!("c{}.xhtml", r.chapter.number);
        let html = files[format!("Book/{name}").as_str()];
        assert!(manifest.contains(&name) && toc.contains(&name));
        assert!(html.contains(r.chapter.title));
        for (i, f) in r.frames.iter().enumerate() {
            assert!(html.contains(&format!(r#"id="s{}""#, i + 1)));
            for paragraph in f.scene.paragraphs {
                assert!(html.contains(paragraph));
            }
        }
    }
    for index in ["trials", "treasures", "causes"] {
        let page = files[format!("Book/{index}.xhtml").as_str()];
        for link in page.split("href=\"c").skip(1) {
            let (number, mark) = link.split_once(".xhtml#").unwrap();
            let target = files[format!("Book/c{number}.xhtml").as_str()];
            let id = mark.split('"').next().unwrap();
            assert!(target.contains(&format!(r#"id="{id}""#)));
        }
    }
    assert_eq!(files["Book/trials.xhtml"].matches("<a ").count(), 81);
    assert_eq!(
        files["Book/causes.xhtml"].matches("<a ").count(),
        book.threads().len() * 2
    );
}
