"use client";

import React, { useState, useEffect, useRef, useMemo } from "react";
import { createPortal } from "react-dom";
import { FaAngleLeft, FaAngleRight, FaCalendarDay } from "react-icons/fa";
import { singletonFirestorePublic } from "@/lib/client/singleton/client.firebasePublic";
import { doc, getDoc, collection, getDocs } from "firebase/firestore";
import Timetable, { WeekDayInfo } from "@/lib/client/components/Timetable";
import {
  formatDateKey,
  getPeriodKey,
  getAttendanceMap,
  saveAttendanceMap,
  subscribeToAttendance,
  getDayAttendanceStatus,
  DayStatus,
  parseCalendarPropertyDate,
  parseCalendarPropertyDateKey,
} from "@/lib/client/attendanceStorage";
import { pushAttendanceMonth } from "@/lib/client/attendanceSync";

const MONTH_NAMES = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
];

const DAY_LABELS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const THAI_MONTH_SHORT = [
  "ม.ค.", "ก.พ.", "มี.ค.", "เม.ย.", "พ.ค.", "มิ.ย.",
  "ก.ค.", "ส.ค.", "ก.ย.", "ต.ค.", "พ.ย.", "ธ.ค.",
];

export type Day = {
  day: number;
  month: number;
  year: number;
};

export type DayData = {
  day: Day;
  isDayOff: boolean;
  isAttened: boolean;
  isHaveNote: boolean;
};

export function isSameDay(d1: Day, d2: Day): boolean {
  return d1.year === d2.year && d1.month === d2.month && d1.day === d2.day;
}

interface CalendarCell {
  dateNumber: number;
  year: number;
  month: number;
  day: number;
  dateKey: string;
  isInThisMonth: boolean;
  dayOfWeek: number; // 0 = Sun ... 6 = Sat
}

interface CalendarProps {
  roomId?: string;
}

