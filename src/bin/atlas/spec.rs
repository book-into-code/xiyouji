//! 指令的文法表。每种 Event 的参数类型、检查与效果写成数据，供导出与页面共用。
//! 检查与效果是对 `State::act` 的说明，判定本身仍由库里的状态机完成。
use xiyouji::{Art, BellEffect, Event, Person, Rank, Status, Sutras, Treasure};

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum Ty {
    Person,
    Status,
    Treasure,
    Art,
    Sutras,
    Rank,
    Bell,
    Str,
    OptStr,
    U8,
}

impl Ty {
    pub const ALL: [Ty; 10] = [
        Ty::Person,
        Ty::Status,
        Ty::Treasure,
        Ty::Art,
        Ty::Sutras,
        Ty::Rank,
        Ty::Bell,
        Ty::Str,
        Ty::OptStr,
        Ty::U8,
    ];

    /// Rust 里的类型写法。
    pub fn rust(self) -> &'static str {
        match self {
            Ty::Person => "Person",
            Ty::Status => "Status",
            Ty::Treasure => "Treasure",
            Ty::Art => "Art",
            Ty::Sutras => "Sutras",
            Ty::Rank => "Rank",
            Ty::Bell => "BellEffect",
            Ty::Str => "&str",
            Ty::OptStr => "Option<&str>",
            Ty::U8 => "u8",
        }
    }

    pub fn gloss(self) -> &'static str {
        match self {
            Ty::Person => "取经人",
            Ty::Status => "身份处境",
            Ty::Treasure => "宝物",
            Ty::Art => "法术",
            Ty::Sutras => "经书进程",
            Ty::Rank => "果位",
            Ty::Bell => "铃声效果",
            Ty::Str => "名字",
            Ty::OptStr => "可无的名字",
            Ty::U8 => "数目",
        }
    }

    /// 枚举类型的全部取值，字符串与数字返回 None。
    pub fn values(self) -> Option<Vec<String>> {
        fn names<T: ToString>(all: &[T]) -> Option<Vec<String>> {
            Some(all.iter().map(ToString::to_string).collect())
        }
        match self {
            Ty::Person => names(Person::ALL),
            Ty::Status => names(Status::ALL),
            Ty::Treasure => names(Treasure::ALL),
            Ty::Art => names(Art::ALL),
            Ty::Sutras => names(Sutras::ALL),
            Ty::Rank => names(Rank::ALL),
            Ty::Bell => names(BellEffect::ALL),
            Ty::Str | Ty::OptStr | Ty::U8 => None,
        }
    }
}

pub struct Kind {
    pub name: &'static str,
    /// 身、法、宝、缘、难、机、终。
    pub group: &'static str,
    pub params: &'static [(Ty, &'static str)],
    pub gloss: &'static str,
    pub checks: &'static [&'static str],
    pub effects: &'static [&'static str],
}

use Ty::*;

pub const GROUPS: [(&str, &str); 7] = [
    ("身", "身份与面貌"),
    ("法", "法术"),
    ("宝", "宝物归属"),
    ("缘", "因缘伏笔"),
    ("难", "取经难簿"),
    ("机", "专门机关"),
    ("终", "取经结局"),
];

