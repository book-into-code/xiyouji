//! 把样式、脚本和数据装进一个 HTML 文件。没有外部请求，断网也能打开。
use crate::json::J;

const SHELL: &str = include_str!("page/shell.html");
const STYLE: &str = include_str!("page/style.css");
const SCRIPTS: &[&str] = &[
    include_str!("page/core.js"),
    include_str!("page/words.js"),
    include_str!("page/peek.js"),
    include_str!("page/people.js"),
    include_str!("page/treasures.js"),
    include_str!("page/trials.js"),
    include_str!("page/threads.js"),
    include_str!("page/score.js"),
    include_str!("page/rust.js"),
    include_str!("page/boot.js"),
];

pub fn render(data: &J) -> String {
    let script = SCRIPTS.join("\n;\n");
    SHELL
        .replacen("/*STYLE*/", STYLE, 1)
        .replacen("/*DATA*/", &data.text(), 1)
        .replacen("/*SCRIPT*/", &script.replace("</script", "<\\/script"), 1)
}
