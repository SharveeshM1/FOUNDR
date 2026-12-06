import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "FOUNDR — Find founders worth reaching out to",
  description: "Discover Indian startups that fit your skills, understand the match, and write a thoughtful introduction.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en"><body>{children}</body></html>
  );
}
