import type { Metadata } from "next";
import { Nav } from "@/components/Nav";
import "./styles.css";

export const metadata: Metadata = {
  title: "WhiteHat Lab",
  description: "繁體中文 CTF 入門學習與 Web 靶場"
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="zh-Hant">
      <body>
        <Nav />
        <main>{children}</main>
      </body>
    </html>
  );
}