pub const KINDS: &[Kind] = &[
    Kind {
        name: "转身",
        group: "身",
        params: &[(Person, "人物"), (Status, "旧处境"), (Status, "新处境")],
        gloss: "改变取经人的身份或处境",
        checks: &["此人眼下须处于旧处境", "旧处境到新处境须在此人的转变规则之内"],
        effects: &["此人改处新处境"],
    },
    Kind {
        name: "易容",
        group: "身",
        params: &[(Person, "施法者"), (Person, "本尊"), (Person, "面貌")],
        gloss: "施法者把本尊变成另一位取经人的模样",
        checks: &[
            "施法者已经出场，且会七十二变",
            "本尊与面貌都已出场，且不是同一人",
            "本尊此刻没有别的变化在身",
        ],
        effects: &["记下本尊的面貌和施法者，身份与持物不变"],
    },
    Kind {
        name: "复貌",
        group: "身",
        params: &[(Person, "施法者"), (Person, "本尊")],
        gloss: "原施法者把本尊变回本来面目",
        checks: &["施法者已经出场，且会七十二变", "本尊的变化须由这位施法者施加"],
        effects: &["抹去本尊的面貌记录"],
    },
    Kind {
        name: "习得",
        group: "法",
        params: &[(Person, "人物"), (Art, "法术")],
        gloss: "登记一门新法术",
        checks: &["此人已经出场", "不能重复学同一门法术", "装订时常量求值也按卷、回、幕查一遍"],
        effects: &["法术表加入此术"],
    },
    Kind {
        name: "施展",
        group: "法",
        params: &[(Person, "人物"), (Art, "法术")],
        gloss: "查验此人此刻会用这门法术",
        checks: &["此人已经出场", "此人已经学会", "装订时常量求值也按卷、回、幕查一遍"],
        effects: &["只查验，不改状态"],
    },
    Kind {
        name: "得宝",
        group: "宝",
        params: &[(Treasure, "宝物"), (Str, "主人")],
        gloss: "宝物首次入册",
        checks: &["主人不能为空", "宝物此前未入册", "紧箍脱落后不能再入册"],
        effects: &["登记主人"],
    },
    Kind {
        name: "易手",
        group: "宝",
        params: &[(Treasure, "宝物"), (Str, "交出方"), (Str, "接手方")],
        gloss: "宝物从一人转到另一人手里",
        checks: &["交出方此刻确实持有", "接手方不为空，且不是交出方本人"],
        effects: &["改记主人"],
    },
    Kind {
        name: "动用",
        group: "宝",
        params: &[(Treasure, "宝物"), (Str, "使用者")],
        gloss: "查验使用者此刻持有宝物",
        checks: &["宝物已入册，且在使用者手里"],
        effects: &["只查验，不改状态"],
    },
    Kind {
        name: "起因",
        group: "缘",
        params: &[(Str, "因由")],
        gloss: "埋下一条要在后文交代的线索",
        checks: &["因由不为空", "同名因由不在未了之列"],
        effects: &["未了因缘加一条"],
    },
    Kind {
        name: "了结",
        group: "缘",
        params: &[(Str, "因由"), (Str, "结果")],
        gloss: "写明一条线索的结果并销账",
        checks: &["结果不为空", "须有同名的未了因由"],
        effects: &["从未了因缘中划去"],
    },
    Kind {
        name: "历难",
        group: "难",
        params: &[(U8, "难次"), (Str, "难名")],
        gloss: "在难簿上记一难",
        checks: &[
            "难次紧接已记的难数，至多八十一",
            "难名不为空，也不与已记的重复",
            "第八十一难须在经卷落水之后",
        ],
        effects: &["难簿加一难"],
    },
    Kind {
        name: "套走",
        group: "机",
        params: &[(Treasure, "宝物"), (Str, "原主")],
        gloss: "金刚琢套走兵器",
        checks: &[
            "金刚琢在独角兕手里",
            "只能套金箍棒、六般神兵、火部器械、金丹砂",
            "原主此刻持有该物",
        ],
        effects: &["宝物易手给独角兕"],
    },
    Kind {
        name: "呼名",
        group: "机",
        params: &[
            (Treasure, "宝物"),
            (Str, "持宝者"),
            (Str, "所呼之名"),
            (OptStr, "应声者"),
        ],
        gloss: "叫名字收人，只认真正应声的人",
        checks: &[
            "持宝者此刻持有宝物",
            "只有紫金红葫芦、羊脂玉净瓶能呼名收人",
            "所呼之名不为空",
            "有人应声时，宝物里须空着，此人也未被别的宝物收走",
        ],
        effects: &["应声者被收进宝物；无人应声则不变"],
    },
    Kind {
        name: "出宝",
        group: "机",
        params: &[(Treasure, "宝物"), (Str, "被收者")],
        gloss: "从宝物里脱身",
        checks: &["此人确实在这件宝物里"],
        effects: &["宝物腾空"],
    },
    Kind {
        name: "打果",
        group: "机",
        params: &[(Str, "持金击子者"), (U8, "个数")],
        gloss: "用金击子打下人参果并接住",
        checks: &["此人持有金击子", "果树立着，枝头够数"],
        effects: &["枝头减去，已摘加上"],
    },
    Kind {
        name: "落果入土",
        group: "机",
        params: &[(Str, "持金击子者")],
        gloss: "打下一枚没有接住",
        checks: &["此人持有金击子", "果树立着，枝头有果"],
        effects: &["一枚由枝头遁入土中"],
    },
    Kind {
        name: "推倒果树",
        group: "机",
        params: &[],
        gloss: "悟空推倒人参果树",
        checks: &["金箍棒在悟空手里", "果树立着"],
        effects: &["树倒，枝头的果子全部入土"],
    },
    Kind {
        name: "甘泉活树",
        group: "机",
        params: &[],
        gloss: "观音以净瓶甘泉救活果树",
        checks: &["净瓶在观音手里", "果树已倒"],
        effects: &["树立，土中的果子全部回到枝头"],
    },
    Kind {
        name: "炉砖坠地",
        group: "机",
        params: &[],
        gloss: "八卦炉的砖落到人间，火焰山起火",
        checks: &["火焰山尚未起火", "悟空此刻是齐天大圣"],
        effects: &["火焰山烈火一重"],
    },
    Kind {
        name: "挥扇",
        group: "机",
        params: &[(Treasure, "扇子"), (U8, "下数")],
        gloss: "悟空在火焰山挥扇",
        checks: &[
            "扇子在悟空手里",
            "假扇只能在烈火时添火",
            "芭蕉扇头三下依次息火、生风、落雨，累计不过三下",
            "三下之后，须一次连扇四十九下才断火根",
        ],
        effects: &["改变火焰山的火势"],
    },
    Kind {
        name: "翻越火焰山",
        group: "机",
        params: &[],
        gloss: "取经人越过火焰山",
        checks: &["火已息、风已生、雨已落，或火根已断", "此前没有翻过"],
        effects: &["记为已翻越"],
    },
    Kind {
        name: "摇铃",
        group: "机",
        params: &[(Treasure, "铃"), (Str, "摇铃者"), (Bell, "预期效果")],
        gloss: "摇铃，并核对铃声的效果",
        checks: &["摇铃者持有此铃", "宝物须是铃", "真铃烟火飞沙，假铃只会空响"],
        effects: &["只查验，不改状态"],
    },
    Kind {
        name: "念紧箍咒",
        group: "机",
        params: &[],
        gloss: "唐僧念咒",
        checks: &["唐僧已经出场，且会紧箍咒", "紧箍戴在悟空头上"],
        effects: &["诵咒次数加一"],
    },
    Kind {
        name: "取经",
        group: "终",
        params: &[(Sutras, "下一步")],
        gloss: "推进经书的去向",
        checks: &[
            "未取经→无字经：已历八十难，五人都在同行",
            "无字经→有字经：紫金钵盂交到阿傩、伽叶手里",
            "有字经→经卷落水：已历八十难",
            "经卷落水→晒经留痕：已历八十一难",
            "晒经留痕→传入东土：通关文牒交到唐太宗手里",
        ],
        effects: &["经书进入下一步，有字经共 5048 卷"],
    },
    Kind {
        name: "授职",
        group: "终",
        params: &[(Person, "人物"), (Rank, "果位")],
        gloss: "如来封授果位",
        checks: &["经书已传入东土", "此人在同行之列", "果位与此人相符"],
        effects: &["记下果位，此人成为正果"],
    },
    Kind {
        name: "箍落",
        group: "终",
        params: &[],
        gloss: "悟空成佛，紧箍自落",
        checks: &["紧箍在悟空头上", "悟空已成正果"],
        effects: &["紧箍从宝物册中除名，此后不能再入册"],
    },
];

