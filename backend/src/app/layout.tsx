import type { Metadata } from "next";
import type { ReactNode } from "react";
import tokens from "../../../design-tokens.json";
import "./globals.css";
import localFont from "next/font/local";
const dm = localFont({
  src: [
    {
      path: "../../../node_modules/@expo-google-fonts/dm-sans/400Regular/DMSans_400Regular.ttf",
      weight: "400",
    },
    {
      path: "../../../node_modules/@expo-google-fonts/dm-sans/500Medium/DMSans_500Medium.ttf",
      weight: "500",
    },
    {
      path: "../../../node_modules/@expo-google-fonts/dm-sans/600SemiBold/DMSans_600SemiBold.ttf",
      weight: "600",
    },
    {
      path: "../../../node_modules/@expo-google-fonts/dm-sans/700Bold/DMSans_700Bold.ttf",
      weight: "700",
    },
  ],
  variable: "--dm",
});

export const metadata: Metadata = {
  title: "TiwanaConnect",
  description: "TiwanaConnect family administration",
  robots: { index: false, follow: false },
};
const cssName = (s: string) =>
  s.replace(/[A-Z]/g, (m) => "-" + m.toLowerCase());
const colorVars = (palette: typeof tokens.colors.light) =>
  Object.entries(palette)
    .map(([k, v]) => "--" + cssName(k) + ":" + v)
    .join(";");
const tokenCss = `:root{${colorVars(tokens.colors.light)};${Object.entries(
  tokens.space,
)
  .map(([k, v]) => "--space-" + k + ":" + v + "px")
  .join(";")};${Object.entries(tokens.radius)
  .map(([k, v]) => "--radius-" + k + ":" + v + "px")
  .join(
    ";",
  )};--font:"${tokens.type.family}",var(--dm),system-ui,sans-serif;--body:${tokens.type.body}px;--caption:${tokens.type.caption}px;--title:${tokens.type.title}px;--display:${tokens.type.display}px;--motion:${tokens.motion.normal}ms;color-scheme:light}html[data-mode="dark"]{${colorVars(tokens.colors.dark)};color-scheme:dark}`;
export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <head>
        <style>{tokenCss}</style>
      </head>
      <body className={dm.variable}>{children}</body>
    </html>
  );
}
