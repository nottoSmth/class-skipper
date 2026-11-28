"use client";

import React, { useState, useEffect, useMemo } from "react";
import { collection, getDocs, doc, getDoc } from "firebase/firestore";
import { singletonFirestorePublic } from "@/lib/client/singleton/client.firebasePublic";
import {
  formatDateKey,
  getPeriodKey,
  getAttendanceMap,
  subscribeToAttendance,
  parseCalendarPropertyDateKey,
  parseDateString,
  formatThaiDateRange,
} from "@/lib/client/attendanceStorage";
import {
  FaUserTie,
  FaExclamationTriangle,
  FaCheckCircle,
  FaCalendarCheck,
  FaTimesCircle,
} from "react-icons/fa";

interface SubjectItem {
  id: string; // e.g. "ก67676"
  subject: string; // e.g. "วิชาจีบสาว"
  teacher: string; // e.g. "เจ้ปูนสุดสวย"
  periods: { dayId: number; periodIndex: number }[]; // days (1=Mon, ..., 5=Fri)
}

interface AbsenceCalculatorProps {
  roomId?: string;
}

export default function AbsenceCalculator({ roomId = "67" }: AbsenceCalculatorProps) {
  const [subjects, setSubjects] = useState<SubjectItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [attendanceMap, setAttendanceMap] = useState<Record<string, boolean>>({});
  const [dayOffMap, setDayOffMap] = useState<Record<string, boolean>>({});
  const [semesterStart, setSemesterStart] = useState<string>("2026-10-15");
  const [semesterEnd, setSemesterEnd] = useState<string>("2027-02-01");

  // Load and listen to shared attendance
  useEffect(() => {
    setAttendanceMap(getAttendanceMap());
    const unsubscribe = subscribeToAttendance(() => {
      setAttendanceMap(getAttendanceMap());
    });
    return () => unsubscribe();
  }, []);

  // Fetch timetable subjects and calendar range
  useEffect(() => {
    async function fetchSubjectsAndCalendar() {
      setLoading(true);
      try {
        // 1. Fetch calendar properties
        const calPropSnap = await getDoc(
          doc(singletonFirestorePublic, "calendar", "properties")
        );
        if (calPropSnap.exists()) {
          const calData = calPropSnap.data();
          if (calData["start-calendar"]) {
            setSemesterStart(
              parseCalendarPropertyDateKey(calData["start-calendar"], "2026-10-15")
            );
          }
          if (calData["end-calendar"]) {
            setSemesterEnd(
              parseCalendarPropertyDateKey(calData["end-calendar"], "2027-02-01", true)
            );
          }
        }

        // Fetch day-offs
        const dayOffSnap = await getDocs(
          collection(singletonFirestorePublic, "calendar", "properties", "day-off")
        );
        const dayOffs: Record<string, boolean> = {};
        dayOffSnap.docs.forEach((docSnap) => {
          const monthKey = docSnap.id;
          const binNumber = docSnap.data()?.bin ?? 0;
          for (let day = 1; day <= 31; day++) {
            if (((binNumber >> (day - 1)) & 1) === 1) {
              const [y, m] = monthKey.split("-");
              dayOffs[formatDateKey(parseInt(y, 10), parseInt(m, 10), day)] = true;
            }
          }
        });
        setDayOffMap(dayOffs);

        // 2. Fetch timetable classes for room
        const subjectsMap: Record<string, SubjectItem> = {};
        for (let dayId = 1; dayId <= 5; dayId++) {
          const classRef = collection(
            singletonFirestorePublic,
            `rooms/${roomId}/table/${dayId}/class`
          );
          const classSnap = await getDocs(classRef);
          classSnap.docs.forEach((d) => {
            const data = d.data();
            const periodIndex = parseInt(d.id, 10);
            const key = data.subject || data.id || `Subject-${dayId}-${periodIndex}`;

            if (!subjectsMap[key]) {
              subjectsMap[key] = {
                id: data.id || "รหัสวิชา",
                subject: data.subject || "ไม่ระบุชื่อวิชา",
                teacher: data.teacher || "ไม่ระบุผู้สอน",
                periods: [],
              };
            }
            subjectsMap[key].periods.push({ dayId, periodIndex });
          });
        }

        setSubjects(Object.values(subjectsMap));
      } catch (err) {
        console.error("Error fetching absence calculator data:", err);
      } finally {
        setLoading(false);
      }
    }

    fetchSubjectsAndCalendar();
  }, [roomId]);

  // Today reference — set after mount so server and first client render match
  const [today, setToday] = useState<Date | null>(null);
  useEffect(() => {
    setToday(new Date());
  }, []);

  const todayKey = useMemo(() => {
    if (!today) return "";
    return formatDateKey(today.getFullYear(), today.getMonth() + 1, today.getDate());
  }, [today]);

  // Automatic calculation strictly from scheduled sessions and attendance records
  // "ส่วนจำนวนวันที่ลาได้ให้เช็คจากวันที่เข้าเท่านั้นโดยแก้เองเหมือนในรูปไม่ได้"
  const calculations = useMemo(() => {
    // Current semester window derived from Firebase start-calendar and end-calendar
    const termStart = parseDateString(semesterStart);
    const termEnd = parseDateString(semesterEnd);

    return subjects.map((subj) => {
      let totalSemesterHours = 0;
      let pastScheduledHours = 0;
      let totalAttended = 0;
      let totalMissed = 0;

      // Iterate through each date in the academic semester
      const cur = new Date(termStart);
      while (cur <= termEnd) {
        const dow = cur.getDay(); // 1 = Mon ... 5 = Fri
        const dateKey = formatDateKey(
          cur.getFullYear(),
          cur.getMonth() + 1,
          cur.getDate()
        );

        // Check if this is a school day and not a day-off
        if (dow >= 1 && dow <= 5 && !dayOffMap[dateKey]) {
          const scheduledPeriods = subj.periods.filter((p) => p.dayId === dow);

          if (scheduledPeriods.length > 0) {
            // Count total scheduled sessions across the semester
            totalSemesterHours += scheduledPeriods.length;

            // If date is in the past or today, evaluate attendance
            if (dateKey <= todayKey) {
              pastScheduledHours += scheduledPeriods.length;

              scheduledPeriods.forEach((sp) => {
                const pKey = getPeriodKey(dateKey, sp.periodIndex);
                const pVal = attendanceMap[pKey];

                if (pVal === true) {
                  // Checked as attended
                  totalAttended += 1;
                } else if (pVal === undefined && attendanceMap[dateKey] === true) {
                  // Day level checked as attended
                  totalAttended += 1;
                } else {
                  // Not attended (absent by default for past dates)
                  totalMissed += 1;
                }
              });
            }
          }
        }
        cur.setDate(cur.getDate() + 1);
      }

      // If timetable is empty or minimal, provide a minimum semester hours fallback
      const totalHours = totalSemesterHours > 0 ? totalSemesterHours : 20;

      // Max allowed absence quota: Standard 20% of total class hours (เกณฑ์เวลาเรียน 80%)
      // ปัดเศษลงตามจริง (เช่น 2 ชั่วโมง 20% คือ 0.4 -> ปัดลงเป็น 0 รอบ)
      const maxAbsence = Math.floor(totalHours * 0.20);

      const remainingQuota = maxAbsence - totalMissed;
      const percentageUsed = maxAbsence > 0
        ? Math.min(100, Math.round((totalMissed / maxAbsence) * 100))
        : (totalMissed > 0 ? 100 : 0);

      return {
        subject: subj,
        totalMissed,
        totalAttended,
        totalHours,
        maxAbsence,
        remainingQuota,
        percentageUsed,
      };
    });
  }, [subjects, attendanceMap, dayOffMap, todayKey, semesterStart, semesterEnd]);

  const todayFormatted = useMemo(() => {
    if (!today) return "";
    return today.toLocaleDateString("th-TH", {
      year: "numeric",
      month: "long",
      day: "numeric",
      weekday: "long",
    });
  }, [today]);

  // Most at-risk subject: lowest remainingQuota, tie-break by higher percentageUsed
  const mostAtRisk = useMemo(() => {
    if (calculations.length === 0) return null;
    return calculations.reduce((worst, cur) => {
      if (cur.remainingQuota < worst.remainingQuota) return cur;
      if (cur.remainingQuota === worst.remainingQuota && cur.percentageUsed > worst.percentageUsed) return cur;
      return worst;
    }, calculations[0]);
  }, [calculations]);

  if (loading) {
    return (
      <div className="w-full max-w-xl p-6 bg-white rounded-2xl shadow-sm border border-stone-200 flex items-center justify-center text-stone-400">
        <div className="animate-spin rounded-full h-6 w-6 border-b-2 border-pink-700 mr-3"></div>
        กำลังคำนวณข้อมูลวิชาที่ขาดจากตารางเรียน...
      </div>
    );
  }

  if (subjects.length === 0) {
    return null;
  }

  return (
    <div className="w-full max-w-2xl mx-auto flex flex-col gap-4">
      {/* Header Container */}
      <div className="relative overflow-hidden bg-stone-900 rounded-3xl p-5 sm:p-6 text-white shadow-lg">
        <div className="relative flex items-center justify-between">
          <div className="relative flex items-center gap-2.5">
            <div className="p-2.5 bg-pink-600/25 rounded-xl border border-pink-400/30">
              <FaCalendarCheck size={20} />
            </div>
            <div>
              <h2 className="text-lg font-bold">คำนวณวิชาที่ขาดเรียน</h2>
              <p className="text-xs text-stone-300 mt-0.5">
                ภาคเรียน: {formatThaiDateRange(semesterStart, semesterEnd)} • คำนวณถึงปัจจุบัน ({todayFormatted})
              </p>
            </div>
          </div>
          <span className="relative text-xs font-bold px-2.5 py-1 bg-pink-700 rounded-full border border-pink-500/40">
            ห้อง {roomId}
          </span>
        </div>
      </div>

      {/* At-risk summary strip — the bold moment */}
      {mostAtRisk && (
        <div
          className={`animate-fadeRise rounded-2xl p-5 flex items-center gap-4 border ${
            mostAtRisk.remainingQuota < 0
              ? "bg-rose-50 border-rose-200"
              : mostAtRisk.maxAbsence === 0
              ? "bg-amber-50 border-amber-200"
              : mostAtRisk.remainingQuota === 0
              ? "bg-amber-50 border-amber-200"
              : mostAtRisk.maxAbsence > 0 && mostAtRisk.remainingQuota <= Math.ceil(mostAtRisk.maxAbsence * 0.25)
              ? "bg-orange-50 border-orange-200"
              : "bg-emerald-50 border-emerald-200"
          }`}
        >
          <div className="flex-1 min-w-0">
            <p className="text-xs font-bold uppercase tracking-widest text-stone-400 mb-1">
              วิชาที่เสี่ยงที่สุด
            </p>
            <p className="font-bold text-stone-900 text-base truncate">
              {mostAtRisk.subject.subject}
            </p>
            <p className="text-xs text-stone-500 mt-0.5">
              {mostAtRisk.subject.id} · โดย {mostAtRisk.subject.teacher}
            </p>
          </div>
          <div className="text-right shrink-0">
            <div
              className={`font-display text-4xl sm:text-5xl font-extrabold tracking-tight ${
                mostAtRisk.remainingQuota < 0
                  ? "text-rose-600"
                  : mostAtRisk.maxAbsence === 0 || mostAtRisk.remainingQuota === 0
                  ? "text-amber-600"
                  : mostAtRisk.maxAbsence > 0 && mostAtRisk.remainingQuota <= Math.ceil(mostAtRisk.maxAbsence * 0.25)
                  ? "text-orange-600"
                  : "text-emerald-600"
              }`}
            >
              {mostAtRisk.remainingQuota < 0
                ? "เกิน"
                : mostAtRisk.maxAbsence === 0
                ? "0"
                : Math.max(0, mostAtRisk.remainingQuota)}
            </div>
            <p
              className={`text-xs font-semibold mt-0.5 ${
                mostAtRisk.remainingQuota < 0
                  ? "text-rose-600"
                  : mostAtRisk.maxAbsence === 0 || mostAtRisk.remainingQuota === 0
                  ? "text-amber-600"
                  : mostAtRisk.maxAbsence > 0 && mostAtRisk.remainingQuota <= Math.ceil(mostAtRisk.maxAbsence * 0.25)
                  ? "text-orange-600"
                  : "text-emerald-600"
              }`}
            >
              {mostAtRisk.remainingQuota < 0
                ? "เกินโควตาแล้ว"
                : mostAtRisk.maxAbsence === 0
                ? "ห้ามขาด"
                : mostAtRisk.remainingQuota === 0
                ? "ครบโควตาแล้ว"
                : `ขาดได้อีก ${mostAtRisk.remainingQuota} ครั้ง`}
            </p>
          </div>
        </div>
      )}

      {/* Subject Cards */}
      <div className="flex flex-col gap-3">
        {calculations.map(
          ({
            subject,
            totalMissed,
            totalAttended,
            totalHours,
            maxAbsence,
            remainingQuota,
            percentageUsed,
          }) => {
            const isOverQuota = totalMissed > maxAbsence;
            const isAtQuota = totalMissed === maxAbsence;
            const isWarning = maxAbsence > 0 && totalMissed >= Math.ceil(maxAbsence * 0.75) && !isAtQuota && !isOverQuota;

            const barColor = isOverQuota
              ? "bg-rose-500"
              : maxAbsence === 0
              ? (totalMissed > 0 ? "bg-rose-500" : "bg-emerald-400")
              : isAtQuota
              ? "bg-amber-500"
              : isWarning
              ? "bg-orange-400"
              : "bg-emerald-400";

            return (
              <div
                key={subject.id}
                className="bg-white rounded-2xl p-5 border border-stone-200 shadow-xs hover:shadow-md transition-all flex flex-col gap-3.5 relative overflow-hidden"
              >
                {/* Status indicator bar on left */}
                <div
                  className={`absolute top-0 left-0 bottom-0 w-1.5 ${barColor}`}
                />

                {/* Top Row: Subject Name, ID, Teacher */}
                <div className="flex items-start justify-between gap-2 pl-1">
                  <div>
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-display font-bold text-stone-900 text-base">
                        {subject.subject}
                      </span>
                      <span className="text-xs font-mono font-medium px-2 py-0.5 bg-stone-100 text-stone-600 rounded-md border border-stone-200">
                        {subject.id}
                      </span>
                    </div>
                    <div className="text-xs text-stone-500 flex items-center gap-1.5 mt-1">
                      <FaUserTie className="text-pink-600" size={11} />
                      <span>โดย {subject.teacher}</span>
                    </div>
                  </div>
                </div>

                {/* EXACT SPECIFICATION REQUIREMENT DISPLAY:
                    "วิชาจีบสาว จส676767 โดยครูพี่ปูน ขาด 2/4 จากทั้งหมด 67ชั่วโมงเรียน"
                    "(เลขแรกคือเลขที่ขาด เลขสองคือขาดได้ทั้งหมด) ตอนคำนวนวันขาด ให้คำนวนถึง ปัจจุบัน" */}
                <div className="bg-stone-50 rounded-xl p-3.5 border border-stone-200/70 flex flex-col gap-1.5">
                  <div className="text-sm font-semibold text-stone-700 leading-snug">
                    <span className="text-stone-900 font-bold">{subject.subject}</span>{" "}
                    <span className="font-mono text-stone-600">{subject.id}</span>{" "}
                    <span>โดย {subject.teacher}</span>{" "}
                    <span className="inline-block mt-1 sm:mt-0 font-bold text-pink-600">
                      ขาด {totalMissed}/{maxAbsence} จากทั้งหมด {totalHours}ชั่วโมงเรียน
                    </span>
                  </div>
                  <div className="text-[11px] text-stone-400">
                    *(เลขแรกคือเลขที่ขาด เลขสองคือขาดได้ทั้งหมด) คำนวณอัตโนมัติจากวันเข้าเรียนถึงปัจจุบัน
                  </div>
                </div>

                {/* Attendance Summary Chips */}
                <div className="grid grid-cols-4 gap-2 text-center text-xs">
                  <div className="bg-emerald-50 rounded-xl p-2 border border-emerald-100">
                    <div className="text-[10px] text-emerald-600 font-medium">เข้าเรียนแล้ว</div>
                    <div className="font-extrabold text-emerald-700 text-sm mt-0.5">{totalAttended} คาบ</div>
                  </div>
                  <div className="bg-rose-50 rounded-xl p-2 border border-rose-100">
                    <div className="text-[10px] text-rose-600 font-medium">ขาดเรียน</div>
                    <div className="font-extrabold text-rose-700 text-sm mt-0.5">{totalMissed} คาบ</div>
                  </div>
                  <div className="bg-blue-50 rounded-xl p-2 border border-blue-100">
                    <div className="text-[10px] text-blue-600 font-medium">เรียนทั้งหมด</div>
                    <div className="font-extrabold text-blue-700 text-sm mt-0.5">{totalHours} คาบ</div>
                  </div>
                  <div className={`rounded-xl p-2 border ${
                    remainingQuota <= 0 ? "bg-rose-50 border-rose-200" : "bg-stone-50 border-stone-200"
                  }`}>
                    <div className="text-[10px] text-stone-500 font-medium">ยังลาได้อีก</div>
                    <div className={`font-extrabold text-sm mt-0.5 ${
                      remainingQuota <= 0 ? "text-rose-600" : "text-stone-800"
                    }`}>
                      {remainingQuota > 0 ? remainingQuota : 0} คาบ
                    </div>
                  </div>
                </div>

                {/* Progress Bar & Status Badge */}
                <div className="flex flex-col gap-1.5 pt-1">
                  <div className="flex justify-between items-center text-xs">
                    <span className="text-stone-500 font-medium">
                      ใช้โควตาขาดเรียนไปแล้ว:{" "}
                      <span className="font-semibold text-stone-700">
                        {percentageUsed}%
                      </span>
                    </span>

                    {/* Status Badges */}
                    {isOverQuota ? (
                      <span className="inline-flex items-center gap-1 font-bold text-[11px] text-rose-600 bg-rose-50 px-2.5 py-0.5 rounded-full border border-rose-200">
                        <FaTimesCircle size={11} /> ขาดเกินโควตา (มส.)
                      </span>
                    ) : maxAbsence === 0 ? (
                      <span className="inline-flex items-center gap-1 font-bold text-[11px] text-amber-700 bg-amber-50 px-2.5 py-0.5 rounded-full border border-amber-200">
                        <FaExclamationTriangle size={11} /> ไม่มีโควตาขาดเรียน (ห้ามขาด)
                      </span>
                    ) : isAtQuota ? (
                      <span className="inline-flex items-center gap-1 font-bold text-[11px] text-amber-700 bg-amber-50 px-2.5 py-0.5 rounded-full border border-amber-200">
                        <FaExclamationTriangle size={11} /> ครบโควตาแล้ว (ห้ามขาดอีก)
                      </span>
                    ) : isWarning ? (
                      <span className="inline-flex items-center gap-1 font-semibold text-[11px] text-orange-600 bg-orange-50 px-2.5 py-0.5 rounded-full border border-orange-200">
                        <FaExclamationTriangle size={11} /> เสี่ยง (เหลืออีก {remainingQuota} ครั้ง)
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 font-semibold text-[11px] text-emerald-600 bg-emerald-50 px-2.5 py-0.5 rounded-full border border-emerald-200">
                        <FaCheckCircle size={11} /> ปลอดภัย (เหลืออีก {remainingQuota} ครั้ง)
                      </span>
                    )}
                  </div>

                  {/* Progress track */}
                  <div className="w-full bg-stone-200 rounded-full h-2.5 overflow-hidden">
                    <div
                      className={`h-full rounded-full transition-all duration-300 ${barColor}`}
                      style={{ width: `${percentageUsed}%` }}
                    />
                  </div>
                </div>
              </div>
            );
          }
        )}
      </div>
    </div>
  );
}
