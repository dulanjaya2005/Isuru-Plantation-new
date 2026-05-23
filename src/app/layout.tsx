import type { Metadata } from "next";
import "../index.css";

export const metadata: Metadata = {
  title: "Isuru Plantation",
  description: "Interactive field plucking Bluetooth ledger, sundry work activity tracker, and payroll payslip engine for Isuru Plantation.",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body>
        {children}
      </body>
    </html>
  );
}
