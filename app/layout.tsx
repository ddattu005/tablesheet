import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "TableSheet — Live Event Orders, Client Portals & Kitchen Run-Sheets",
  description:
    "Zero-AI operational hospitality platform powered by your existing Claude account via remote MCP. Manage BEOs, client approvals, severe allergies, and live kitchen run-sheets.",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link
          rel="preconnect"
          href="https://fonts.gstatic.com"
          crossOrigin="anonymous"
        />
        <link
          href="https://fonts.googleapis.com/css2?family=Fraunces:opsz,wght@9..144,400;9..144,500;9..144,600&family=Inter:wght@400;500;600;700&display=swap"
          rel="stylesheet"
        />
      </head>
      <body className="min-h-screen bg-[#FAF8F4] font-sans text-[#141413] antialiased selection:bg-[#1B4D3E]/15 selection:text-[#141413]">
        {children}
      </body>
    </html>
  );
}
