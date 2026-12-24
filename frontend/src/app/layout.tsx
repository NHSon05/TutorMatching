import type { Metadata } from "next";
import { Be_Vietnam_Pro, Poppins } from "next/font/google";
import "./globals.css";
import { QueryProvider } from "@/providers/query-provider";
import { SITE_URL } from "@/lib/site";

// Self-hosted at build time; globals.css lists both in --font-poppins.
const poppins = Poppins({
  subsets: ["latin", "latin-ext"],
  weight: ["400", "500", "600", "700", "800"],
  variable: "--font-poppins-loaded",
  // The generated Arial fallback would claim the Vietnamese letters before Be Vietnam Pro.
  adjustFontFallback: false,
  fallback: ["Be Vietnam Pro"],
});

// Poppins has no accented Vietnamese letters (ạ, ế, ữ…); this look-alike supplies them.
const beVietnamPro = Be_Vietnam_Pro({
  subsets: ["vietnamese"],
  weight: ["400", "500", "600", "700", "800"],
  variable: "--font-be-vietnam-pro-loaded",
});

export const metadata: Metadata = {
  // Resolves relative canonical/Open Graph URLs against the public domain.
  metadataBase: new URL(SITE_URL),
  title: "Edora",
  description: "Nền tảng kết nối gia sư và học viên",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="vi"
      className={`${poppins.variable} ${beVietnamPro.variable} h-full antialiased font-sans`}
    >
      <body className="min-h-full flex flex-col font-sans">
        <QueryProvider>{children}</QueryProvider>
      </body>
    </html>
  );
}
