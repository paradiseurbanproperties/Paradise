import type { ReactNode } from "react";
import { PageTransition } from "@/components/motion/page-transition";

export default function AccountTemplate({ children }: { children: ReactNode }) {
  return <PageTransition>{children}</PageTransition>;
}
