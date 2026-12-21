use std::io::{self, IsTerminal, Write};
use xiyouji::{Journey, Record, render::text};

const HELP: &str = "西游记　·　Rust 百回重述

  xiyouji                     读第一回
  xiyouji 27                  跳到第二十七回
  xiyouji read 59..61         连读数回，包含首尾
  xiyouji read all            输出全书正文
  xiyouji trace 49            逐幕对照 Rust 事件与人物状态
  xiyouji state 27            查阅某回结束时的行程
  xiyouji toc                 列出目录
  xiyouji find 芭蕉扇         检索回目、地点、正文与事件
  xiyouji person 悟空         追查身份、易容与果位
  xiyouji art 七十二变        查看谁学过、谁在何处用过
  xiyouji omit 27.5.3         试删第 27 回第 5 幕第 3 条并重放后文
  xiyouji treasure 紫金铃     按事件顺序查看宝物流转
  xiyouji threads [关键词]     追溯因缘的起点和结局
  xiyouji trials              逐项查阅八十一难
  xiyouji html                输出单文件离线阅读器，可重定向到 book.html
  xiyouji epub                输出电子书，请重定向到 book.epub
  xiyouji verify              演算全书并核对结局";

fn input(msg: &str) -> io::Error {
    io::Error::new(io::ErrorKind::InvalidInput, msg)
}
fn selection<'a>(book: &'a Journey, spec: &str) -> io::Result<&'a [Record]> {
    if spec == "all" {
        return Ok(&book.records);
    }
    let (a, b) = spec.split_once("..").unwrap_or((spec, spec));
    let num = |s: &str| {
        s.parse::<usize>()
            .ok()
            .filter(|&n| (1..=book.records.len()).contains(&n))
            .ok_or_else(|| input("请输入有效的回次（1 到 100）"))
    };
    let (lo, hi) = (num(a)?, num(b)?);
    if lo > hi {
        return Err(input("起始回次应在结束回次之前"));
    }
    Ok(&book.records[lo - 1..hi])
}

fn cli(args: &[String], out: &mut impl Write) -> io::Result<()> {
    let book = xiyouji::run().map_err(io::Error::other)?;
    let (cmd, arg) = match args {
        [] => ("read", "1"),
        [n] if n.bytes().all(|b| b.is_ascii_digit()) => ("read", n.as_str()),
        [cmd] => (cmd.as_str(), ""),
        [cmd, arg] => (cmd.as_str(), arg.as_str()),
        _ => return Err(input(HELP)),
    };
    match cmd {
        "help" | "--help" | "-h" => writeln!(out, "{HELP}"),
        "toc" if arg.is_empty() => text::toc(out, &book),
        "trials" if arg.is_empty() => text::trials(out, &book),
        "person" => {
            let p = arg
                .trim()
                .parse()
                .map_err(|_| input("请指定取经人，例如「悟空」"))?;
            text::person(out, &book, p)
        }
        "art" => {
            let a = arg
                .trim()
                .parse()
                .map_err(|_| input("请指定法术，例如「七十二变」"))?;
            text::art(out, &book, a)
        }
        "omit" => {
            let error = || input("请指定有效的回.幕.指令序号，例如 27.5.3");
            let mut parts = arg.split('.');
            let n = parts
                .next()
                .and_then(|s| s.parse().ok())
                .ok_or_else(error)?;
            let k = parts
                .next()
                .and_then(|s| s.parse().ok())
                .ok_or_else(error)?;
            let i = parts
                .next()
                .and_then(|s| s.parse().ok())
                .ok_or_else(error)?;
            if parts.next().is_some() {
                return Err(error());
            }
            let trial = book.rehearse(n, k, i, None).ok_or_else(error)?;
            text::rehearsal(out, &trial)
        }
        "treasure" => {
            let item = arg
                .trim()
                .parse()
                .map_err(|_| input("请指定书中的宝物，例如「紫金铃」"))?;
            text::treasure(out, &book, item)
        }
        "threads" => text::threads(out, &book, arg.trim()),
        "read" | "trace" => {
            for record in selection(&book, if arg.is_empty() { "1" } else { arg })? {
                text::show(out, record, cmd == "trace")?;
            }
            Ok(())
        }
        "state" => {
            let [r] = selection(&book, arg)? else {
                return Err(input("请指定单独一回"));
            };
            text::state(out, &r.frames.last().expect("validated chapter").state)
        }
        "find" if !arg.trim().is_empty() => text::find(out, &book, arg.trim()),
        "html" if arg.is_empty() => xiyouji::render::reader::write(out, &book),
        "epub" if arg.is_empty() => {
            if io::stdout().is_terminal() {
                return Err(input(
                    "请把二进制电子书写到文件，例如 xiyouji epub > book.epub",
                ));
            }
            xiyouji::render::epub::write(out, &book)
        }
        "verify" if arg.is_empty() => {
            let (s, e, c) = book.counts();
            writeln!(
                out,
                "{} 回 · {s} 幕 · {e} 个事件 · 正文 {c} 字符（含标点）",
                book.records.len()
            )?;
            writeln!(
                out,
                "{} 件宝物 · {} 条因缘 · {} 条未了",
                book.treasures().count(),
                book.threads().len(),
                book.end.pending().len()
            )?;
            text::state(out, &book.end)?;
            if book.records.len() != 100 {
                return Err(input("尚未满百回"));
            }
            book.end.finish().map_err(io::Error::other)
        }
        _ => Err(input(HELP)),
    }
}

fn main() -> std::process::ExitCode {
    let mut out = io::BufWriter::new(io::stdout().lock());
    let result =
        cli(&std::env::args().skip(1).collect::<Vec<_>>(), &mut out).and_then(|()| out.flush());
    match result {
        Ok(()) => std::process::ExitCode::SUCCESS,
        Err(err) if err.kind() == io::ErrorKind::BrokenPipe => std::process::ExitCode::SUCCESS,
        Err(err) => {
            eprintln!("{err}");
            std::process::ExitCode::FAILURE
        }
    }
}