pub fn kind(name: &str) -> Option<&'static Kind> {
    KINDS.iter().find(|k| k.name == name)
}

/// 指令的一项实参。
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum Arg {
    Person(Person),
    Status(Status),
    Treasure(Treasure),
    Art(Art),
    Sutras(Sutras),
    Rank(Rank),
    Bell(BellEffect),
    Str(&'static str),
    OptStr(Option<&'static str>),
    U8(u8),
}

impl Arg {
    /// 页面上显示的取值。None 写作 null。
    pub fn text(self) -> Option<String> {
        Some(match self {
            Arg::Person(v) => v.to_string(),
            Arg::Status(v) => v.to_string(),
            Arg::Treasure(v) => v.to_string(),
            Arg::Art(v) => v.to_string(),
            Arg::Sutras(v) => v.to_string(),
            Arg::Rank(v) => v.to_string(),
            Arg::Bell(v) => v.to_string(),
            Arg::Str(s) => s.to_string(),
            Arg::OptStr(s) => return s.map(str::to_string),
            Arg::U8(n) => n.to_string(),
        })
    }
}

/// 把一个事件拆成种类和实参。
pub fn split(event: Event) -> (&'static Kind, Vec<Arg>) {
    use Arg as A;
    use Event::*;
    let (name, args): (&str, Vec<Arg>) = match event {
        转身(p, a, b) => ("转身", vec![A::Person(p), A::Status(a), A::Status(b)]),
        易容(c, w, f) => ("易容", vec![A::Person(c), A::Person(w), A::Person(f)]),
        复貌(c, w) => ("复貌", vec![A::Person(c), A::Person(w)]),
        习得(p, a) => ("习得", vec![A::Person(p), A::Art(a)]),
        施展(p, a) => ("施展", vec![A::Person(p), A::Art(a)]),
        得宝(t, s) => ("得宝", vec![A::Treasure(t), A::Str(s)]),
        易手(t, a, b) => ("易手", vec![A::Treasure(t), A::Str(a), A::Str(b)]),
        动用(t, s) => ("动用", vec![A::Treasure(t), A::Str(s)]),
        起因(s) => ("起因", vec![A::Str(s)]),
        了结(s, e) => ("了结", vec![A::Str(s), A::Str(e)]),
        历难(n, s) => ("历难", vec![A::U8(n), A::Str(s)]),
        套走(t, s) => ("套走", vec![A::Treasure(t), A::Str(s)]),
        呼名(t, w, n, a) => (
            "呼名",
            vec![A::Treasure(t), A::Str(w), A::Str(n), A::OptStr(a)],
        ),
        出宝(t, s) => ("出宝", vec![A::Treasure(t), A::Str(s)]),
        打果(s, n) => ("打果", vec![A::Str(s), A::U8(n)]),
        落果入土(s) => ("落果入土", vec![A::Str(s)]),
        推倒果树 => ("推倒果树", vec![]),
        甘泉活树 => ("甘泉活树", vec![]),
        炉砖坠地 => ("炉砖坠地", vec![]),
        挥扇(t, n) => ("挥扇", vec![A::Treasure(t), A::U8(n)]),
        翻越火焰山 => ("翻越火焰山", vec![]),
        摇铃(t, s, b) => ("摇铃", vec![A::Treasure(t), A::Str(s), A::Bell(b)]),
        念紧箍咒 => ("念紧箍咒", vec![]),
        取经(s) => ("取经", vec![A::Sutras(s)]),
        授职(p, r) => ("授职", vec![A::Person(p), A::Rank(r)]),
        箍落 => ("箍落", vec![]),
    };
    (kind(name).expect("every event kind is in the table"), args)
}

/// 由实参拼回事件，用来核对文法表与 `Event` 的参数一一对应。
#[allow(dead_code)] // 三维世界的 Rust/Wasm 适配器也用这张表来检查改写。
pub fn build(name: &str, args: &[Arg]) -> Option<Event> {
    use Arg as A;
    use Event::*;
    Some(match (name, args) {
        ("转身", &[A::Person(p), A::Status(a), A::Status(b)]) => 转身(p, a, b),
        ("易容", &[A::Person(c), A::Person(w), A::Person(f)]) => 易容(c, w, f),
        ("复貌", &[A::Person(c), A::Person(w)]) => 复貌(c, w),
        ("习得", &[A::Person(p), A::Art(a)]) => 习得(p, a),
        ("施展", &[A::Person(p), A::Art(a)]) => 施展(p, a),
        ("得宝", &[A::Treasure(t), A::Str(s)]) => 得宝(t, s),
        ("易手", &[A::Treasure(t), A::Str(a), A::Str(b)]) => 易手(t, a, b),
        ("动用", &[A::Treasure(t), A::Str(s)]) => 动用(t, s),
        ("起因", &[A::Str(s)]) => 起因(s),
        ("了结", &[A::Str(s), A::Str(e)]) => 了结(s, e),
        ("历难", &[A::U8(n), A::Str(s)]) => 历难(n, s),
        ("套走", &[A::Treasure(t), A::Str(s)]) => 套走(t, s),
        ("呼名", &[A::Treasure(t), A::Str(w), A::Str(n), A::OptStr(a)]) => 呼名(t, w, n, a),
        ("出宝", &[A::Treasure(t), A::Str(s)]) => 出宝(t, s),
        ("打果", &[A::Str(s), A::U8(n)]) => 打果(s, n),
        ("落果入土", &[A::Str(s)]) => 落果入土(s),
        ("推倒果树", &[]) => 推倒果树,
        ("甘泉活树", &[]) => 甘泉活树,
        ("炉砖坠地", &[]) => 炉砖坠地,
        ("挥扇", &[A::Treasure(t), A::U8(n)]) => 挥扇(t, n),
        ("翻越火焰山", &[]) => 翻越火焰山,
        ("摇铃", &[A::Treasure(t), A::Str(s), A::Bell(b)]) => 摇铃(t, s, b),
        ("念紧箍咒", &[]) => 念紧箍咒,
        ("取经", &[A::Sutras(s)]) => 取经(s),
        ("授职", &[A::Person(p), A::Rank(r)]) => 授职(p, r),
        ("箍落", &[]) => 箍落,
        _ => return None,
    })
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn every_book_event_round_trips_through_the_table() {
        let book = xiyouji::run().unwrap();
        for (_, event, _) in book.events() {
            let (k, args) = split(event);
            assert_eq!(k.params.len(), args.len(), "{}", k.name);
            assert_eq!(build(k.name, &args), Some(event));
        }
        let used: std::collections::BTreeSet<_> =
            book.events().map(|(_, e, _)| split(e).0.name).collect();
        assert_eq!(used.len(), KINDS.len(), "每种指令都在书中出现过");
    }
}
