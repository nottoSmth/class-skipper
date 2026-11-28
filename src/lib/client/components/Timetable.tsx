"use client";

import React, { useState, useEffect, useMemo } from "react";
import { collection, getDocs, doc, getDoc } from "firebase/firestore";
import { singletonFirestorePublic } from "@/lib/client/singleton/client.firebasePublic";
import {
  formatDateKey,
  getPeriodKey,
  getAttendanceMap,
  saveAttendanceMap,
  subscribeToAttendance,
  parseCalendarPropertyDateKey,
} from "@/lib/client/attendanceStorage";
import { pushAttendanceMonth } from "@/lib/client/attendanceSync";
import { FaCheck, FaTimes } from "react-icons/fa";

interface PeriodData {
  subject: string;
  id?: string;
  teacher?: string;
}

interface TimetableData {
  [day: string]: {
    [periodIndex: number]: PeriodData;
  };
}

interface ColumnConfig {
  type: "period" | "break";
  label: string;
  shortLabel: string;
  time: string;
  periodIndex?: number;
  durationMinutes: number;
}

const COLUMNS: ColumnConfig[] = [
  { type: "period", label: "คาบ 1", shortLabel: "P1", time: "07:50–08:40", periodIndex: 1, durationMinutes: 50 },
  { type: "period", label: "คาบ 2", shortLabel: "P2", time: "08:40–09:30", periodIndex: 2, durationMinutes: 50 },
  { type: "break", label: "พัก", shortLabel: "Break", time: "09:30–09:40", durationMinutes: 10 },
  { type: "period", label: "คาบ 3", shortLabel: "P3", time: "09:40–10:30", periodIndex: 3, durationMinutes: 50 },
  { type: "period", label: "คาบ 4", shortLabel: "P4", time: "10:30–11:20", periodIndex: 4, durationMinutes: 50 },
  { type: "break", label: "พักเที่ยง", shortLabel: "Lunch", time: "11:20–12:20", durationMinutes: 60 },
  { type: "period", label: "คาบ 5", shortLabel: "P5", time: "12:20–13:10", periodIndex: 5, durationMinutes: 50 },
  { type: "period", label: "คาบ 6", shortLabel: "P6", time: "13:10–14:00", periodIndex: 6, durationMinutes: 50 },
  { type: "break", label: "พัก", shortLabel: "Break", time: "14:00–14:10", durationMinutes: 10 },
  { type: "period", label: "คาบ 7", shortLabel: "P7", time: "14:10–15:00", periodIndex: 7, durationMinutes: 50 },
  { type: "period", label: "คาบ 8", shortLabel: "P8", time: "15:00–15:50", periodIndex: 8, durationMinutes: 50 },
];

const DAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday"];
const THAI_DAYS = ["จันทร์", "อังคาร", "พุธ", "พฤหัสบดี", "ศุกร์"];
const THAI_MONTH_SHORT = [
  "ม.ค.", "ก.พ.", "มี.ค.", "เม.ย.", "พ.ค.", "มิ.ย.",
  "ก.ค.", "ส.ค.", "ก.ย.", "ต.ค.", "พ.ย.", "ธ.ค.",
];

export interface WeekDayInfo {
  year: number;
  month: number;
  day: number;
  dateKey: string;
  dayOfWeek: number; // 1 = Monday ... 5 = Friday
}

interface TimetableProps {
  roomId?: string;
  weekDays?: WeekDayInfo[];
  weekLabel?: string;
  calendarStartKey?: string;
  calendarEndKey?: string;
}

function getDefaultWeekDays(): WeekDayInfo[] {
  const d = new Date();
  const dow = d.getDay();
  const diffToMonday = dow === 0 ? -6 : 1 - dow;
  const monday = new Date(d);
  monday.setDate(d.getDate() + diffToMonday);

  const days: WeekDayInfo[] = [];
  for (let i = 0; i < 5; i++) {
    const cur = new Date(monday);
    cur.setDate(monday.getDate() + i);
    days.push({
      year: cur.getFullYear(),
      month: cur.getMonth() + 1,
      day: cur.getDate(),
      dateKey: formatDateKey(cur.getFullYear(), cur.getMonth() + 1, cur.getDate()),
      dayOfWeek: i + 1,
    });
  }
  return days;
}

