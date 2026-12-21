#[path = "../story/universe.rs"]
mod universe;
fn main() -> Result<(), String> {
    if std::env::args().nth(1).as_deref() == Some("data") {
        println!("{}", lantern::atlas());
    } else {
        println!("{}", lantern::replay(universe::EDITS)?);
    }
    Ok(())
}
