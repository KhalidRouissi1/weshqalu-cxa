import type { Metadata } from 'next';
import './globals.css';
import '@/lib/startup'; // Initialize database at startup

export const metadata: Metadata = {
  title: 'شفالوا — برمجان المدينه',
  description:
    'قدّم بلاغك كتابةً أو بمكالمة صوتية، وتابع مساره حتى الإغلاق برقم تتبع خاص بك.',
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="ar" dir="rtl" suppressHydrationWarning>
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        {/*
          Reem Kufi — geometric Kufic, the script of Arabian monumental
          inscription. Built on a grid, so it rhymes with the shemagh weave.
          Readex Pro — variable, exceptionally legible Arabic at form sizes.
          IBM Plex Mono — tracking codes, phone numbers, figures: record, not prose.
        */}
        <link
          href="https://fonts.googleapis.com/css2?family=Reem+Kufi:wght@400;500;600;700&family=Readex+Pro:wght@200;300;400;500;600&family=IBM+Plex+Mono:wght@400;500;600&display=swap"
          rel="stylesheet"
        />
        <meta name="theme-color" content="#0E1613" />
      </head>
      <body dir="rtl" suppressHydrationWarning>
        {children}
      </body>
    </html>
  );
}
