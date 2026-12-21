import "./globals.css";
export const metadata = { title: "ABLE Retail OS · Able Software" };
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
