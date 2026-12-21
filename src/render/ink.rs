//! 扉页和回首共用的山水。山脊逐段细分，笔触由固定种子生成。
//! 矢量图不依赖外部字库、图片或联网服务。
use std::fmt::Write;

struct Brush(u32);

impl Brush {
    fn noise(&mut self) -> f32 {
        self.0 ^= self.0 << 13;
        self.0 ^= self.0 >> 17;
        self.0 ^= self.0 << 5;
        self.0 as f32 / u32::MAX as f32
    }

    fn ridge(&mut self, points: &mut Vec<(f32, f32)>, x: f32, y: f32) {
        let &(a, b) = points.last().unwrap();
        if x - a > 2.0 {
            let width = x - a;
            let m = (x + a) * 0.5;
            let h = (y + b) * 0.5 + (self.noise() - 0.5) * (width.sqrt() * 2.4);
            self.ridge(points, m, h);
            self.ridge(points, x, y);
        } else {
            points.push((x, y));
        }
    }

    fn mountain(
        &mut self,
        svg: &mut String,
        key: &[(u16, u16)],
        bottom: u16,
        wash: &str,
        opacity: f32,
    ) {
        let (left, h) = key[0];
        let mut points = vec![(left as f32, h as f32)];
        for &(x, y) in &key[1..] {
            self.ridge(&mut points, x as f32, y as f32);
        }
        write!(
            svg,
            r##"<g opacity="{opacity}"><path fill="url(#{wash})" d="M{left} {bottom}"##
        )
        .unwrap();
        for (x, y) in &points {
            write!(svg, "L{x:.1} {y:.1}").unwrap();
        }
        let right = key.last().unwrap().0;
        write!(svg, r#"L{right} {bottom}Z"/>"#).unwrap();
        // 从山顶往下皴几笔，越靠水面越淡。
        svg.push_str(r##"<path fill="#193b3e" fill-opacity=".13" d=""##);
        for &(x, y) in &points {
            if self.noise() < 0.52 {
                continue;
            }
            let drop = (bottom as f32 - y) * (0.14 + 0.64 * self.noise());
            let dx = -drop * (0.1 + 0.36 * self.noise());
            let w = 0.4 + self.noise().powi(3) * 10.;
            let (a, b) = (dx * 0.25, drop * 0.64);
            write!(
                svg,
                "M{x:.1} {y:.1}q{a:.1} {b:.1} {dx:.1} {drop:.1}l{w:.1} -2Z"
            )
            .unwrap();
        }
        svg.push_str(r#""/></g>"#);
    }
}

/// 画幅为 740 × 300。只输出内部图元，便于在 HTML 和 EPUB 里复用。
pub(super) fn landscape() -> String {
    let mut pen = Brush(0x2109_1080);
    let mut svg = include_str!("wash.svg").to_owned();
    pen.mountain(
        &mut svg,
        &[
            (10, 217),
            (128, 170),
            (185, 182),
            (232, 139),
            (261, 137),
            (289, 119),
            (330, 145),
            (380, 101),
            (458, 137),
            (502, 112),
            (644, 139),
            (739, 150),
        ],
        224,
        "far",
        0.46,
    );
    pen.mountain(
        &mut svg,
        &[
            (263, 204),
            (331, 161),
            (364, 142),
            (408, 150),
            (450, 87),
            (472, 94),
            (506, 61),
            (524, 82),
            (554, 76),
            (577, 38),
            (592, 31),
            (606, 47),
            (628, 105),
            (650, 114),
            (686, 73),
            (740, 90),
        ],
        212,
        "far",
        0.79,
    );
    pen.mountain(
        &mut svg,
        &[
            (308, 223),
            (373, 178),
            (450, 166),
            (482, 133),
            (499, 136),
            (525, 115),
            (558, 118),
            (581, 78),
            (605, 82),
            (615, 106),
            (638, 122),
            (703, 114),
            (740, 162),
        ],
        222,
        "mid",
        0.80,
    );
    pen.mountain(
        &mut svg,
        &[
            (0, 193),
            (73, 187),
            (118, 166),
            (165, 156),
            (206, 171),
            (225, 185),
            (257, 182),
            (302, 215),
            (360, 225),
        ],
        230,
        "mid",
        0.48,
    );
    svg.push_str(include_str!("temple.svg"));
    pen.mountain(
        &mut svg,
        &[
            (302, 229),
            (374, 195),
            (391, 194),
            (421, 161),
            (443, 160),
            (467, 139),
            (496, 140),
            (528, 168),
            (545, 223),
        ],
        239,
        "near",
        0.92,
    );
    pen.mountain(
        &mut svg,
        &[
            (424, 246),
            (468, 231),
            (502, 207),
            (535, 203),
            (562, 182),
            (585, 186),
            (614, 151),
            (659, 137),
            (716, 182),
            (740, 166),
        ],
        249,
        "near",
        1.,
    );
    svg.push_str(r##"<g fill="#254947">"##);
    for &(x, y, scale) in &[
        (414, 177, 0.48),
        (442, 164, 0.6),
        (455, 152, 0.46),
        (504, 152, 0.48),
        (512, 159, 0.39),
        (571, 193, 0.68),
        (598, 179, 1.18),
        (620, 162, 0.84),
        (637, 154, 1.35),
        (650, 155, 0.93),
    ] {
        write!(
            svg,
            r##"<use xlink:href="#pine" transform="translate({x} {y}) scale({scale})"/>"##
        )
        .unwrap();
    }
    svg.push_str(r##"</g><g stroke="#41615f" stroke-width=".85" opacity=".37">"##);
    for _ in 0..90 {
        let x = pen.noise() * 523. + 74.;
        let y = 227. + pen.noise() * 44.;
        let w = 2. + pen.noise().powi(3) * 59.;
        write!(svg, r#"<path d="M{x:.1} {y:.1}h{w:.1}"/>"#).unwrap();
    }
    svg.push_str(r##"</g><use xlink:href="#boat" transform="translate(279 241)"/>"##);
    svg
}
