import { usePathname } from "next/navigation";

/** "/demo" inside the design reference, "" in the real portal. Prefix portal links with it. */
export function usePortalBase() {
  const path = usePathname();
  return path === "/demo" || path.startsWith("/demo/") ? "/demo" : "";
}
