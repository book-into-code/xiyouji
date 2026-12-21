// 此片段由 cargo run --example arts 置于全书事件之前。
// 法簿是 [人物, 法术] 的联合，空簿用 never 表示。
type 人物 = "悟空" | "唐僧" | "八戒" | "沙僧" | "白龙马"
type 法簿 = [人物, string]

type 演算<事件 extends string[], 簿 extends 法簿 = never> =
  事件 extends [infer 当前 extends string, ...infer 余下 extends string[]]
    ? 当前 extends `习得(${infer 人 extends 人物}, ${infer 法})`
      ? 演算<余下, 簿 | [人, 法]>
      : 当前 extends `施展(${infer 人 extends 人物}, ${infer 法})`
        ? [人, 法] extends 簿
          ? 演算<余下, 簿>
          : ["尚未学会", 人, 法]
        : 演算<余下, 簿>
    : 簿

type 验证<结果 extends 法簿> = 结果
