//! 可重排的 EPUB 3。正文和附录都直接来自 Rust 行程，纸面式阅读无需执行脚本。
mod archive;

use super::{escape as esc, ink, numeral};
use crate::{Journey, Record, SceneRef};
use archive::Archive;
use std::fmt::Write as _;
use std::io::{self, Write};

const CONTAINER: &str = r#"<?xml version="1.0" encoding="UTF-8"?>
<container xmlns="urn:oasis:names:tc:opendocument:xmlns:container" version="1.0">
<rootfiles><rootfile full-path="Book/book.opf" media-type="application/oebps-package+xml"/></rootfiles>
</container>"#;

const START: &str = r#"<?xml version="1.0" encoding="UTF-8"?>
<html xmlns="http://www.w3.org/1999/xhtml" xmlns:epub="http://www.idpf.org/2007/ops" lang="zh-Hans" xml:lang="zh-Hans">
<head><link href="body.css" rel="stylesheet" type="text/css"/>"#;
const END: &str = "</body></html>";
const APPENDICES: [(&str, &str); 4] = [
    ("trials", "八十一难"),
    ("treasures", "宝物流转"),
    ("causes", "前因后果"),
    ("credits", "底本与许可"),
];

fn head(title: &str, class: &str) -> String {
    format!(
        r#"{START}<title>{}</title></head><body class="{class}">"#,
        esc(title)
    )
}

fn chapter(r: &Record) -> String {
    let c = r.chapter;
    let num = numeral(c.number);
    let mut s = head(&format!("第{num}回　{}", c.title), "chapter");
    write!(
        s,
        r#"<section epub:type="chapter"><header>
<p class="number">卷{}　·　第{num}回</p><h1>{}</h1><p>{}</p>
</header>"#,
        numeral(c.number.div_ceil(5)),
        esc(c.title),
        esc(c.couplet)
    )
    .unwrap();
    for (i, frame) in r.frames.iter().enumerate() {
        let k = i + 1;
        write!(
            s,
            r#"<section id="s{k}"><h2><span>{k:02}　</span>{}</h2>"#,
            esc(frame.scene.place)
        )
        .unwrap();
        for p in frame.scene.paragraphs {
            writeln!(s, "<p>{}</p>", esc(p)).unwrap();
        }
        s.push_str("</section>");
    }
    write!(s, "</section>{END}").unwrap();
    s
}

fn linked(s: &mut String, at: SceneRef, name: &str) {
    write!(
        s,
        r#"<a href="c{}.xhtml#s{}">{}　<small>第{}回 · {}</small></a>"#,
        at.chapter,
        at.scene,
        esc(name),
        at.chapter,
        esc(at.place)
    )
    .unwrap();
}

