import type { Metadata } from "next";
import {
  IBM_Plex_Sans_Thai,
  Plus_Jakarta_Sans,
  JetBrains_Mono,
} from "next/font/google";
import "./globals.css";
import FirebaseTokenFetcher from "@/lib/client/client.firebaseTokenFetcher";
import { FirebaseContextProvider } from "@/lib/client/context/firebaseContext";

const ibmPlexThai = IBM_Plex_Sans_Thai({
  variable: "--font-ibm-plex-thai",
  subsets: ["thai", "latin"],
  weight: ["400", "500", "600", "700"],
  display: "swap",
});

const plusJakarta = Plus_Jakarta_Sans({
  variable: "--font-plus-jakarta",
  subsets: ["latin"],
  weight: ["500", "600", "700", "800"],
  display: "swap",
});

const jetbrainsMono = JetBrains_Mono({
  variable: "--font-jetbrains-mono",
  subsets: ["latin"],
  weight: ["400", "500", "600"],
  display: "swap",
});

export const metadata: Metadata = {
  title: "SixSeven — ระบบคำนวณวันลา โรงเรียนเตรียมอุดมศึกษา",
  description:
    "ติดตามการเข้าเรียนรายคาบและคำนวณโควตาวันขาดเรียน 20% สำหรับนักเรียนโรงเรียนเตรียมอุดมศึกษา",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="th"
      className={`${ibmPlexThai.variable} ${plusJakarta.variable} ${jetbrainsMono.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col bg-background text-foreground">
        <FirebaseContextProvider>
          <FirebaseTokenFetcher />
          {children}
        </FirebaseContextProvider>
      </body>
    </html>
  );
}
