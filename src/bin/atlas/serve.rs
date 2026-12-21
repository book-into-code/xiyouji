//! 只用标准库的本地 HTTP 服务。整页连同数据一次生成，之后每个请求都原样送出。
use std::io::{self, BufRead, BufReader, Write};
use std::net::{TcpListener, TcpStream};

pub struct App {
    pub page: String,
}

fn route(app: &App, target: &str) -> (u16, &'static str, String) {
    let path = target.split_once('?').map_or(target, |(p, _)| p);
    match path {
        "/" | "/index.html" => (200, "text/html; charset=utf-8", app.page.clone()),
        "/favicon.ico" => (204, "text/plain", String::new()),
        _ => (404, "text/plain; charset=utf-8", "没有这一页".into()),
    }
}

fn handle(app: &App, stream: TcpStream) -> io::Result<()> {
    let mut reader = BufReader::new(stream.try_clone()?);
    let mut first = String::new();
    reader.read_line(&mut first)?;
    loop {
        let mut line = String::new();
        if reader.read_line(&mut line)? == 0 || line == "\r\n" || line == "\n" {
            break;
        }
    }
    let mut parts = first.split_whitespace();
    let method = parts.next().unwrap_or("");
    let target = parts.next().unwrap_or("/");
    let (code, kind, body) = if method == "GET" || method == "HEAD" {
        route(app, target)
    } else {
        (405, "text/plain; charset=utf-8", "只接受 GET".into())
    };
    let reason = match code {
        200 => "OK",
        204 => "No Content",
        404 => "Not Found",
        _ => "Method Not Allowed",
    };
    let mut out = stream;
    write!(
        out,
        "HTTP/1.1 {code} {reason}\r\nContent-Type: {kind}\r\nContent-Length: {}\r\nCache-Control: no-store\r\nConnection: close\r\n\r\n",
        body.len()
    )?;
    if method != "HEAD" {
        out.write_all(body.as_bytes())?;
    }
    out.flush()
}

/// 绑定本机端口，被占用时依次往后试。返回实际地址。
pub fn bind(port: u16) -> io::Result<TcpListener> {
    let mut last = None;
    for p in port..port.saturating_add(20) {
        match TcpListener::bind(("127.0.0.1", p)) {
            Ok(l) => return Ok(l),
            Err(e) => last = Some(e),
        }
    }
    Err(last.unwrap_or_else(|| io::Error::other("没有可用端口")))
}

pub fn run(app: &'static App, listener: TcpListener) -> io::Result<()> {
    for stream in listener.incoming() {
        let Ok(stream) = stream else { continue };
        std::thread::spawn(move || {
            let _ = handle(app, stream);
        });
    }
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn serves_the_page_and_nothing_else() {
        let app = App { page: "<!doctype html>".into() };
        assert_eq!(route(&app, "/?x=1").0, 200);
        assert_eq!(route(&app, "/index.html").2, "<!doctype html>");
        assert_eq!(route(&app, "/api/check").0, 404);
    }
}
