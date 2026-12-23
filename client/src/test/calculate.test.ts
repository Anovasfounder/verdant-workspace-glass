import { expect, test } from "bun:test";
import { calculate } from "@/lib/calculate";

test("the calculator keeps the usual order, signs and percent", () => {
  for (const [sum, want] of [["2×5", "10"], ["2+3×4−1", "13"], ["10÷4", "2.5"], ["-5+8", "3"], ["2×−3", "-6"], ["2000×18%", "360"], ["0.1+0.2", "0.3"], [".5+1.", "1.5"], ["12+", "12"]] as const) expect(calculate(sum)).toBe(want);
});
test("what isn't a sum gives nothing", () => {
  for (const sum of ["", "+", "5÷0", "2..3", "1.2.3", "×5", "5%5", "alert(1)"]) expect(calculate(sum)).toBeNull();
});
