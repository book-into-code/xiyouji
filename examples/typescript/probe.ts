// 到第七十八回末，唐僧和悟空交换了相貌。本人的法簿依然不变。
type 可用法术<人 extends 人物> = Extract<回78, [人, string]>[1]
declare function 施展<人 extends 人物>(谁: 人, 法: 可用法术<NoInfer<人>>): void

施展("悟空", "七十二变")
施展("唐僧", "紧箍咒")

// @ts-expect-error 唐僧学过紧箍咒和心经，未学七十二变
施展("唐僧", "七十二变")

// @ts-expect-error 八戒会三十六变
施展("八戒", "七十二变")
