import type { Metadata } from "next";
import { IBM_Plex_Sans_Thai, IBM_Plex_Sans_Thai_Looped } from "next/font/google";
import "./globals.css";
import FirebaseTokenFetcher from "@/lib/client/client.firebaseTokenFetcher";

import { FirebaseContextProvider } from "@/lib/client/context/firebaseContext";

const plexThai = IBM_Plex_Sans_Thai({
  weight: ["400", "500", "600", "700"],
  variable: "--font-plex-thai",
  subsets: ["latin", "thai"],
});

const plexThaiLooped = IBM_Plex_Sans_Thai_Looped({
  weight: ["400", "500", "600", "700"],
  variable: "--font-plex-thai-looped",
  subsets: ["latin", "thai"],
});

export const metadata: Metadata = {
  title: "SixSeven — ติดตามการขาดเรียน",
  description: "ติดตามการเข้าเรียน โควตาขาดเรียน และตารางเรียนห้องของคุณ ในที่เดียว",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="th"
      className={`${plexThai.variable} ${plexThaiLooped.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col">
        <FirebaseContextProvider>
          <FirebaseTokenFetcher />
          {children}
        </FirebaseContextProvider>
      </body>
    </html>
  );
}
