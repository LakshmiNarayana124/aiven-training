import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Schedula — Production Appointment Scheduling SaaS",
  description:
    "Modern appointment booking platform powered by Next.js, Aiven PostgreSQL, Aiven Valkey, and Aiven Kafka.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      className="h-full antialiased"
    >
      <body className="min-h-full flex flex-col bg-[#fafafa] text-zinc-950">
        {children}
      </body>
    </html>
  );
}
