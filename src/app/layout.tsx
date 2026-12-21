import type { Metadata, Viewport } from "next";
import { Pixelify_Sans } from "next/font/google";
import localFont from "next/font/local";
import "./globals.css";

const pixel = Pixelify_Sans({
  variable: "--font-pixel",
  subsets: ["latin", "latin-ext"],
});

/**
 * Digits only (unicode-range 0-9) from Tiny5, because Pixelify Sans draws its 5 like an S. size-adjust matches
 * Tiny5's digit height (cap height 0.625 em) to Pixelify's (0.7 em). Font: SIL OFL, see fonts/Tiny5-OFL.txt.
 * No fallback face: it would have no unicode-range and catch the letters before Pixelify.
 */
const digits = localFont({
  src: "./fonts/tiny5.woff2",
  variable: "--font-digits",
  display: "swap",
  adjustFontFallback: false,
  fallback: [],
  declarations: [
    { prop: "unicode-range", value: "U+0030-0039" },
    { prop: "size-adjust", value: "112%" },
  ],
});

export const metadata: Metadata = {
  title: "LibMates",
  description: "Study together with your friends in a cozy virtual library.",
};

export const viewport: Viewport = {
  themeColor: "#1a1b2e",
  colorScheme: "dark",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      className={`${digits.variable} ${pixel.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col">
        <a
          href="#main"
          className="sr-only rounded-full bg-panel px-5 py-2.5 shadow-lg focus:not-sr-only focus:fixed focus:top-4 focus:left-4 focus:z-50"
        >
          Skip to content
        </a>
        {children}
      </body>
    </html>
  );
}
