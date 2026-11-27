import { animate } from "framer-motion";
import { useEffect, useState } from "react";
export function useCountUp(to: number, duration = 1.2) {
  const [v, setV] = useState(0);
  useEffect(() => { const c = animate(0, to, { duration, ease: [0.22, 1, 0.36, 1], onUpdate: (x) => setV(Math.round(x)) }); return () => c.stop(); }, [to, duration]);
  return v;
}
export const inr = (n: number) => n.toLocaleString("en-IN");
