//! 从真实 Git 分支编译改写，与网页里运行的 WebAssembly 共用判定逻辑。
#[path = "../../story/universe.rs"]
mod universe;

fn main() -> std::process::ExitCode {
    match xiyouji_world::replay(universe::EDITS) {
        Ok(output) => {
            println!("{output}");
            std::process::ExitCode::SUCCESS
        }
        Err(message) => {
            eprintln!("{message}");
            std::process::ExitCode::FAILURE
        }
    }
}
