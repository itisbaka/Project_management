import "./globals.css";

export const metadata = {
  title: "Yula",
  description: "Yula Construction Project Platform",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body>{children}</body>
    </html>
  );
}