"use client";

import { useState, useEffect } from "react";
import BuildingRoomSelector from "@/lib/client/components/BuildingRoomSelector";
import Calendar from "@/lib/client/components/Calendar";
import AbsenceCalculator from "@/lib/client/components/AbsenceCalculator";
import { Header } from "@/lib/client/components/Components";
import { doc, getDoc } from "firebase/firestore";
import { singletonFirestore } from "@/lib/client/singleton/client.firebaseAuth";
import { useFirebaseContext } from "@/lib/client/context/firebaseContext";
import { pullAttendanceFromFirestore } from "@/lib/client/attendanceSync";
import {
  formatDateKey,
  getAttendanceMap,
  subscribeToAttendance,
} from "@/lib/client/attendanceStorage";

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

function greetingFor(hour: number): string {
  if (hour < 11) return "สวัสดีตอนเช้า";
  if (hour < 16) return "สวัสดีตอนบ่าย";
  if (hour < 19) return "สวัสดีตอนเย็น";
  return "สวัสดีตอนดึก";
}

const SECTIONS = [
  { n: "01", title: "ห้องเรียน", desc: "เลือกห้องที่ต้องการดู" },
  { n: "02", title: "ปฏิทินการเข้าเรียน", desc: "บันทึกและตรวจสอบวันมาเรียน" },
  { n: "03", title: "คำนวณวิชาที่ขาดเรียน", desc: "โควตา และวิชาที่เสี่ยง" },
] as const;