fn appendix(book: &Journey, id: &str, title: &str) -> String {
    let mut s = head(title, id);
    write!(s, r#"<section epub:type="appendix"><h1>{title}</h1>"#).unwrap();
    match id {
        "trials" => {
            for (n, name, chapter, scene, place) in book.trials() {
                s.push_str(r#"<div class="entry">"#);
                linked(
                    &mut s,
                    SceneRef {
                        chapter,
                        scene,
                        place,
                    },
                    &format!("第{}难　{name}", numeral(n)),
                );
                s.push_str("</div>");
            }
        }
        "treasures" => {
            for item in book.treasures() {
                write!(s, r#"<div class="entry"><h2>{item}</h2>"#).unwrap();
                for m in book.transfers(item) {
                    linked(
                        &mut s,
                        m.at,
                        &format!("{} → {}", m.from.unwrap_or("入册"), m.to.unwrap_or("脱落")),
                    );
                }
                s.push_str("</div>");
            }
        }
        "causes" => {
            for t in book.threads() {
                s.push_str(r#"<div class="entry">"#);
                linked(&mut s, t.start, t.name);
                if let Some((at, why)) = t.resolution {
                    linked(&mut s, at, &format!("→ {why}"));
                }
                s.push_str("</div>");
            }
        }
        "credits" => {
            s.push_str(r#"<p>依明代百回本《西游记》的回次重新讲述。第九回写江流僧身世。短题、白话正文和事件另写。回目和情节参考维基文库《西游记》及古登堡计划第 23962 号电子本。</p>
<p>本书由 Rust 重放百回后生成。附录中的每条记录都可以点回正文。</p>
<p><a href="https://github.com/books-into-code/xiyouji">books-into-code/xiyouji</a></p>"#);
            for p in include_str!("../../../LICENSE").trim().split("\n\n") {
                write!(s, r#"<p lang="en" xml:lang="en">{}</p>"#, esc(p)).unwrap();
            }
        }
        _ => unreachable!("fixed set of appendices"),
    }
    write!(s, "</section>{END}").unwrap();
    s
}

fn toc(book: &Journey) -> String {
    let mut s = head("目录", "contents");
    s.push_str(r#"<nav epub:type="toc" id="toc"><h1>目录</h1><ol>"#);
    for group in book.records.chunks(5) {
        write!(
            s,
            "<li><span>卷{}</span><ol>",
            numeral(group[0].chapter.number.div_ceil(5))
        )
        .unwrap();
        for r in group {
            let c = r.chapter;
            write!(
                s,
                r#"<li><a href="c{}.xhtml">第{}回　{}<small>{}</small></a></li>"#,
                c.number,
                numeral(c.number),
                esc(c.title),
                esc(c.couplet)
            )
            .unwrap();
        }
        s.push_str("</ol></li>");
    }
    s.push_str("<li><span>附录</span><ol>");
    for (id, name) in APPENDICES {
        write!(s, r#"<li><a href="{id}.xhtml">{name}</a></li>"#).unwrap();
    }
    write!(
        s,
        r#"</ol></li></ol></nav>
<nav epub:type="landmarks" hidden="hidden"><h2>导览</h2><ol>
<li><a epub:type="cover" href="cover.xhtml">封面</a></li>
<li><a epub:type="toc" href="toc.xhtml">目录</a></li>
<li><a epub:type="bodymatter" href="c1.xhtml">正文</a></li></ol></nav>{END}"#
    )
    .unwrap();
    s
}

fn package(book: &Journey) -> String {
    let mut s = format!(
        r#"<?xml version="1.0" encoding="UTF-8"?>
<package xmlns="http://www.idpf.org/2007/opf" version="3.0" unique-identifier="uid" xml:lang="zh-Hans">
<metadata xmlns:dc="http://purl.org/dc/elements/1.1/">
<dc:identifier id="uid">https://github.com/books-into-code/xiyouji/releases/tag/v{}</dc:identifier>
<dc:title>西游记 · Rust 百回重述</dc:title>
<dc:language>zh-Hans</dc:language>
<dc:creator>西游记 Rust 重述项目贡献者</dc:creator>
<dc:description>依明代百回本重述，附八十一难、宝物流转和前因后果索引。</dc:description>
<dc:rights>MIT License · Copyright (c) 2026 xiyouji contributors</dc:rights>
<meta property="dcterms:modified">2026-12-21T00:00:00Z</meta>
</metadata>
<manifest>
<item id="css" href="body.css" media-type="text/css"/>
<item id="ink" href="cover.svg" media-type="image/svg+xml" properties="cover-image"/>
<item id="cover" href="cover.xhtml" media-type="application/xhtml+xml"/>
<item id="toc" href="toc.xhtml" media-type="application/xhtml+xml" properties="nav"/>"#,
        env!("CARGO_PKG_VERSION")
    );
    let mut spine = String::from(r#"<spine><itemref idref="cover"/><itemref idref="toc"/>"#);
    for id in book
        .records
        .iter()
        .map(|r| format!("c{}", r.chapter.number))
        .chain(APPENDICES.iter().map(|(id, _)| id.to_string()))
    {
        writeln!(
            s,
            r#"<item id="{id}" href="{id}.xhtml" media-type="application/xhtml+xml"/>"#
        )
        .unwrap();
        writeln!(spine, r#"<itemref idref="{id}"/>"#).unwrap();
    }
    write!(s, "</manifest>{spine}</spine></package>").unwrap();
    s
}

/// 导出 EPUB 3。使用固定的版本时间戳，重复导出的内容相同。
pub fn write(out: &mut impl Write, book: &Journey) -> io::Result<()> {
    if book.records.is_empty() {
        return Err(io::Error::new(io::ErrorKind::InvalidInput, "无法导出空书"));
    }
    let mut zip = Archive::new(out);
    zip.add("mimetype", "application/epub+zip")?;
    zip.add("META-INF/container.xml", CONTAINER)?;
    zip.add("Book/book.opf", package(book))?;
    zip.add("Book/body.css", include_str!("body.css"))?;
    zip.add(
        "Book/cover.svg",
        include_str!("cover.svg").replace("{{LANDSCAPE}}", &ink::landscape()),
    )?;
    zip.add("Book/cover.xhtml",format!(r#"{}<section epub:type="cover"><img src="cover.svg" alt="西游记 · Rust 百回重述，二十卷一百回"/></section>{END}"#,head("封面","cover")))?;
    zip.add("Book/toc.xhtml", toc(book))?;
    for r in &book.records {
        zip.add(&format!("Book/c{}.xhtml", r.chapter.number), chapter(r))?;
    }
    for (id, name) in APPENDICES {
        zip.add(&format!("Book/{id}.xhtml"), appendix(book, id, name))?;
    }
    zip.finish()
}
