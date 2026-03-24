import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "RAG Bot - Intelligent Assistant",
  description: "A Retrieval Augmented Generation chatbot",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
