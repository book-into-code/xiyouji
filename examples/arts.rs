//! 从同一份 Rust 事件生成一个可交给 tsc 的对照实验。参见 examples/typescript。
use std::io::{self, Write};
use xiyouji::Event;

fn main() -> io::Result<()> {
    let flat = match std::env::args().nth(1).as_deref() {
        Some("--flat") => true,
        None => false,
        _ => {
            return Err(io::Error::other(
                "用法：cargo run --example arts [-- --flat]",
            ));
        }
    };
    let book = xiyouji::run().map_err(io::Error::other)?;
    let mut out = io::BufWriter::new(io::stdout().lock());
    writeln!(out, "{}", include_str!("typescript/arts.ts"))?;
    let mut prev = 0;
    for (at, event, source) in book.events() {
        let n = if flat { 1 } else { at.chapter };
        if n != prev {
            if prev == 0 {
                writeln!(out, "type 回0 = never")?;
            } else {
                writeln!(out, "], 回{}>>", prev - 1)?;
            }
            writeln!(out, "type 回{n} = 验证<演算<[")?;
            prev = n;
        }
        // 这两种操作按枚举值输出，避免依赖 stringify! 中逗号后的空格。
        match event {
            Event::习得(p, a) => writeln!(out, "  \"习得({p}, {a})\",")?,
            Event::施展(p, a) => writeln!(out, "  \"施展({p}, {a})\",")?,
            _ => writeln!(out, "  {source:?},")?,
        }
    }
    writeln!(out, "], 回{}>>", prev - 1)?;
    if !flat {
        writeln!(out, "{}", include_str!("typescript/probe.ts"))?;
    }
    out.flush()
}
