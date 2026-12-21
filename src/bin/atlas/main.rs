//! 西游演算：把整部章回 DSL 画成一组能对照原文读的页面——人物、法宝、八十一难、
//! 因果、总谱，以及把底层 Rust 源码逐段摊开的「天书」。
//!
//!   cargo run --bin atlas                 启动本地服务并打印地址
//!   cargo run --bin atlas -- --open       启动后用系统浏览器打开
//!   cargo run --bin atlas -- export a.html 输出单文件静态页，断网也能打开
//!   cargo run --bin atlas -- data         输出页面使用的 JSON
mod export;
mod json;
mod mirror;
mod page;
mod serve;
mod source;
mod spec;

use std::io::{self, Write};

const HELP: &str = "西游演算

  atlas                    启动本地服务（127.0.0.1:7878 起，占用时顺延）
  atlas --port 8080        指定起始端口
  atlas --open             启动后用系统浏览器打开
  atlas export [文件]      输出单文件静态页，默认 xiyouji-atlas.html
  atlas data               输出页面数据（JSON）";

fn main() -> std::process::ExitCode {
    match cli(std::env::args().skip(1).collect()) {
        Ok(()) => std::process::ExitCode::SUCCESS,
        Err(e) => {
            eprintln!("{e}");
            std::process::ExitCode::FAILURE
        }
    }
}

fn cli(args: Vec<String>) -> io::Result<()> {
    let book = xiyouji::run().map_err(io::Error::other)?;
    match args.first().map(String::as_str) {
        Some("help" | "-h" | "--help") => {
            println!("{HELP}");
            Ok(())
        }
        Some("data") => {
            let mut out = io::stdout().lock();
            out.write_all(export::data(&book).text().as_bytes())?;
            out.flush()
        }
        Some("export") => {
            let path = args.get(1).map_or("xiyouji-atlas.html", String::as_str);
            let html = page::render(&export::data(&book));
            std::fs::write(path, html)?;
            eprintln!("已写出 {path}");
            Ok(())
        }
        _ => {
            let mut port = 7878;
            let mut open = false;
            let mut it = args.iter();
            while let Some(a) = it.next() {
                match a.as_str() {
                    "--open" => open = true,
                    "--port" => {
                        port = it
                            .next()
                            .and_then(|p| p.parse().ok())
                            .ok_or_else(|| io::Error::other("--port 后应写端口号"))?;
                    }
                    _ => return Err(io::Error::other(HELP)),
                }
            }
            let listener = serve::bind(port)?;
            let addr = listener.local_addr()?;
            let page = page::render(&export::data(&book));
            let app: &'static serve::App = Box::leak(Box::new(serve::App { page }));
            let url = format!("http://{addr}/");
            eprintln!("西游演算　{url}　（Ctrl+C 结束）");
            if open {
                let opener = if cfg!(target_os = "macos") {
                    "open"
                } else if cfg!(windows) {
                    "explorer"
                } else {
                    "xdg-open"
                };
                let _ = std::process::Command::new(opener).arg(&url).spawn();
            }
            serve::run(app, listener)
        }
    }
}
