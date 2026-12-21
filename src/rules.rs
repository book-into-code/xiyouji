//! 书中约定。每个字面量都是源码里可定位的名字，主角、法宝和神通不可混用。
use std::fmt;

macro_rules! names {
    (pub enum $name:ident { $($v:ident),+ $(,)? }) => {
        #[derive(Debug, Clone, Copy, PartialEq, Eq, PartialOrd, Ord, Hash)]
        pub enum $name { $($v),+ }

        impl $name {
            pub const ALL: &'static [Self] = &[$(Self::$v),+];
        }

        impl std::str::FromStr for $name {
            type Err = ();
            fn from_str(name: &str) -> Result<Self, Self::Err> {
                match name {
                    $(stringify!($v) => Ok(Self::$v),)+
                    _ => Err(()),
                }
            }
        }

        impl fmt::Display for $name {
            fn fmt(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result {
                f.write_str(match self { $(Self::$v => stringify!($v)),+ })
            }
        }
    };
}

names! { pub enum Person { 唐僧, 悟空, 八戒, 沙僧, 白龙马 } }
pub const PILGRIMS: [Person; 5] = {
    use Person::*;
    [唐僧, 悟空, 八戒, 沙僧, 白龙马]
};

names! { pub enum Status {
    未现, 石猴, 猴王, 学道, 弼马温, 齐天大圣, 下狱, 炉中, 山下,
    金蝉子, 江流儿, 法师, 候经, 同行, 被擒, 离队, 受伤, 虎身, 正果
} }

impl Status {
    /// 人物能否从当前身份或处境转为下一种。
    pub fn permits(self, who: Person, next: Self) -> bool {
        use Person::*;
        use Status::*;
        matches!(
            (who, self, next),
            (悟空, 未现, 石猴)
                | (悟空, 石猴, 猴王)
                | (悟空, 猴王, 学道)
                | (悟空, 学道, 猴王)
                | (悟空, 猴王, 弼马温)
                | (悟空, 弼马温, 猴王)
                | (悟空, 猴王, 齐天大圣)
                | (悟空, 齐天大圣, 下狱)
                | (悟空, 下狱, 炉中)
                | (悟空, 炉中, 齐天大圣)
                | (悟空, 齐天大圣, 山下)
                | (悟空, 山下, 候经)
                | (唐僧, 未现, 金蝉子)
                | (唐僧, 金蝉子, 江流儿)
                | (唐僧, 江流儿, 法师)
                | (唐僧, 法师, 同行)
                | (唐僧, 同行, 虎身)
                | (唐僧, 虎身, 同行)
                | (沙僧 | 八戒 | 白龙马, 未现, 候经)
                | (悟空 | 沙僧 | 八戒 | 白龙马, 候经, 同行)
                | (悟空, 同行, 离队)
                | (悟空, 离队, 同行)
                | (_, 同行, 被擒 | 受伤)
                | (_, 被擒 | 受伤, 同行)
        )
    }
}

names! { pub enum Treasure {
    金箍棒, 天罡刀, 紫竹篮, 六般神兵, 火部器械, 金丹砂, 金刚琢, 锦襕袈裟, 九环锡杖, 紫金钵盂, 通关文牒, 紧箍,
    金箍, 禁箍, 九齿钉耙, 降妖宝杖, 辟火罩, 定风丹, 飞龙杖, 金击子, 贬书, 百花羞家书,
    紫金红葫芦, 羊脂玉净瓶, 七星剑, 幌金绳, 老君扇, 白玉圭, 还魂丹, 净瓶,
    如意钩, 假扇, 芭蕉扇, 避水金睛兽, 九叶灵芝, 舍利, 金铙, 人种袋,
    寇家财物, 大木柜, 父兄牌位, 左花鞋, 右花鞋, 蟠龙拐, 马鞍银, 招医榜, 乌金丹, 黄金宝串, 五彩仙衣, 紫金铃, 假铃, 破儿洞泉水, 毗蓝绣花针, 阴阳二气瓶, 救命毫毛, 玲珑宝塔,
    绣球, 玉杵, 进贡犀角, 镇库犀角, 犀角, 佛帖, 行李, 九个骷髅, 龙珠, 照妖镜, 定颜珠
} }

names! { pub enum Art {
    长生诀, 三十六变, 七十二变, 筋斗云, 身外身, 法天象地, 三头六臂, 定身法, 火眼金睛,
    紧箍咒, 心经, 水战, 腾云, 瞌睡虫, 唤神, 避水诀, 隐身法, 解锁法, 悬丝诊脉,
    摄法, 避火诀, 担山, 龙族变化, 画地为牢, 元神出窍
} }

// 施法者能摇响赝品，只有真铃才会放出烟、火、沙。
names! { pub enum BellEffect { 空响, 烟火飞沙 } }

impl Treasure {
    pub fn bell_effect(self) -> Option<BellEffect> {
        match self {
            Self::紫金铃 => Some(BellEffect::烟火飞沙),
            Self::假铃 => Some(BellEffect::空响),
            _ => None,
        }
    }
}

names! { pub enum Sutras {
    未取经, 无字经, 有字经, 经卷落水, 晒经留痕, 传入东土
} }

impl Sutras {
    pub fn scrolls(self) -> u16 {
        match self {
            Self::未取经 | Self::无字经 => 0,
            _ => 5048,
        }
    }
}

names! { pub enum Rank {
    旃檀功德佛, 斗战胜佛, 净坛使者, 金身罗汉, 八部天龙马
} }

impl Person {
    pub fn rank(self) -> Rank {
        use Person::*;
        use Rank::*;
        match self {
            唐僧 => 旃檀功德佛,
            悟空 => 斗战胜佛,
            八戒 => 净坛使者,
            沙僧 => 金身罗汉,
            白龙马 => 八部天龙马,
        }
    }
}

/// 从一次炉裂到七七四十九扇。假扇只添火，真扇头三下息火、生风、落雨。
#[derive(Debug, Clone, Copy, Default, PartialEq, Eq)]
pub enum Mountain {
    #[default]
    未起火,
    烈火(u16),
    真扇(u8),
    断根,
}

impl Mountain {
    pub fn can_cross(self) -> bool {
        matches!(self, Self::真扇(3) | Self::断根)
    }

    pub(crate) fn fan(self, fan: Treasure, count: u8) -> Result<Self, String> {
        use Mountain::*;
        use Treasure::*;
        match (self, fan, count) {
            (烈火(flame), 假扇, 1..) => Ok(烈火(flame.saturating_add(count as u16))),
            (烈火(_), 芭蕉扇, 1..=3) => Ok(真扇(count)),
            (真扇(n), 芭蕉扇, 1..=3) if n + count <= 3 => Ok(真扇(n + count)),
            // 六十一回先息火、生风、落雨。土地另请断根，须再连续扇四十九下。
            (真扇(3), 芭蕉扇, 49) => Ok(断根),
            _ => Err(format!("此时不能挥{fan}{count}次")),
        }
    }
}

/// 这些变体就是全书使用的指令。对白与景物交给叙述，因果关系交给状态机。
///
/// 宝物不能填进法术参数。即使悟空持有金箍棒，以下表达式也无法通过类型检查。
/// ```compile_fail,E0308
/// use xiyouji::{Event::施展, Person::悟空, Treasure::金箍棒};
/// let _ = 施展(悟空, 金箍棒);
/// ```
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum Event {
    转身(Person, Status, Status),
    /// 施法者、本尊、旁人所见的面貌。仅跟踪取经人之间的替身。
    易容(Person, Person, Person),
    /// 施法者、本尊。
    复貌(Person, Person),
    习得(Person, Art),
    施展(Person, Art),
    得宝(Treasure, &'static str),
    易手(Treasure, &'static str, &'static str),
    动用(Treasure, &'static str),
    起因(&'static str),
    了结(&'static str, &'static str),
    历难(u8, &'static str),
    套走(Treasure, &'static str),
    呼名(Treasure, &'static str, &'static str, Option<&'static str>),
    出宝(Treasure, &'static str),
    打果(&'static str, u8),
    落果入土(&'static str),
    推倒果树,
    甘泉活树,
    炉砖坠地,
    挥扇(Treasure, u8),
    翻越火焰山,
    摇铃(Treasure, &'static str, BellEffect),
    念紧箍咒,
    取经(Sutras),
    授职(Person, Rank),
    箍落,
}

/// 第一次敲下而未接住的果子没有消失。遇土而入，根活时随树归来。
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub struct Orchard {
    pub on_branch: u8,
    pub in_soil: u8,
    pub harvested: u8,
    pub standing: bool,
}
impl Default for Orchard {
    fn default() -> Self {
        Self {
            on_branch: 30,
            in_soil: 0,
            harvested: 0,
            standing: true,
        }
    }
}

impl Orchard {
    pub(crate) fn knock(&mut self, count: u8, caught: bool) -> Result<(), String> {
        if count == 0 || count > self.on_branch || !self.standing {
            return Err("树上没有这么多人参果可打".into());
        }
        self.on_branch -= count;
        if caught {
            self.harvested += count;
        } else {
            self.in_soil += count;
        }
        Ok(())
    }

    pub(crate) fn topple(&mut self) -> Result<(), String> {
        if !self.standing {
            return Err("树已经倒了".into());
        }
        self.standing = false;
        self.in_soil += std::mem::take(&mut self.on_branch);
        Ok(())
    }

    pub(crate) fn revive(&mut self) -> Result<(), String> {
        if self.standing {
            return Err("人参果树并未倒下".into());
        }
        self.standing = true;
        self.on_branch = std::mem::take(&mut self.in_soil);
        Ok(())
    }
}
