import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "VPS Manager",
  description: "Dashboard visuale per monitorare una VPS Linux IONOS"
};

export default function RootLayout({
  children
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="it">
      <body>{children}</body>
    </html>
  );
}
