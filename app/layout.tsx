import type { Metadata } from "next";
import "./member-fonts.css";
import "./globals.css";
import "./experience.css";
export const metadata: Metadata = {
  title: "وشقالوا | صوت العضو",
  description:
    "المساعد الذكي لفهم احتياجات الأعضاء وتحسين تجربتهم. نموذج أولي مستقل ببيانات تجريبية.",
};
export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="ar" dir="rtl">
      <head>
        <link rel="preload" href="/fonts/IBMPlexSansArabic-400-arabic.woff2" as="font" type="font/woff2" crossOrigin="anonymous" />
        <meta name="theme-color" content="#17334A" />
      </head>
      <body>{children}</body>
    </html>
  );
}
