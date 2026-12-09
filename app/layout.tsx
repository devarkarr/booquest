import type { Metadata } from "next";
import "@fontsource/nunito/700.css";
import "@fontsource/nunito/900.css";
import "@fontsource/ibm-plex-mono/400.css";
import "./globals.css";
export const metadata: Metadata = {
  title: "BooQuest | Adventure Lobby",
  description:
    "Find the treasure. Fear the dark. A cooperative haunted estate adventure.",
  icons: { icon: "/ghost.svg" },
};
export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
