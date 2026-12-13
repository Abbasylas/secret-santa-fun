import type { Metadata } from "next";
import "./globals.css";
export const metadata: Metadata = {
  title: "Secret Santa · Midnight Draw",
  description: "Choose your soundtrack and draw a name from the Christmas jar.",
  icons: { icon: "/favicon.svg" },
};
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
