import type { Metadata, Viewport } from "next";
import { Tiny5 } from "next/font/google";
import "./globals.css";

// Tiny5: pixel font like the mockups, with clearly drawn digits (Pixelify Sans' 5 read like an S).
const pixel = Tiny5({
  variable: "--font-pixel",
  weight: "400",
  subsets: ["latin", "latin-ext"],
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
    <html lang="en" className={`${pixel.variable} h-full antialiased`}>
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