export default function Calendar({ roomId = "67" }: CalendarProps) {
  const [attendanceMap, setAttendanceMap] = useState<Record<string, boolean>>({});
  const [dayOffCache, setDayOffCache] = useState<Record<string, boolean[]>>({});
  const [scheduledPeriodsByDay, setScheduledPeriodsByDay] = useState<Record<number, number[]>>({});
  const [nowMonth, setNowMonth] = useState<Day>({ day: 0, month: 0, year: 0 });
  const [allMonths, setAllMonths] = useState<Day[]>([]);
  const [calendarStartKey, setCalendarStartKey] = useState<string>("");
  const [calendarEndKey, setCalendarEndKey] = useState<string>("");

  // Modal State for isolated weekly timetable
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [selectedWeek, setSelectedWeek] = useState<{
    label: string;
    days: WeekDayInfo[];
  } | null>(null);

  const scrollRef = useRef<HTMLDivElement>(null);
  const monthRefs = useRef<(HTMLDivElement | null)[]>([]);
  const hasAutoScrolled = useRef(false);

  // Today reference
  const today = useMemo(() => new Date(), []);
  const currentYear = today.getFullYear();
  const currentMonth = today.getMonth() + 1;
  const currentDayNum = today.getDate();
  const todayKey = useMemo(() => {
    return formatDateKey(currentYear, currentMonth, currentDayNum);
  }, [currentYear, currentMonth, currentDayNum]);

  // 1. Lock body scroll and listen for Escape when modal is open
  useEffect(() => {
    if (!isModalOpen) {
      document.body.style.overflow = "";
      return;
    }
    document.body.style.overflow = "hidden";
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setIsModalOpen(false);
    };
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.body.style.overflow = "";
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [isModalOpen]);

  // 2. Load and subscribe to shared attendance state
  useEffect(() => {
    setAttendanceMap(getAttendanceMap());
    const unsub = subscribeToAttendance(() => {
      setAttendanceMap(getAttendanceMap());
    });
    return () => unsub();
  }, []);

  // 3. Fetch scheduled periods for the room to evaluate days' completion
  useEffect(() => {
    async function fetchScheduledPeriods() {
      try {
        const periodMap: Record<number, number[]> = { 1: [], 2: [], 3: [], 4: [], 5: [] };
        for (let dayId = 1; dayId <= 5; dayId++) {
          const classRef = collection(
            singletonFirestorePublic,
            `rooms/${roomId}/table/${dayId}/class`
          );
          const snap = await getDocs(classRef);
          snap.forEach((docSnap) => {
            const pId = parseInt(docSnap.id, 10);
            if (!isNaN(pId)) {
              periodMap[dayId].push(pId);
            }
          });
        }
        setScheduledPeriodsByDay(periodMap);
      } catch (err) {
        console.error("Error fetching room schedule:", err);
      }
    }
    fetchScheduledPeriods();
  }, [roomId]);

  // 4. Fetch calendar range (start/end months)
  useEffect(() => {
    async function fetchCalendarRange() {
      try {
        const snap = await getDoc(
          doc(singletonFirestorePublic, "calendar", "properties")
        );

        if (!snap.exists()) return;

        const data = snap.data();
        const startKey = parseCalendarPropertyDateKey(data["start-calendar"], "");
        const endKey = parseCalendarPropertyDateKey(data["end-calendar"], "", true);
        if (startKey) setCalendarStartKey(startKey);
        if (endKey) setCalendarEndKey(endKey);

        const startDate = parseCalendarPropertyDate(data["start-calendar"], new Date());
        const endDate = parseCalendarPropertyDate(data["end-calendar"], new Date(), true);

        const startCalendar: Day = {
          year: startDate.getFullYear(),
          month: startDate.getMonth() + 1,
          day: startDate.getDate(),
        };

        const endCalendar: Day = {
          year: endDate.getFullYear(),
          month: endDate.getMonth() + 1,
          day: endDate.getDate(),
        };

        const result: Day[] = [];
        let y = startCalendar.year;
        let m = startCalendar.month;
        while (y < endCalendar.year || (y === endCalendar.year && m <= endCalendar.month)) {
          result.push({ year: y, month: m, day: 1 });
          m++;
          if (m > 12) {
            m = 1;
            y++;
          }
        }
        setAllMonths(result);
      } catch (err) {
        console.error("Error fetching calendar range:", err);
      }
    }
    fetchCalendarRange();
  }, []);

  // 5. On page reload, auto-scroll to current month
  useEffect(() => {
    if (allMonths.length === 0 || hasAutoScrolled.current) return;

    const targetIdx = allMonths.findIndex(
      (m) => m.year === currentYear && m.month === currentMonth
    );

    const idx = targetIdx !== -1 ? targetIdx : 0;
    const targetMonth = allMonths[idx];

    setNowMonth({
      year: targetMonth.year,
      month: targetMonth.month,
      day: currentDayNum,
    });

    const timer = setTimeout(() => {
      const el = monthRefs.current[idx];
      if (el && scrollRef.current) {
        el.scrollIntoView({ behavior: "instant", inline: "center", block: "nearest" });
        hasAutoScrolled.current = true;
      }
    }, 50);

    return () => clearTimeout(timer);
  }, [allMonths, currentYear, currentMonth, currentDayNum]);

  // 6. Fetch day-offs for visible month
  useEffect(() => {
    if (!nowMonth.year || !nowMonth.month) return;

    const monthKey = `${nowMonth.year}-${String(nowMonth.month).padStart(2, "0")}`;
    if (dayOffCache[monthKey]) return;

    async function fetchDayOff(key: string) {
      try {
        const ref = doc(
          singletonFirestorePublic,
          "calendar",
          "properties",
          "day-off",
          key
        );
        const snap = await getDoc(ref);

        if (!snap.exists()) {
          setDayOffCache((prev) => ({ ...prev, [key]: new Array(31).fill(false) }));
          return;
        }

        const data = snap.data();
        const binNumber = data?.bin ?? 0;
        const bin: boolean[] = Array.from(
          { length: 31 },
          (_, i) => ((binNumber >> i) & 1) === 1
        );
        setDayOffCache((prev) => ({ ...prev, [key]: bin }));
      } catch (err) {
        console.error("Error fetching day-off:", err);
      }
    }

    fetchDayOff(monthKey);
  }, [nowMonth, dayOffCache]);

  // 7. Month carousel intersection observer
  useEffect(() => {
    if (allMonths.length === 0) return;

    const observers: IntersectionObserver[] = [];

    monthRefs.current.forEach((el, idx) => {
      if (!el) return;
      const obs = new IntersectionObserver(
        ([entry]) => {
          if (entry.isIntersecting) {
            const { year, month } = allMonths[idx];
            setNowMonth((prev) => ({ year, month, day: prev.day || 1 }));
          }
        },
        {
          root: scrollRef.current,
          threshold: 0.5,
        }
      );
      obs.observe(el);
      observers.push(obs);
    });

    return () => observers.forEach((obs) => obs.disconnect());
  }, [allMonths]);

  const activeMonthIndex = useMemo(() => {
    return allMonths.findIndex(
      (m) => m.year === nowMonth.year && m.month === nowMonth.month
    );
  }, [allMonths, nowMonth]);

  // Carousel scroll helpers
  const scroll = (dir: number) => {
    if (!scrollRef.current) return;
    scrollRef.current.scrollBy({
      left: dir * scrollRef.current.clientWidth,
      behavior: "smooth",
    });
  };

  const scrollToCurrentMonth = () => {
    const targetIdx = allMonths.findIndex(
      (m) => m.year === currentYear && m.month === currentMonth
    );
    if (targetIdx !== -1 && monthRefs.current[targetIdx]) {
      monthRefs.current[targetIdx]?.scrollIntoView({
        behavior: "smooth",
        inline: "center",
        block: "nearest",
      });
    }
  };

  // Open weekly isolated timetable modal
  const handleViewWeek = (weekCells: CalendarCell[]) => {
    const schoolDays: WeekDayInfo[] = weekCells.slice(1, 6).map((c) => ({
      year: c.year,
      month: c.month,
      day: c.day,
      dateKey: c.dateKey,
      dayOfWeek: c.dayOfWeek,
    }));

    const firstDay = schoolDays[0];
    const lastDay = schoolDays[schoolDays.length - 1];
    const weekLabel = `สัปดาห์ที่ ${firstDay.day} ${THAI_MONTH_SHORT[firstDay.month - 1]} – ${lastDay.day} ${THAI_MONTH_SHORT[lastDay.month - 1]} ${lastDay.year}`;

    setSelectedWeek({
      label: weekLabel,
      days: schoolDays,
    });
    setIsModalOpen(true);
  };

  // Click on a past/today school day: only 2 states (มา <-> ขาด)
  const handleDayClick = (cell: CalendarCell) => {
    if (calendarStartKey && cell.dateKey < calendarStartKey) return;
    if (calendarEndKey && cell.dateKey > calendarEndKey) return;
    if (cell.dateKey > todayKey) return;
    if (cell.dayOfWeek === 0 || cell.dayOfWeek === 6) return;

    const monthKey = `${cell.year}-${String(cell.month).padStart(2, "0")}`;
    if (dayOffCache[monthKey]?.[cell.day - 1]) return;

    const scheduled = scheduledPeriodsByDay[cell.dayOfWeek] || [];
    const currentStatus = getDayAttendanceStatus(
      cell.dateKey,
      cell.dayOfWeek,
      scheduled,
      attendanceMap,
      false,
      todayKey,
      calendarStartKey,
      calendarEndKey
    );

    const willBeAttended = currentStatus !== "attended";

    const nextMap = { ...attendanceMap, [cell.dateKey]: willBeAttended };
    scheduled.forEach((p) => {
      const pKey = getPeriodKey(cell.dateKey, p);
      nextMap[pKey] = willBeAttended;
    });

    setAttendanceMap(nextMap);
    saveAttendanceMap(nextMap);

    try {
      const stored = localStorage.getItem("userData");
      const username = stored ? JSON.parse(stored)?.username : null;
      if (username) {
        pushAttendanceMonth(username, cell.dateKey.substring(0, 7));
      }
    } catch (e) {
      console.error(e);
    }
  };

  const canScrollPrev = activeMonthIndex > 0;
  const canScrollNext =
    activeMonthIndex !== -1 && activeMonthIndex < allMonths.length - 1;

  return (
    <div className="w-full flex flex-col gap-3">
      {/* Calendar Surface Container */}
      <div className="w-full bg-surface rounded-2xl border border-border shadow-[0_1px_4px_rgba(27,23,25,0.04)] overflow-hidden">
        {/* Integrated Controls Header */}
        <div className="px-4 sm:px-5 pt-4 pb-3 border-b border-border/80 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={scrollToCurrentMonth}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-brand-50 hover:bg-brand-100 text-brand-700 font-semibold text-xs border border-brand-200/80 transition-colors cursor-pointer active:scale-[0.98]"
              title="เลื่อนไปยังเดือนปัจจุบัน"
            >
              <FaCalendarDay size={11} />
              <span>เดือนปัจจุบัน</span>
            </button>
            {allMonths.length > 0 && activeMonthIndex !== -1 && (
              <span className="hidden sm:inline-block text-[11px] font-mono text-foreground-subtle tabular-nums">
                {activeMonthIndex + 1} / {allMonths.length}
              </span>
            )}
          </div>

          <div className="inline-flex items-center rounded-lg border border-border bg-surface-subtle/50 p-0.5">
            <button
              type="button"
              onClick={() => scroll(-1)}
              disabled={!canScrollPrev}
              className="p-1.5 rounded-md text-foreground-muted hover:text-foreground hover:bg-surface disabled:opacity-35 disabled:cursor-not-allowed transition-colors cursor-pointer"
              title="เดือนก่อนหน้า"
              aria-label="เดือนก่อนหน้า"
            >
              <FaAngleLeft size={15} />
            </button>
            <div className="w-px h-4 bg-border mx-0.5" />
            <button
              type="button"
              onClick={() => scroll(1)}
              disabled={!canScrollNext}
              className="p-1.5 rounded-md text-foreground-muted hover:text-foreground hover:bg-surface disabled:opacity-35 disabled:cursor-not-allowed transition-colors cursor-pointer"
              title="เดือนถัดไป"
              aria-label="เดือนถัดไป"
            >
              <FaAngleRight size={15} />
            </button>
          </div>
        </div>

        {/* Loading skeleton while months fetch */}
        {allMonths.length === 0 ? (
          <div className="p-6 flex flex-col items-center justify-center min-h-[420px] text-foreground-subtle text-sm gap-3">
            <div className="h-6 w-6 rounded-full border-2 border-brand-200 border-t-brand-500 animate-spin" />
            <span>กำลังโหลดปฏิทินภาคเรียน...</span>
          </div>
        ) : (
          /* Fluid Month Carousel */
          <div
            ref={scrollRef}
            className="flex w-full overflow-x-auto snap-x snap-mandatory scroll-smooth no-scrollbar"
          >
            {allMonths.map((month, monthIdx) => {
              const monthKey = `${month.year}-${String(month.month).padStart(2, "0")}`;
              const isThisMonthCurrent =
                month.year === currentYear && month.month === currentMonth;

              const firstDow = new Date(month.year, month.month - 1, 1).getDay();
              const daysInMonth = new Date(month.year, month.month, 0).getDate();
              const daysInPrevMonth = new Date(
                month.year,
                month.month - 1,
                0
              ).getDate();

              const cells: CalendarCell[] = Array.from({ length: 42 }).map((_, i) => {
                const dateNum = i - firstDow + 1;
                const dayOfWeek = i % 7;

                if (dateNum < 1) {
                  const prevMonth = month.month === 1 ? 12 : month.month - 1;
                  const prevYear = month.month === 1 ? month.year - 1 : month.year;
                  const d = daysInPrevMonth + dateNum;
                  return {
                    dateNumber: d,
                    year: prevYear,
                    month: prevMonth,
                    day: d,
                    dateKey: formatDateKey(prevYear, prevMonth, d),
                    isInThisMonth: false,
                    dayOfWeek,
                  };
                }
                if (dateNum > daysInMonth) {
                  const nextMonth = month.month === 12 ? 1 : month.month + 1;
                  const nextYear = month.month === 12 ? month.year + 1 : month.year;
                  const d = dateNum - daysInMonth;
                  return {
                    dateNumber: d,
                    year: nextYear,
                    month: nextMonth,
                    day: d,
                    dateKey: formatDateKey(nextYear, nextMonth, d),
                    isInThisMonth: false,
                    dayOfWeek,
                  };
                }
                return {
                  dateNumber: dateNum,
                  year: month.year,
                  month: month.month,
                  day: dateNum,
                  dateKey: formatDateKey(month.year, month.month, dateNum),
                  isInThisMonth: true,
                  dayOfWeek,
                };
              });

              return (
                <div
                  key={monthIdx}
                  ref={(el) => {
                    monthRefs.current[monthIdx] = el;
                  }}
                  className="snap-center shrink-0 w-full p-4 sm:p-5"
                >
                  {/* Month & Year Title */}
                  <div className="flex items-baseline justify-between mb-4">
                    <div className="flex items-baseline gap-2.5">
                      <h2 className="font-display text-2xl sm:text-[28px] font-extrabold text-foreground tracking-tight leading-none">
                        {MONTH_NAMES[month.month - 1]}
                      </h2>
                      <span className="font-display text-base sm:text-lg font-medium text-foreground-subtle tabular-nums">
                        {month.year}
                      </span>
                    </div>

                    {isThisMonthCurrent && (
                      <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold px-2.5 py-0.5 rounded-md bg-brand-50 text-brand-700 border border-brand-200/80">
                        <span className="h-1.5 w-1.5 rounded-full bg-brand-500" />
                        เดือนนี้
                      </span>
                    )}
                  </div>

                  {/* Day Labels Header */}
                  <div className="grid grid-cols-8 gap-1 sm:gap-1.5 mb-2">
                    {DAY_LABELS.map((label, idx) => (
                      <div
                        key={idx}
                        className={`py-1.5 text-center text-[11px] font-semibold tracking-wide ${
                          label === "Sun"
                            ? "text-rose-600"
                            : label === "Sat"
                              ? "text-violet-600"
                              : "text-foreground-subtle"
                        }`}
                      >
                        {label}
                      </div>
                    ))}
                    <div className="py-1.5 text-center text-[11px] font-semibold tracking-wide text-brand-600">
                      รายคาบ
                    </div>
                  </div>

                  {/* Day Grid & Week Action Column */}
                  <div className="grid grid-cols-8 grid-rows-6 gap-1 sm:gap-1.5">
                    {(() => {
                      const weeks = Array.from({ length: 6 }).map((_, weekIdx) => {
                        return cells.slice(weekIdx * 7, (weekIdx + 1) * 7);
                      });

                      return weeks.map((weekCells, weekIdx) => (
                        <React.Fragment key={weekIdx}>
                          {weekCells.map((cell, dayIdx) => {
                            const globalIdx = weekIdx * 7 + dayIdx;
                            const isSunday = cell.dayOfWeek === 0;
                            const isSaturday = cell.dayOfWeek === 6;

                            const cellMonthKey = `${cell.year}-${String(cell.month).padStart(2, "0")}`;
                            const isDayOff =
                              cell.isInThisMonth
                                ? !!dayOffCache[monthKey]?.[cell.day - 1]
                                : !!dayOffCache[cellMonthKey]?.[cell.day - 1];
                            const scheduled = scheduledPeriodsByDay[cell.dayOfWeek] || [];

                            const isWithinCalendar =
                              (!calendarStartKey || cell.dateKey >= calendarStartKey) &&
                              (!calendarEndKey || cell.dateKey <= calendarEndKey);

                            const status: DayStatus = getDayAttendanceStatus(
                              cell.dateKey,
                              cell.dayOfWeek,
                              scheduled,
                              attendanceMap,
                              isDayOff,
                              todayKey,
                              calendarStartKey,
                              calendarEndKey
                            );

                            const isToday = cell.dateKey === todayKey;
                            const isPastOrToday = cell.dateKey <= todayKey;
                            const isSchoolDay = !isSunday && !isSaturday && !isDayOff;
                            const isClickable = isSchoolDay && isPastOrToday && isWithinCalendar;

                            let cellClass: string;
                            let dotClass: string | null = null;
                            let statusText: string | null = null;

                            if (!cell.isInThisMonth) {
                              if (!isWithinCalendar || status === "future") {
                                cellClass = `bg-transparent ${isSunday ? "text-rose-300/70" : "text-foreground-subtle/45"}`;
                              } else if (status === "attended") {
                                cellClass = "bg-emerald-50/55 border border-emerald-200/50 text-emerald-800/70";
                                dotClass = "bg-emerald-400";
                                statusText = "มา";
                              } else if (status === "partial") {
                                cellClass = "bg-amber-50/55 border border-amber-200/50 text-amber-800/70";
                                dotClass = "bg-amber-400";
                                statusText = "ไม่ครบ";
                              } else if (status === "absent") {
                                cellClass = "bg-rose-50/55 border border-rose-200/50 text-rose-800/70";
                                dotClass = "bg-rose-400";
                                statusText = "ขาด";
                              } else {
                                cellClass = `bg-transparent ${isSunday ? "text-rose-300/70" : "text-foreground-subtle/45"}`;
                              }
                            } else {
                              if (status === "dayOff") {
                                cellClass = "bg-violet-50 border border-violet-200/80 text-violet-900";
                                dotClass = "bg-violet-500";
                                statusText = "หยุด";
                              } else if (isSunday) {
                                cellClass = "bg-surface-subtle/45 text-rose-500/85 border border-transparent";
                              } else if (isSaturday) {
                                cellClass = "bg-surface-subtle/45 text-violet-600/85 border border-transparent";
                              } else if (!isWithinCalendar || status === "future") {
                                cellClass = "bg-surface-subtle/75 text-foreground-subtle border border-border/60";
                              } else if (status === "attended") {
                                cellClass =
                                  "bg-emerald-50 hover:bg-emerald-100/90 border border-emerald-200 text-emerald-950";
                                dotClass = "bg-emerald-500";
                                statusText = "มา";
                              } else if (status === "partial") {
                                cellClass =
                                  "bg-amber-50 hover:bg-amber-100/90 border border-amber-200 text-amber-950";
                                dotClass = "bg-amber-500";
                                statusText = "ไม่ครบ";
                              } else {
                                cellClass =
                                  "bg-rose-50 hover:bg-rose-100/90 border border-rose-200 text-rose-950";
                                dotClass = "bg-rose-500";
                                statusText = "ขาด";
                              }
                            }

                            const todayHighlightClass = isToday
                              ? "ring-2 ring-brand-500 ring-offset-1 ring-offset-surface z-10 shadow-xs"
                              : "";

                            return (
                              <button
                                type="button"
                                key={globalIdx}
                                disabled={!isClickable}
                                onClick={() => isClickable && handleDayClick(cell)}
                                className={`h-12 sm:h-13.5 px-1 sm:px-1.5 py-1 rounded-xl flex flex-col justify-between text-left transition-all tabular-nums ${cellClass} ${todayHighlightClass} ${
                                  isClickable
                                    ? "cursor-pointer select-none active:scale-[0.96]"
                                    : "cursor-default select-none"
                                }`}
                                title={
                                  isToday
                                    ? "วันนี้"
                                    : !isWithinCalendar
                                      ? "อยู่นอกช่วงเวลาภาคเรียน"
                                      : status === "future"
                                        ? "วันที่ยังมาไม่ถึง"
                                        : status === "attended"
                                          ? "มาเรียน (คลิกเพื่อเปลี่ยนเป็นขาด)"
                                          : status === "partial"
                                            ? "เข้าเรียนไม่ครบ (คลิกเพื่อเปลี่ยนเป็นมา หรือกด ดู เพื่อดูรายคาบ)"
                                            : status === "absent"
                                              ? "ขาดเรียน (คลิกเพื่อเปลี่ยนเป็นมา)"
                                              : undefined
                                }
                              >
                                <div className="flex items-center justify-between w-full gap-0.5">
                                  <span
                                    className={`text-[11px] sm:text-xs font-semibold leading-none ${
                                      isToday ? "font-extrabold text-brand-700" : ""
                                    }`}
                                  >
                                    {cell.dateNumber}
                                  </span>
                                  {isToday ? (
                                    <span className="hidden sm:inline-block text-[8px] font-bold bg-brand-500 text-white px-1 py-0.5 rounded leading-none">
                                      วันนี้
                                    </span>
                                  ) : (
                                    dotClass && (
                                      <span
                                        className={`h-1.5 w-1.5 rounded-full shrink-0 ${dotClass}`}
                                      />
                                    )
                                  )}
                                </div>

                                {statusText && (
                                  <span className="text-[9px] sm:text-[10px] font-semibold leading-none self-end truncate max-w-full">
                                    {statusText}
                                  </span>
                                )}
                              </button>
                            );
                          })}

                          {/* View Week Button */}
                          <button
                            type="button"
                            onClick={() => handleViewWeek(weekCells)}
                            className="h-12 sm:h-13.5 flex flex-col items-center justify-center gap-0.5 rounded-xl bg-brand-50/70 hover:bg-brand-100/80 border border-brand-200/70 text-[10px] sm:text-[11px] font-semibold text-brand-700 hover:text-brand-800 cursor-pointer transition-all active:scale-[0.96]"
                            title="ดูตารางเรียนประจำสัปดาห์นี้"
                          >
                            <span>ดู</span>
                          </button>
                        </React.Fragment>
                      ));
                    })()}
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {/* Legend Footer */}
        <div className="px-4 sm:px-5 py-3 bg-surface-subtle/50 border-t border-border/80 flex items-center justify-center sm:justify-between gap-x-4 gap-y-2 text-[11px] text-foreground-muted flex-wrap">
          <div className="flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full ring-2 ring-brand-500 bg-surface" />
            <span>วันนี้</span>
          </div>
          <div className="flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-emerald-500" />
            <span>มาเรียน</span>
          </div>
          <div className="flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-amber-500" />
            <span>เข้าไม่ครบ</span>
          </div>
          <div className="flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-rose-500" />
            <span>ขาดเรียน (ค่าเริ่มต้น)</span>
          </div>
          <div className="flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-violet-500" />
            <span>วันหยุด</span>
          </div>
          <div className="flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-border-strong" />
            <span>ยังไม่ถึง</span>
          </div>
        </div>
      </div>

      {/* Timetable Modal Overlay — portaled to document.body to escape sticky stacking context */}
      {isModalOpen &&
        selectedWeek &&
        typeof document !== "undefined" &&
        createPortal(
          <div
            role="dialog"
            aria-modal="true"
            aria-label={`ตารางเรียนห้อง ${roomId}`}
            className="fixed inset-0 z-[100] flex items-center justify-center p-3 sm:p-5 bg-foreground/45 backdrop-blur-[3px] animate-modal-backdrop"
            onClick={() => setIsModalOpen(false)}
          >
            <div
              className="bg-surface rounded-2xl shadow-[0_24px_64px_rgba(27,23,25,0.22)] w-full max-w-[1260px] max-h-[90vh] overflow-hidden flex flex-col border border-border animate-modal-panel"
              onClick={(e) => e.stopPropagation()}
            >
              {/* Modal Header */}
              <div className="flex justify-between items-center gap-4 px-5 sm:px-6 py-4 border-b border-border bg-surface">
                <div className="min-w-0">
                  <div className="flex items-center gap-2.5 flex-wrap">
                    <h2 className="text-lg sm:text-xl font-bold text-foreground tracking-tight">
                      ตารางเรียนห้อง {roomId}
                    </h2>
                    <span className="text-xs font-semibold px-2.5 py-0.5 rounded-md bg-brand-50 text-brand-700 border border-brand-200/80">
                      {selectedWeek.label}
                    </span>
                  </div>
                  <p className="text-xs text-foreground-muted mt-1">
                    คลิกแต่ละคาบเรียนเพื่อสลับสถานะ มา / ขาด หรือใช้ปุ่มลัดด้านซ้ายเพื่อเช็กทั้งวัน
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  aria-label="ปิดหน้าต่าง"
                  className="shrink-0 h-9 w-9 inline-flex items-center justify-center rounded-xl text-foreground-subtle hover:text-foreground hover:bg-surface-subtle transition-colors cursor-pointer"
                >
                  <svg
                    className="h-5 w-5"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth={2}
                    viewBox="0 0 24 24"
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      d="M6 18L18 6M6 6l12 12"
                    />
                  </svg>
                </button>
              </div>

              {/* Modal Body */}
              <div className="p-4 sm:p-5 overflow-y-auto bg-background/50">
                <Timetable
                  roomId={roomId}
                  weekDays={selectedWeek.days}
                  weekLabel={selectedWeek.label}
                  calendarStartKey={calendarStartKey}
                  calendarEndKey={calendarEndKey}
                />
              </div>
            </div>
          </div>,
          document.body
        )}
    </div>
  );
}
