import type { Metadata } from "next";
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
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link
          rel="preconnect"
          href="https://fonts.gstatic.com"
          crossOrigin="anonymous"
        />
        <link
          href="https://fonts.googleapis.com/css2?family=IBM+Plex+Sans+Arabic:wght@400;500;600;700&family=Reem+Kufi:wght@500;600;700&display=swap"
          rel="stylesheet"
        />
        <meta name="theme-color" content="#17334A" />
      </head>
      <body>{children}</body>
    </html>
  );
}