export default function Timetable({
  roomId = "67",
  weekDays,
  calendarStartKey,
  calendarEndKey,
}: TimetableProps) {
  const [timetableData, setTimetableData] = useState<TimetableData>({});
  const [loading, setLoading] = useState(true);
  const [attendanceMap, setAttendanceMap] = useState<Record<string, boolean>>({});
  const [calStart, setCalStart] = useState<string>(calendarStartKey || "");
  const [calEnd, setCalEnd] = useState<string>(calendarEndKey || "");

  useEffect(() => {
    if (calendarStartKey) setCalStart(calendarStartKey);
    if (calendarEndKey) setCalEnd(calendarEndKey);
  }, [calendarStartKey, calendarEndKey]);

  useEffect(() => {
    if (calendarStartKey && calendarEndKey) return;
    async function fetchCalendarProps() {
      try {
        const snap = await getDoc(
          doc(singletonFirestorePublic, "calendar", "properties")
        );
        if (snap.exists()) {
          const d = snap.data();
          if (!calendarStartKey && d["start-calendar"]) {
            setCalStart(parseCalendarPropertyDateKey(d["start-calendar"], ""));
          }
          if (!calendarEndKey && d["end-calendar"]) {
            setCalEnd(parseCalendarPropertyDateKey(d["end-calendar"], "", true));
          }
        }
      } catch (err) {
        console.error("Error fetching calendar properties in Timetable:", err);
      }
    }
    fetchCalendarProps();
  }, [calendarStartKey, calendarEndKey]);

  const activeWeekDays = useMemo(() => {
    return weekDays && weekDays.length === 5 ? weekDays : getDefaultWeekDays();
  }, [weekDays]);

  const todayKey = useMemo(() => {
    const today = new Date();
    return formatDateKey(today.getFullYear(), today.getMonth() + 1, today.getDate());
  }, []);

  useEffect(() => {
    setAttendanceMap(getAttendanceMap());
    const unsub = subscribeToAttendance(() => {
      setAttendanceMap(getAttendanceMap());
    });
    return () => unsub();
  }, []);

  useEffect(() => {
    async function fetchTimetable() {
      setLoading(true);
      const newData: TimetableData = {};

      try {
        const fetchPromises = DAYS.map(async (dayName, index) => {
          const dayId = index + 1;
          newData[dayName] = {};

          const classRef = collection(
            singletonFirestorePublic,
            `rooms/${roomId}/table/${dayId}/class`
          );

          const snapshot = await getDocs(classRef);
          snapshot.forEach((doc) => {
            const periodData = doc.data();
            const periodId = parseInt(doc.id, 10);

            if (periodId >= 1 && periodId <= 8) {
              newData[dayName][periodId] = {
                subject: periodData.subject,
                id: periodData.id,
                teacher: periodData.teacher,
              };
            }
          });
        });

        await Promise.all(fetchPromises);
      } catch (error) {
        console.error("Error fetching timetable data:", error);
      } finally {
        setTimetableData(newData);
        setLoading(false);
      }
    }

    fetchTimetable();
  }, [roomId]);

  const togglePeriod = (dateKey: string, periodIndex: number) => {
    if (calStart && dateKey < calStart) return;
    if (calEnd && dateKey > calEnd) return;
    if (dateKey > todayKey) return;

    const pKey = getPeriodKey(dateKey, periodIndex);

    let currentAttended = false;
    if (attendanceMap[pKey] !== undefined) {
      currentAttended = attendanceMap[pKey];
    } else if (attendanceMap[dateKey] !== undefined) {
      currentAttended = attendanceMap[dateKey];
    } else {
      currentAttended = false;
    }

    const nextAttended = !currentAttended;
    const nextMap = { ...attendanceMap, [pKey]: nextAttended };

    setAttendanceMap(nextMap);
    saveAttendanceMap(nextMap);

    try {
      const stored = localStorage.getItem("userData");
      const username = stored ? JSON.parse(stored)?.username : null;
      if (username) {
        pushAttendanceMonth(username, dateKey.substring(0, 7));
      }
    } catch (e) {
      console.error(e);
    }
  };

  const setAllDayPeriods = (dayInfo: WeekDayInfo, attended: boolean) => {
    if (calStart && dayInfo.dateKey < calStart) return;
    if (calEnd && dayInfo.dateKey > calEnd) return;
    if (dayInfo.dateKey > todayKey) return;

    const dayName = DAYS[dayInfo.dayOfWeek - 1];
    const periods = timetableData[dayName];
    const nextMap = { ...attendanceMap, [dayInfo.dateKey]: attended };

    if (periods) {
      Object.keys(periods).forEach((pId) => {
        const pKey = getPeriodKey(dayInfo.dateKey, parseInt(pId, 10));
        nextMap[pKey] = attended;
      });
    }

    setAttendanceMap(nextMap);
    saveAttendanceMap(nextMap);

    try {
      const stored = localStorage.getItem("userData");
      const username = stored ? JSON.parse(stored)?.username : null;
      if (username) {
        pushAttendanceMonth(username, dayInfo.dateKey.substring(0, 7));
      }
    } catch (e) {
      console.error(e);
    }
  };

  if (loading) {
    return (
      <div className="py-12 flex flex-col items-center justify-center gap-3 text-sm text-foreground-subtle">
        <div className="h-6 w-6 rounded-full border-2 border-brand-200 border-t-brand-500 animate-spin" />
        <span>กำลังโหลดตารางเรียนห้อง {roomId}...</span>
      </div>
    );
  }

  return (
    <div className="w-full flex flex-col gap-3">
      <div className="w-full overflow-x-auto pb-1">
        <div
          className="grid gap-1.5 min-w-[980px]"
          style={{
            gridTemplateColumns:
              "114px minmax(92px,1fr) minmax(92px,1fr) 44px minmax(92px,1fr) minmax(92px,1fr) 52px minmax(92px,1fr) minmax(92px,1fr) 44px minmax(92px,1fr) minmax(92px,1fr)",
          }}
        >
          {/* Corner Header */}
          <div className="bg-surface text-foreground-subtle font-semibold rounded-xl p-2.5 text-[11px] border border-border flex items-center justify-center">
            วัน / คาบ
          </div>

          {/* Column Headers */}
          {COLUMNS.map((col, idx) => (
            <div
              key={idx}
              title={col.time}
              className={`px-1.5 py-2 rounded-xl text-center flex flex-col justify-center items-center border ${
                col.type === "break"
                  ? "bg-surface-subtle/60 border-border/60 text-foreground-subtle"
                  : "bg-surface border-border text-foreground"
              }`}
            >
              <span className="text-xs font-bold leading-tight whitespace-nowrap">
                {col.label}
              </span>
              <span className="text-[10px] font-mono text-foreground-subtle mt-0.5 tabular-nums whitespace-nowrap">
                {col.type === "break" ? `${col.durationMinutes}m` : col.time}
              </span>
            </div>
          ))}

          {/* Grid Body */}
          {activeWeekDays.map((dayInfo, dayIdx) => {
            const dayName = DAYS[dayInfo.dayOfWeek - 1];
            const thaiDayName = THAI_DAYS[dayInfo.dayOfWeek - 1];
            const isTodayRow = dayInfo.dateKey === todayKey;
            const isWithinRange =
              (!calStart || dayInfo.dateKey >= calStart) &&
              (!calEnd || dayInfo.dateKey <= calEnd);
            const isFutureRow = dayInfo.dateKey > todayKey || !isWithinRange;

            const dayPeriods = timetableData[dayName]
              ? Object.keys(timetableData[dayName]).map((p) => parseInt(p, 10))
              : [];

            let daySurfaceClass = "bg-surface border-border text-foreground";
            let statusBadgeClass = "bg-surface-subtle text-foreground-subtle";
            let dayStatusLabel: string | null = null;

            if (isFutureRow) {
              daySurfaceClass = "bg-surface-subtle/60 border-border/70 text-foreground-subtle";
              statusBadgeClass = "bg-surface text-foreground-subtle border border-border";
              dayStatusLabel = "ยังไม่ถึง";
            } else if (dayPeriods.length === 0) {
              daySurfaceClass = "bg-surface border-border text-foreground-muted";
              statusBadgeClass = "bg-surface-subtle text-foreground-subtle";
              dayStatusLabel = "ไม่มีเรียน";
            } else {
              let attendedCount = 0;
              for (const p of dayPeriods) {
                const pKey = getPeriodKey(dayInfo.dateKey, p);
                if (attendanceMap[pKey] === true) {
                  attendedCount++;
                } else if (
                  attendanceMap[pKey] === undefined &&
                  attendanceMap[dayInfo.dateKey] === true
                ) {
                  attendedCount++;
                }
              }

              if (attendedCount === dayPeriods.length) {
                daySurfaceClass = "bg-emerald-50 border-emerald-200 text-emerald-950";
                statusBadgeClass = "bg-emerald-500 text-white";
                dayStatusLabel = "มาครบ";
              } else if (attendedCount === 0) {
                daySurfaceClass = "bg-rose-50 border-rose-200 text-rose-950";
                statusBadgeClass = "bg-rose-500 text-white";
                dayStatusLabel = "ขาดทั้งวัน";
              } else {
                daySurfaceClass = "bg-amber-50 border-amber-200 text-amber-950";
                statusBadgeClass = "bg-amber-500 text-white";
                dayStatusLabel = `มา ${attendedCount}/${dayPeriods.length}`;
              }
            }

            const todayRowRing = isTodayRow
              ? "ring-2 ring-brand-500 ring-offset-1 ring-offset-background z-10"
              : "";

            return (
              <React.Fragment key={dayInfo.dateKey}>
                {/* Day Header Cell */}
                <div
                  className={`p-2.5 rounded-xl border flex flex-col justify-between gap-2 transition-colors ${daySurfaceClass} ${todayRowRing}`}
                >
                  <div className="flex flex-col items-start gap-1">
                    <div className="flex items-center justify-between w-full gap-1">
                      <span className="text-xs font-bold leading-tight">
                        {thaiDayName}
                      </span>
                      {isTodayRow && (
                        <span className="text-[9px] font-bold px-1.5 py-0.5 rounded bg-brand-500 text-white leading-none">
                          วันนี้
                        </span>
                      )}
                    </div>
                    <span className="text-[11px] font-medium opacity-75 tabular-nums leading-none">
                      {dayInfo.day} {THAI_MONTH_SHORT[dayInfo.month - 1]}
                    </span>
                    {dayStatusLabel && (
                      <span
                        className={`mt-0.5 text-[10px] font-semibold px-1.5 py-0.5 rounded leading-none tabular-nums ${statusBadgeClass}`}
                      >
                        {dayStatusLabel}
                      </span>
                    )}
                  </div>

                  {!isFutureRow && dayPeriods.length > 0 && (
                    <div className="grid grid-cols-2 gap-1 w-full pt-1 border-t border-current/10">
                      <button
                        type="button"
                        onClick={() => setAllDayPeriods(dayInfo, true)}
                        className="py-1 rounded-md text-[10px] font-semibold flex items-center justify-center gap-1 cursor-pointer transition-colors bg-surface/90 hover:bg-emerald-600 text-emerald-700 hover:text-white border border-emerald-200"
                        title="เช็กมาเรียนทุกคาบในวันนี้"
                      >
                        <FaCheck size={8} /> มา
                      </button>
                      <button
                        type="button"
                        onClick={() => setAllDayPeriods(dayInfo, false)}
                        className="py-1 rounded-md text-[10px] font-semibold flex items-center justify-center gap-1 cursor-pointer transition-colors bg-surface/90 hover:bg-rose-600 text-rose-700 hover:text-white border border-rose-200"
                        title="เช็กขาดเรียนทุกคาบในวันนี้"
                      >
                        <FaTimes size={8} /> ขาด
                      </button>
                    </div>
                  )}
                </div>

                {/* Period & Break Cells */}
                {COLUMNS.map((col, colIdx) => {
                  if (col.type === "break") {
                    if (dayIdx !== 0) return null;
                    return (
                      <div
                        key={`break-${colIdx}`}
                        className="bg-surface-subtle/60 border border-dashed border-border rounded-xl flex flex-col items-center justify-center p-1 text-center"
                        style={{ gridRow: `span ${activeWeekDays.length}` }}
                      >
                        <span className="text-[10px] font-bold text-foreground-subtle [writing-mode:vertical-rl] rotate-180 tracking-wider">
                          {col.label}
                        </span>
                        <span className="text-[9px] font-mono text-foreground-subtle/75 mt-2 tabular-nums">
                          {col.durationMinutes}m
                        </span>
                      </div>
                    );
                  }

                  const classInfo = timetableData[dayName]?.[col.periodIndex!];
                  if (!classInfo) {
                    return (
                      <div
                        key={`period-${dayInfo.dateKey}-${colIdx}`}
                        className="p-2 text-[11px] bg-surface/50 text-foreground-subtle/50 rounded-xl border border-dashed border-border/70 flex items-center justify-center min-h-[78px]"
                      >
                        คาบว่าง
                      </div>
                    );
                  }

                  const pKey = getPeriodKey(dayInfo.dateKey, col.periodIndex!);

                  let isAttended = false;
                  let isDecided = false;

                  if (!isWithinRange) {
                    isAttended = false;
                    isDecided = false;
                  } else if (attendanceMap[pKey] !== undefined) {
                    isAttended = attendanceMap[pKey];
                    isDecided = true;
                  } else if (attendanceMap[dayInfo.dateKey] !== undefined) {
                    isAttended = attendanceMap[dayInfo.dateKey];
                    isDecided = true;
                  } else if (!isFutureRow) {
                    isAttended = false;
                    isDecided = true;
                  }

                  const canToggle = isWithinRange && !isFutureRow;

                  let cellClass: string;
                  let badgeClass: string;
                  let badgeLabel: string;

                  if (!isWithinRange || (isFutureRow && !isDecided)) {
                    cellClass =
                      "bg-surface-subtle/70 border-border text-foreground-subtle cursor-default";
                    badgeClass = "bg-surface text-foreground-subtle border border-border";
                    badgeLabel = !isWithinRange ? "นอกเทอม" : "ยังไม่ถึง";
                  } else if (isAttended) {
                    cellClass =
                      "bg-emerald-50 hover:bg-emerald-100/90 border-emerald-200 text-emerald-950 cursor-pointer active:scale-[0.98]";
                    badgeClass = "bg-emerald-600 text-white";
                    badgeLabel = "มา";
                  } else {
                    cellClass =
                      "bg-rose-50 hover:bg-rose-100/90 border-rose-200 text-rose-950 cursor-pointer active:scale-[0.98]";
                    badgeClass = "bg-rose-600 text-white";
                    badgeLabel = "ขาด";
                  }

                  return (
                    <button
                      type="button"
                      key={`period-${dayInfo.dateKey}-${colIdx}`}
                      disabled={!canToggle}
                      onClick={() => canToggle && togglePeriod(dayInfo.dateKey, col.periodIndex!)}
                      className={`p-2.5 text-left rounded-xl border flex flex-col justify-between gap-2 transition-all min-h-[78px] ${cellClass} ${
                        isTodayRow ? "ring-1 ring-brand-300/70" : ""
                      }`}
                      title={
                        !isWithinRange
                          ? "อยู่นอกช่วงเวลาภาคเรียน"
                          : isFutureRow
                            ? "วันที่ยังมาไม่ถึง"
                            : isAttended
                              ? "มาเรียน (คลิกเพื่อเปลี่ยนเป็นขาด)"
                              : "ขาดเรียน (คลิกเพื่อเปลี่ยนเป็นมา)"
                      }
                    >
                      <div className="space-y-0.5 w-full">
                        <span className="text-xs font-bold leading-snug line-clamp-2 block">
                          {classInfo.subject}
                        </span>
                        {classInfo.id && (
                          <span className="text-[10px] font-mono opacity-75 block">
                            {classInfo.id}
                          </span>
                        )}
                      </div>

                      <div className="flex items-center justify-between gap-1 w-full">
                        <span className="text-[10px] opacity-70 truncate max-w-[68%]">
                          {classInfo.teacher || ""}
                        </span>
                        <span
                          className={`shrink-0 text-[9px] font-bold px-1.5 py-0.5 rounded leading-none ${badgeClass}`}
                        >
                          {badgeLabel}
                        </span>
                      </div>
                    </button>
                  );
                })}
              </React.Fragment>
            );
          })}
        </div>
      </div>
    </div>
  );
}
