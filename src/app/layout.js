import { Plus_Jakarta_Sans } from "next/font/google";
import "./globals.css";

const plusJakartaSans = Plus_Jakarta_Sans({ 
  subsets: ["latin"],
  variable: "--font-plus-jakarta-sans",
});

export const metadata = {
  title: "OPTIMUM PLAYSTATION",
  description: "Sistem Informasi Ketersediaan Meja & Ruangan VIP",
};

export default function RootLayout({ children }) {
  return (
    // PASTIKAN lang="en-GB" agar format jam menjadi 24 Jam
    <html lang="en-GB" className={`${plusJakartaSans.variable} h-full antialiased`}>
      <body className="min-h-full flex flex-col font-sans">
        {children}
      </body>
    </html>
  );
}