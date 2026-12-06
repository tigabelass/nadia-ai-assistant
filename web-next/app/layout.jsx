import { Plus_Jakarta_Sans } from "next/font/google";
import "./globals.css";
import PwaRegister from "../components/PwaRegister";

const plusJakarta = Plus_Jakarta_Sans({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700", "800"],
  variable: "--font-jakarta",
});

export const metadata = {
  title: "Nadia — Asisten Pribadi, Tugas & Keuangan",
  description: "Nadia: Asisten pribadi AI 24/7 untuk tugas, 3 kantong keuangan, jurnal, dan misi RPG.",
  manifest: "/manifest.json",
  icons: {
    icon: "/icon-192.png",
    apple: "/icon-192.png",
  },
  appleWebApp: {
    capable: true,
    statusBarStyle: "default",
    title: "Nadia",
  },
};

export const viewport = {
  themeColor: "#122922",
};

export default function RootLayout({ children }) {
  return (
    <html lang="id" className={plusJakarta.variable}>
      <body className="font-sans antialiased text-slate-800 selection:bg-forest-900 selection:text-white">
        <PwaRegister />
        {children}
      </body>
    </html>
  );
}
