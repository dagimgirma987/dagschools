import "@fontsource-variable/plus-jakarta-sans";
import "./globals.css";
export const metadata = {
  title: "DagSchools | School management",
  description: "Your school, connected.",
  icons: { icon: "/logo.svg", apple: "/192.png" },
};
export const viewport = { themeColor: "#080f20" };
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
