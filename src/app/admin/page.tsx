// Admin page — Server Component
// Auth is checked server-side. Only admin/privileged users can access.
// Privileged users see ONLY the timetable editor for their room.
// Admin users see everything.
// Data is fetched server-side so unauthorized users never receive it.

import { redirect } from "next/navigation";
import Link from "next/link";
import { getSessionUser } from "@/lib/server/server.session";
import { getFirestoreDB } from "@/lib/server/server.firebaseInterface";
import TimetableEditor from "./_components/TimetableEditor";
import CalendarEditor from "./_components/CalendarEditor";
import DayOffEditor from "./_components/DayOffEditor";
import UserEditor from "./_components/UserEditor";
import Footer from "@/lib/client/components/Footer";

interface PageProps {
  searchParams: Promise<{ tab?: string }>;
}

export default async function AdminPage({ searchParams }: PageProps) {
  const params = await searchParams;
  const currentTab = params.tab || "timetable";
  const user = await getSessionUser();

  // Not logged in → redirect to login
  if (!user) {
    redirect("/login");
  }

  // Regular users cannot access
  if (user.role !== "admin" && user.role !== "privileged") {
    redirect("/");
  }

  const isAdmin = user.role === "admin";
  const db = getFirestoreDB();

  let allRoomIds: string[] = [];
  let calendarStart = "";
  let calendarEnd = "";
  const dayoffs: Record<string, number> = {};

  try {
    const roomsSnap = await db.collection("rooms").get();
    allRoomIds = roomsSnap.docs.map((d) => d.id);
  } catch (err) {
    console.error("Error fetching rooms:", err);
  }

  if (isAdmin) {
    try {
      const calSnap = await db.collection("calendar").doc("properties").get();
      if (calSnap.exists) {
        const calData = calSnap.data()!;
        calendarStart = calData["start-calendar"] || "";
        calendarEnd = calData["end-calendar"] || "";
      }
    } catch (err) {
      console.error("Error fetching calendar:", err);
    }

    try {
      const dayoffSnap = await db
        .collection("calendar")
        .doc("properties")
        .collection("day-off")
        .get();
      dayoffSnap.docs.forEach((d) => {
        dayoffs[d.id] = d.data()?.bin ?? 0;
      });
    } catch (err) {
      console.error("Error fetching day-offs:", err);
    }
  }

  const tabs = [
    { key: "timetable", label: "ตารางเรียน" },
    { key: "users", label: "จัดการผู้ใช้งาน" },
    { key: "calendar", label: "วันเปิด-ปิด / วันหยุด" },
  ];

  return (
    <div className="min-h-screen bg-background flex flex-col">
      {/* Top Admin Console Bar */}
      <header className="w-full bg-foreground text-white border-b border-white/10">
        <div className="h-[3px] w-full bg-brand-500" />
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-15 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <Link
              href="/"
              className="inline-flex items-center gap-1.5 text-xs font-medium text-white/65 hover:text-white transition-colors shrink-0"
            >
              <span>←</span>
              <span className="hidden sm:inline">หน้าหลัก</span>
            </Link>
            <span className="h-4 w-px bg-white/15 shrink-0" />
            <div className="flex items-center gap-2.5 min-w-0">
              <span className="inline-flex h-7 w-7 items-center justify-center rounded-lg bg-brand-500 text-white font-display font-extrabold text-xs shrink-0">
                67
              </span>
              <h1 className="font-display text-base font-bold tracking-tight truncate">
                Admin Console
              </h1>
              <span
                className={`shrink-0 text-[10px] font-semibold px-2 py-0.5 rounded-md border ${
                  isAdmin
                    ? "bg-brand-500/20 text-brand-200 border-brand-400/30"
                    : "bg-amber-500/20 text-amber-200 border-amber-400/30"
                }`}
              >
                {isAdmin ? "Master Admin" : "Privileged"}
              </span>
            </div>
          </div>

          <div className="text-xs text-white/70 shrink-0 tabular-nums">
            <span className="font-semibold text-white">{user.username}</span>
            <span className="mx-1.5 text-white/30">•</span>
            <span>ห้อง {user.room || "—"}</span>
          </div>
        </div>
      </header>

      {/* Unified Rose-Accented Tab Bar */}
      {isAdmin && (
        <div className="bg-surface/95 backdrop-blur-md border-b border-border sticky top-0 z-20">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <nav className="flex items-center gap-6 overflow-x-auto no-scrollbar">
              {tabs.map((tab) => {
                const isActive = currentTab === tab.key;
                return (
                  <Link
                    key={tab.key}
                    href={`?tab=${tab.key}`}
                    className={`py-3.5 px-0.5 border-b-2 text-sm whitespace-nowrap transition-colors ${
                      isActive
                        ? "border-brand-500 text-brand-700 font-semibold"
                        : "border-transparent text-foreground-muted hover:text-foreground hover:border-border-strong font-medium"
                    }`}
                  >
                    {tab.label}
                  </Link>
                );
              })}
            </nav>
          </div>
        </div>
      )}

      <main className="flex-1 max-w-7xl w-full mx-auto py-8 px-4 sm:px-6 lg:px-8 space-y-6 animate-fade-up">
        {/* === Section: Calendar Dates (admin only) === */}
        {isAdmin && currentTab === "calendar" && (
          <section className="bg-surface rounded-2xl border border-border shadow-[0_1px_4px_rgba(27,23,25,0.04)] overflow-hidden">
            <div className="px-6 py-4 border-b border-border bg-surface-subtle/40 flex items-center justify-between gap-4">
              <div>
                <h2 className="text-base font-bold text-foreground">
                  วันเปิด-ปิดภาคเรียน
                </h2>
                <p className="text-xs text-foreground-subtle mt-0.5">
                  กำหนดขอบเขตช่วงวันที่สำหรับปฏิทินและการคำนวณโควตาทั้งภาคเรียน
                </p>
              </div>
              <span className="text-[11px] font-mono font-medium px-2.5 py-1 rounded-lg bg-surface border border-border text-foreground-muted">
                Term Window
              </span>
            </div>
            <div className="p-6">
              <CalendarEditor
                initialStart={calendarStart}
                initialEnd={calendarEnd}
              />
            </div>
          </section>
        )}

        {/* === Section: Day Off (admin only) === */}
        {isAdmin && currentTab === "calendar" && (
          <section className="bg-surface rounded-2xl border border-border shadow-[0_1px_4px_rgba(27,23,25,0.04)] overflow-hidden">
            <div className="px-6 py-4 border-b border-border bg-surface-subtle/40 flex items-center justify-between gap-4">
              <div>
                <h2 className="text-base font-bold text-foreground">
                  จัดการวันหยุดประจำภาคเรียน
                </h2>
                <p className="text-xs text-foreground-subtle mt-0.5">
                  คลิกวันที่เพื่อสลับเป็นวันหยุด (สีม่วง) แล้วกดบันทึกทีละเดือน
                </p>
              </div>
              <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold px-2.5 py-1 rounded-lg bg-violet-50 border border-violet-200 text-violet-700">
                <span className="h-2 w-2 rounded-full bg-violet-500" />
                วันหยุด
              </span>
            </div>
            <div className="p-6">
              <DayOffEditor
                initialDayoffs={dayoffs}
                calendarStart={calendarStart}
                calendarEnd={calendarEnd}
              />
            </div>
          </section>
        )}

        {/* === Section: User Management (admin only) === */}
        {isAdmin && currentTab === "users" && (
          <section className="bg-surface rounded-2xl border border-border shadow-[0_1px_4px_rgba(27,23,25,0.04)] overflow-hidden">
            <div className="px-6 py-4 border-b border-border bg-surface-subtle/40 flex items-center justify-between gap-4">
              <div>
                <h2 className="text-base font-bold text-foreground">
                  จัดการผู้ใช้งาน
                </h2>
                <p className="text-xs text-foreground-subtle mt-0.5">
                  เพิ่ม แก้ไข ลบ และกำหนดห้องเรียนหรือสิทธิ์การใช้งานของสมาชิก
                </p>
              </div>
              <span className="text-[11px] font-mono font-medium px-2.5 py-1 rounded-lg bg-surface border border-border text-foreground-muted">
                Directory
              </span>
            </div>
            <div className="p-6">
              <UserEditor allRoomIds={allRoomIds} />
            </div>
          </section>
        )}

        {/* === Section: Timetable Editor (admin + privileged) === */}
        {(!isAdmin || currentTab === "timetable") && (
          <section className="bg-surface rounded-2xl border border-border shadow-[0_1px_4px_rgba(27,23,25,0.04)] overflow-hidden">
            <div className="px-6 py-4 border-b border-border bg-surface-subtle/40 flex items-center justify-between gap-4">
              <div>
                <h2 className="text-base font-bold text-foreground">
                  จัดการตารางเรียน
                </h2>
                <p className="text-xs text-foreground-subtle mt-0.5">
                  {isAdmin
                    ? "คลิกที่ช่องคาบเรียนเพื่อเพิ่มหรือแก้ไขรายวิชาของแต่ละห้อง"
                    : `แก้ไขตารางเรียนประจำห้อง ${user.room}`}
                </p>
              </div>
              <span className="text-[11px] font-semibold px-2.5 py-1 rounded-lg bg-brand-50 border border-brand-200/80 text-brand-700">
                {isAdmin ? `${allRoomIds.length} ห้อง` : `ห้อง ${user.room}`}
              </span>
            </div>
            <div className="p-6">
              <TimetableEditor
                roomId={user.room || allRoomIds[0] || "67"}
                allRoomIds={allRoomIds}
                canSwitchRoom={isAdmin}
              />
            </div>
          </section>
        )}
      </main>

      <Footer />
    </div>
  );
}
