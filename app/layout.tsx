import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "CAMP CLASH",
  description: "One camp. Multiple teams. One champion.",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