export default function Home() {
  // Read login state and clock only after mount — server and first client
  // render must match, otherwise hydration fails.
  const [loggedInUsername, setLoggedInUsername] = useState<string | null>(null);
  const [now, setNow] = useState<Date | null>(null);

  const [selectedRoom, setSelectedRoom] = useState("67");
  const { isFirebaseReady } = useFirebaseContext();

  // Today's attendance status (day-level check only)
  const [attendanceMap, setAttendanceMap] = useState<Record<string, boolean>>({});

  useEffect(() => {
    setLoggedInUsername(getStoredUsername());
    setNow(new Date());
    setAttendanceMap(getAttendanceMap());
    const unsub = subscribeToAttendance(() => setAttendanceMap(getAttendanceMap()));
    return () => unsub();
  }, []);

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

  const todayKey = now
    ? formatDateKey(now.getFullYear(), now.getMonth() + 1, now.getDate())
    : "";
  const dayOfWeek = now?.getDay() ?? 0;
  const isWeekend = dayOfWeek === 0 || dayOfWeek === 6;
  const todayStatus = !now
    ? { label: "—", tone: "amber" as const }
    : isWeekend
      ? { label: "วันหยุด", tone: "violet" as const }
      : attendanceMap[todayKey] === true
        ? { label: "เข้าเรียนแล้ว", tone: "emerald" as const }
        : { label: "ยังไม่ได้บันทึก", tone: "amber" as const };

  const todayText = now
    ? now.toLocaleDateString("th-TH", {
        weekday: "long",
        year: "numeric",
        month: "long",
        day: "numeric",
      })
    : "";

  const greeting = now ? greetingFor(now.getHours()) : "";

  return (
    <div className="min-h-screen bg-[#f5f4f0]">
      <Header />

      <main className="mx-auto max-w-5xl px-4 sm:px-6 pt-24 sm:pt-28 pb-20 flex flex-col gap-10">
        {/* ── Hero ─────────────────────────────────────────────── */}
        <section className="relative overflow-hidden rounded-3xl bg-stone-900 text-white shadow-lg">
          <div className="p-6 sm:p-10">
            <div className="flex flex-wrap items-center gap-2 text-[11px] font-bold uppercase tracking-[0.18em] text-stone-300">
              <span className="inline-block h-2 w-2 rounded-[3px] bg-pink-500" />
              โรงเรียนเตรียมอุดมศึกษา
              <span className="text-stone-600">/</span>
              <span className="text-stone-400">SixSeven</span>
            </div>

            <h1 className="animate-pageRise mt-5 font-display text-3xl sm:text-[2.75rem] font-extrabold leading-[1.15] tracking-tight">
              {isLoggedIn ? `${greeting}${loggedInUsername ? `, ${loggedInUsername}` : ""}` : "ตารางเรียน"}
              <br />
              <span className="text-pink-400">และวันโดด</span> ในที่เดียว
            </h1>

            <p className="animate-pageRise-delay-1 mt-4 max-w-xl text-sm sm:text-base leading-relaxed text-stone-300">
              {isLoggedIn
                ? "บันทึกการเข้าเรียนวันนี้ ตรวจโควตาขาดเรียน และดูตารางเรียนห้องของคุณ จากหน้าแรกเดียว"
                : "บันทึกการเข้าเรียน ตรวจโควตาขาดเรียน และหาวันโดด ก่อนตัดสินใจลา"}
            </p>

            {/* Stat row */}
            <div className="animate-pageRise-delay-2 mt-8 grid grid-cols-2 gap-px overflow-hidden rounded-2xl border border-stone-700 bg-stone-700">
              <div className="bg-stone-900 px-4 py-4">
                <p className="text-[10px] font-bold uppercase tracking-widest text-stone-400">ห้องเรียน</p>
                <p className="mt-1.5 font-display text-xl font-bold text-white">ห้อง {selectedRoom}</p>
              </div>
              <div className="bg-stone-900 px-4 py-4">
                <p className="text-[10px] font-bold uppercase tracking-widest text-stone-400">วันนี้</p>
                <p className="mt-1.5 text-sm font-semibold leading-snug text-stone-100">{todayText}</p>
              </div>
              <div className="bg-stone-900 px-4 py-4">
                <p className="text-[10px] font-bold uppercase tracking-widest text-stone-400">สถานะวันนี้</p>
                <p
                  className={`mt-1.5 inline-flex items-center gap-1.5 text-sm font-bold ${
                    todayStatus.tone === "emerald"
                      ? "text-emerald-400"
                      : todayStatus.tone === "violet"
                        ? "text-violet-400"
                        : "text-amber-400"
                  }`}
                >
                  <span
                    className={`h-2 w-2 rounded-full ${
                      todayStatus.tone === "emerald"
                        ? "bg-emerald-400"
                        : todayStatus.tone === "violet"
                          ? "bg-violet-400"
                          : "bg-amber-400"
                    }`}
                  />
                  {todayStatus.label}
                </p>
              </div>
              <div className="bg-stone-900 px-4 py-4">
                <p className="text-[10px] font-bold uppercase tracking-widest text-stone-400">ภาคเรียน</p>
                <p className="mt-1.5 font-display text-xl font-bold text-white">
                  {now ? now.toLocaleDateString("th-TH", { month: "short" }) : "—"}
                  <span className="ml-1 text-xs font-semibold text-stone-400">
                    {now ? now.getFullYear() + 543 : ""}
                  </span>
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* ── Section 01: Room selector ────────────────────────── */}
        <section aria-labelledby="section-room" className="flex flex-col gap-3">
          <SectionHeading n={SECTIONS[0].n} title={SECTIONS[0].title} desc={SECTIONS[0].desc} id="section-room" />
          <BuildingRoomSelector
            value={selectedRoom}
            onChange={(newRoom) => setSelectedRoom(newRoom)}
            disabled={isLoggedIn}
          />
        </section>

        {/* ── Section 02: Calendar ─────────────────────────────── */}
        <section aria-labelledby="section-calendar" className="flex flex-col gap-3">
          <SectionHeading n={SECTIONS[1].n} title={SECTIONS[1].title} desc={SECTIONS[1].desc} id="section-calendar" />
          <Calendar roomId={selectedRoom} />
        </section>

        {/* ── Section 03: Absence calculator ───────────────────── */}
        <section aria-labelledby="section-calc" className="flex flex-col gap-3">
          <SectionHeading n={SECTIONS[2].n} title={SECTIONS[2].title} desc={SECTIONS[2].desc} id="section-calc" />
          <AbsenceCalculator roomId={selectedRoom} />
        </section>

        <footer className="mt-4 border-t border-stone-200 pt-6 text-center text-xs text-stone-400">
          SixSeven · ติดตามวันมาเรียน ไม่ใช่แค่เก็บคะแนน
        </footer>
      </main>
    </div>
  );
}

function SectionHeading({
  n,
  title,
  desc,
  id,
}: {
  n: string;
  title: string;
  desc: string;
  id: string;
}) {
  return (
    <div className="flex items-end justify-between gap-4 px-1">
      <div className="flex items-baseline gap-3">
        <span className="font-display text-sm font-bold text-stone-400">{n}</span>
        <div>
          <h2 id={id} className="font-display text-xl sm:text-2xl font-bold text-stone-900 leading-tight">
            {title}
          </h2>
          <p className="text-xs text-stone-500 mt-0.5">{desc}</p>
        </div>
      </div>
      <span className="hidden sm:block h-px flex-1 bg-stone-200 mb-2 max-w-24" />
    </div>
  );
}
