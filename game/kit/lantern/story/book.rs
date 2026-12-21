//! 原创短篇《潮灯》。每一条 beat! 都是可改写、可定位的强类型事件。
use super::{Beat, Chapter, Event::*, Gift::*, Person::*, Port::*};

pub const CHAPTERS: &[Chapter] = &[
    Chapter {
        title: "借一盏火", place: 苇港, model: "village",
        text: "海上的灯塔灭了。阿禾从灶里取了一粒火，藏在一只倒扣的碗里。临上船，她答应天亮前把灯点回来。",
        beats: &[
            beat!(抵岸(苇港)),
            beat!(得物(阿禾, 火种)),
            beat!(得物(阿禾, 潮图)),
            beat!(立约(阿禾)),
            beat!(得物(舟师, 海盐)),
        ],
    },
    Chapter {
        title: "潮水认路", place: 星沙, model: "spire",
        text: "岛上有两道月光。舟师把潮图反过来看，指了指水里的那道。一群银鱼从船底亮起。",
        beats: &[
            beat!(抵岸(星沙)),
            beat!(交付(阿禾, 舟师, 潮图)),
            beat!(动用(舟师, 潮图)),
            beat!(得物(舟师, 铜钥)),
            beat!(得物(阿禾, 银鳞)),
        ],
    },
    Chapter {
        title: "礁背的信", place: 长礁, model: "cliffs",
        text: "海燕用喙拨开岩缝里的蜡，叼出一封泛潮的信。信纸上沿着水痕站着一行小字，请替我把门打开。",
        beats: &[
            beat!(抵岸(长礁)),
            beat!(得物(海燕, 信笺)),
            beat!(交付(海燕, 阿禾, 信笺)),
            beat!(交付(舟师, 阿禾, 铜钥)),
            beat!(得物(海燕, 彩贝)),
        ],
    },
    Chapter {
        title: "一把生锈的钥匙", place: 潮门, model: "arch",
        text: "阿禾把信念完，铜钥匙在掌心里热起来。两扇石门在海底转动，撞出一道雪白的浪。",
        beats: &[
            beat!(抵岸(潮门)),
            beat!(动用(阿禾, 信笺)),
            beat!(动用(阿禾, 铜钥)),
            beat!(得物(海燕, 灯芯)),
            beat!(得物(舟师, 螺笛)),
        ],
    },
    Chapter {
        title: "衔风穿雾", place: 雾汀, model: "forest",
        text: "碗里只剩一线红。海燕把灯芯放进阿禾手心，舟师对着不见天日的雾吹了一声长笛。",
        beats: &[
            beat!(抵岸(雾汀)),
            beat!(交付(海燕, 阿禾, 灯芯)),
            beat!(动用(舟师, 螺笛)),
            beat!(得物(阿禾, 雁灯)),
            beat!(得物(海燕, 松子)),
        ],
    },
    Chapter {
        title: "海上第二颗星", place: 归灯塔, model: "beacon",
        text: "阿禾把碗举到了灯芯跟前。她还没看清那粒火，海面已经亮起了一条路。",
        beats: &[
            beat!(抵岸(归灯塔)),
            beat!(动用(阿禾, 雁灯)),
            beat!(点灯(阿禾)),
            beat!(践约(阿禾)),
            beat!(得物(舟师, 露珠)),
        ],
    },
];
