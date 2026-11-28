"use client";

import { useState, useEffect } from "react";
import BuildingRoomSelector from "@/lib/client/components/BuildingRoomSelector";
import Calendar from "@/lib/client/components/Calendar";
import AbsenceCalculator from "@/lib/client/components/AbsenceCalculator";
import { Header } from "@/lib/client/components/Components";
import Footer from "@/lib/client/components/Footer";
import { doc, getDoc } from "firebase/firestore";
import { singletonFirestore } from "@/lib/client/singleton/client.firebaseAuth";
import { useFirebaseContext } from "@/lib/client/context/firebaseContext";
import { pullAttendanceFromFirestore } from "@/lib/client/attendanceSync";

function getStoredUsername(): string | null {
  if (typeof window === "undefined") return null;
  try {
    const stored = localStorage.getItem("userData");
    if (!stored) return null;
    const parsed = JSON.parse(stored);
    return parsed?.username ?? null;
  } catch {
    return null;
  }
}

export default function Home() {
  // Detect login state synchronously from localStorage — avoids a flash
  const [loggedInUsername] = useState<string | null>(() => getStoredUsername());

  const [selectedRoom, setSelectedRoom] = useState("67");
  const { isFirebaseReady } = useFirebaseContext();

  // Fetch the user's assigned room only after Firebase auth is ready
  // (Firestore rules: allow read if request.auth.uid == userId)
  useEffect(() => {
    if (!isFirebaseReady || !loggedInUsername) return;

    async function loadUserRoom() {
      try {
        const userDoc = await getDoc(
          doc(singletonFirestore, "users", loggedInUsername!)
        );
        if (userDoc.exists()) {
          const data = userDoc.data();
          if (data?.room) {
            setSelectedRoom(String(data.room));
          }
        }
        await pullAttendanceFromFirestore(loggedInUsername!);
      } catch (e) {
        console.error("Failed to fetch user room:", e);
      }
    }

    loadUserRoom();
  }, [isFirebaseReady, loggedInUsername]);

  const isLoggedIn = loggedInUsername !== null;

  return (
    <div className="min-h-screen bg-background flex flex-col">
      <Header />

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 pt-24 pb-20">
        {/* Workspace Masthead */}
        <section className="flex flex-col md:flex-row md:items-end justify-between gap-4 pb-6 mb-7 border-b border-border">
          <div className="space-y-1.5">
            <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-brand-600">
              Triam Udom Suksa • ระบบติดตามเวลาเรียน 80%
            </p>
            <h1 className="text-2xl sm:text-3xl font-bold text-foreground tracking-tight">
              ปฏิทินเช็กชื่อและโควตาวันลา
            </h1>
            <p className="text-sm text-foreground-muted max-w-2xl">
              คลิกวันที่ในปฏิทินเพื่อสลับสถานะ <span className="font-semibold text-emerald-700">มา</span> / <span className="font-semibold text-rose-600">ขาด</span> หรือกด <span className="font-semibold text-brand-600">ดูคาบ</span> เพื่อบันทึกรายวิชาอย่างละเอียด
            </p>
          </div>

          <div className="w-full md:w-auto shrink-0">
            <BuildingRoomSelector
              value={selectedRoom}
              onChange={(newRoom) => setSelectedRoom(newRoom)}
              disabled={isLoggedIn}
            />
          </div>
        </section>

        {/* Primary Two-Column Workspace: Sticky Calendar + Live Quota Ledger */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 xl:gap-8 items-start">
          <div className="lg:col-span-6 xl:col-span-6 lg:sticky lg:top-22 min-w-0">
            <Calendar roomId={selectedRoom} />
          </div>

          <div className="lg:col-span-6 xl:col-span-6 min-w-0">
            <AbsenceCalculator roomId={selectedRoom} />
          </div>
        </div>
      </main>

      <Footer showLoginWarning />
    </div>
  );
}
