//! 终端、离线书页与电子书都使用同一份回放记录。
pub mod epub;
pub mod text;

pub fn numeral(n: u8) -> String {
    const DIGIT: [&str; 10] = ["零", "一", "二", "三", "四", "五", "六", "七", "八", "九"];
    match n {
        0..=9 => DIGIT[n as usize].to_owned(),
        10 => "十".into(),
        11..=19 => format!("十{}", DIGIT[(n % 10) as usize]),
        20..=99 if n % 10 == 0 => format!("{}十", DIGIT[(n / 10) as usize]),
        20..=99 => format!("{}十{}", DIGIT[(n / 10) as usize], DIGIT[(n % 10) as usize]),
        100 => "一百".into(),
        _ => n.to_string(),
    }
}

mod ink;
pub mod reader;

fn escape(text: &str) -> std::borrow::Cow<'_, str> {
    if !text.contains(['&', '<', '>', '"']) {
        return text.into();
    }
    text.replace('&', "&amp;")
        .replace('<', "&lt;")
        .replace('>', "&gt;")
        .replace('"', "&quot;")
        .into()
}
