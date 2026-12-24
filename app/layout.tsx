import type { Metadata } from "next";
import { Chakra_Petch, Inter, JetBrains_Mono } from "next/font/google";
import Script from "next/script";
import "./globals.css";
import SpaceBackground from "@/components/space/SpaceBackground";
import StillStars from "@/components/space/StillStars";
import { openingScript } from "@/lib/space/opening";
import ScrollProgress from "@/components/ui/ScrollProgress";
import Navbar from "@/components/layout/Navbar";

/**
 * RAGStudio chat widget.
 *
 * The origin MUST come from the same env var the CSP in next.config.mjs reads,
 * otherwise the policy allows one host while the tag loads another and the
 * widget is blocked. Set NEXT_PUBLIC_RAGSTUDIO_ORIGIN in Vercel to the
 * deployed RAGStudio URL; the default below only works on a dev machine.
 *
 * The token is a publishable embed key — it is visible in the page source to
 * every visitor by design — but it is read from the env so it can be rotated
 * without a code change.
 */
const ragstudioOrigin =
  process.env.NEXT_PUBLIC_RAGSTUDIO_ORIGIN || "http://localhost:3000";
const ragstudioToken =
  process.env.NEXT_PUBLIC_RAGSTUDIO_TOKEN ||
  "f_Scf86BO5ziH1Wuy6QD98fU3Nsm2jrLqwBWqW2aucQ";

const inter = Inter({ subsets: ["latin"], variable: "--font-inter" });
const jetbrainsMono = JetBrains_Mono({
  subsets: ["latin"],
  variable: "--font-jetbrains-mono",
});
const chakraPetch = Chakra_Petch({
  subsets: ["latin"],
  weight: ["500", "600", "700"],
  variable: "--font-chakra-petch",
});

export const metadata: Metadata = {
  title: "Mork Sathim — Software Developer",
  description:
    "Software Developer specializing in Spring Boot, Next.js, microservices, and native iOS apps.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    // The script below adds data-opening to <html> before React starts.
    <html lang="en" suppressHydrationWarning>
      <body className={`${inter.variable} ${jetbrainsMono.variable} ${chakraPetch.variable} font-sans`}>
        <script dangerouslySetInnerHTML={{ __html: openingScript }} />
        <SpaceBackground>
          <StillStars />
        </SpaceBackground>
        <ScrollProgress />
        <Navbar />
        {children}
        {/* lazyOnload: the widget is non-critical, so it loads during idle
            time instead of competing with the hero image and fonts. */}
        {/* <Script
          src={`${ragstudioOrigin}/widget.js`}
          data-ragstudio-token={ragstudioToken}
          strategy="lazyOnload"
        /> */}
        <script src="https://ragstudio.kshrd.app/widget.js" data-ragstudio-token="RzdMjLmomNYkZzuCFy0N_iGJJ1piEhVUYqXBUoq6fB4" async></script>
      </body>
    </html>
  );
}
