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

interface SubjectItem {
  id: string;
  subject: string;
  teacher: string;
  periods: { dayId: number; periodIndex: number }[];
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

  useEffect(() => {
    setAttendanceMap(getAttendanceMap());
    const unsubscribe = subscribeToAttendance(() => {
      setAttendanceMap(getAttendanceMap());
    });
    return () => unsubscribe();
  }, []);

  useEffect(() => {
    async function fetchSubjectsAndCalendar() {
      setLoading(true);
      try {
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

  const todayKey = useMemo(() => {
    const d = new Date();
    return formatDateKey(d.getFullYear(), d.getMonth() + 1, d.getDate());
  }, []);

  const calculations = useMemo(() => {
    const termStart = parseDateString(semesterStart);
    const termEnd = parseDateString(semesterEnd);

    return subjects.map((subj) => {
      let totalSemesterHours = 0;
      let totalAttended = 0;
      let totalMissed = 0;

      const cur = new Date(termStart);
      while (cur <= termEnd) {
        const dow = cur.getDay();
        const dateKey = formatDateKey(
          cur.getFullYear(),
          cur.getMonth() + 1,
          cur.getDate()
        );

        if (dow >= 1 && dow <= 5 && !dayOffMap[dateKey]) {
          const scheduledPeriods = subj.periods.filter((p) => p.dayId === dow);

          if (scheduledPeriods.length > 0) {
            totalSemesterHours += scheduledPeriods.length;

            if (dateKey <= todayKey) {
              scheduledPeriods.forEach((sp) => {
                const pKey = getPeriodKey(dateKey, sp.periodIndex);
                const pVal = attendanceMap[pKey];

                if (pVal === true) {
                  totalAttended += 1;
                } else if (pVal === undefined && attendanceMap[dateKey] === true) {
                  totalAttended += 1;
                } else {
                  totalMissed += 1;
                }
              });
            }
          }
        }
        cur.setDate(cur.getDate() + 1);
      }

      const totalHours = totalSemesterHours > 0 ? totalSemesterHours : 20;
      const maxAbsence = Math.floor(totalHours * 0.2);
      const remainingQuota = maxAbsence - totalMissed;
      const percentageUsed =
        maxAbsence > 0
          ? Math.min(100, Math.round((totalMissed / maxAbsence) * 100))
          : totalMissed > 0
            ? 100
            : 0;

      const isOverQuota = totalMissed > maxAbsence;
      const isAtQuota = !isOverQuota && totalMissed === maxAbsence;
      const isWarning =
        maxAbsence > 0 &&
        totalMissed >= Math.ceil(maxAbsence * 0.75) &&
        !isAtQuota &&
        !isOverQuota;

      return {
        subject: subj,
        totalMissed,
        totalAttended,
        totalHours,
        maxAbsence,
        remainingQuota,
        percentageUsed,
        isOverQuota,
        isAtQuota,
        isWarning,
      };
    });
  }, [subjects, attendanceMap, dayOffMap, todayKey, semesterStart, semesterEnd]);

  const overview = useMemo(() => {
    let over = 0;
    let caution = 0;
    let safe = 0;
    calculations.forEach((c) => {
      if (c.isOverQuota) over++;
      else if (c.isAtQuota || c.isWarning || c.maxAbsence === 0) caution++;
      else safe++;
    });
    return { total: calculations.length, over, caution, safe };
  }, [calculations]);

  const todayFormatted = useMemo(() => {
    const d = new Date();
    return d.toLocaleDateString("th-TH", {
      year: "numeric",
      month: "long",
      day: "numeric",
      weekday: "long",
    });
  }, []);

  if (loading) {
    return (
      <div className="w-full p-10 bg-surface rounded-2xl border border-border flex flex-col items-center justify-center gap-3 text-sm text-foreground-subtle">
        <div className="h-6 w-6 rounded-full border-2 border-brand-200 border-t-brand-500 animate-spin" />
        <span>กำลังคำนวณโควตาขาดเรียนจากตารางเรียน...</span>
      </div>
    );
  }

  if (subjects.length === 0) {
    return (
      <div className="w-full p-8 bg-surface rounded-2xl border border-border text-center space-y-1.5">
        <p className="text-sm font-semibold text-foreground">
          ยังไม่มีข้อมูลรายวิชาสำหรับห้อง {roomId}
        </p>
        <p className="text-xs text-foreground-subtle">
          เลือกห้องเรียนอื่น หรือให้ผู้ดูแลระบบเพิ่มตารางเรียนของห้องนี้
        </p>
      </div>
    );
  }

  return (
    <section className="w-full bg-surface rounded-2xl border border-border shadow-[0_1px_4px_rgba(27,23,25,0.04)] overflow-hidden">
      {/* Editorial Header & Real-Data Summary Strip */}
      <div className="px-5 py-4 border-b border-border space-y-4">
        <div className="flex items-start justify-between gap-3">
          <div className="space-y-1">
            <h2 className="text-lg font-bold text-foreground tracking-tight">
              โควตาขาดเรียนรายวิชา
            </h2>
            <p className="text-xs text-foreground-muted">
              ภาคเรียน {formatThaiDateRange(semesterStart, semesterEnd)} • คำนวณถึง {todayFormatted}
            </p>
          </div>
          <span className="shrink-0 text-xs font-semibold px-2.5 py-1 rounded-lg bg-brand-50 text-brand-700 border border-brand-200/80 tabular-nums">
            ห้อง {roomId}
          </span>
        </div>

        {/* Summary Counters */}
        <div className="grid grid-cols-3 divide-x divide-border rounded-xl bg-surface-subtle/60 border border-border/80">
          <div className="px-3 py-2.5 text-center">
            <div className="text-[11px] font-medium text-foreground-subtle">
              รายวิชาทั้งหมด
            </div>
            <div className="font-display text-lg font-extrabold text-foreground tabular-nums mt-0.5">
              {overview.total}
            </div>
          </div>
          <div className="px-3 py-2.5 text-center">
            <div className="text-[11px] font-medium text-emerald-700">
              ปลอดภัย
            </div>
            <div className="font-display text-lg font-extrabold text-emerald-700 tabular-nums mt-0.5">
              {overview.safe}
            </div>
          </div>
          <div className="px-3 py-2.5 text-center">
            <div className="text-[11px] font-medium text-rose-600">
              ต้องระวัง / เกินเกณฑ์
            </div>
            <div className="font-display text-lg font-extrabold text-rose-600 tabular-nums mt-0.5">
              {overview.caution + overview.over}
            </div>
          </div>
        </div>

        <p className="text-[11px] text-foreground-subtle leading-relaxed">
          *(เลขแรกคือเลขที่ขาด เลขสองคือขาดได้ทั้งหมดตามเกณฑ์ 20%) คำนวณอัตโนมัติจากวันเข้าเรียนถึงปัจจุบัน
        </p>
      </div>

      {/* Unified Subject Ledger */}
      <div className="divide-y divide-border">
        {calculations.map(
          ({
            subject,
            totalMissed,
            totalAttended,
            totalHours,
            maxAbsence,
            remainingQuota,
            percentageUsed,
            isOverQuota,
            isAtQuota,
            isWarning,
          }) => {
            const barColor = isOverQuota
              ? "bg-rose-500"
              : maxAbsence === 0
                ? totalMissed > 0
                  ? "bg-rose-500"
                  : "bg-emerald-500"
                : isAtQuota
                  ? "bg-amber-500"
                  : isWarning
                    ? "bg-orange-500"
                    : "bg-emerald-500";

            const accentEdge = isOverQuota
              ? "bg-rose-500"
              : maxAbsence === 0
                ? totalMissed > 0
                  ? "bg-rose-500"
                  : "bg-amber-400"
                : isAtQuota
                  ? "bg-amber-500"
                  : isWarning
                    ? "bg-orange-400"
                    : "bg-emerald-500";

            let statusLabel: string;
            let statusClass: string;

            if (isOverQuota) {
              statusLabel = "ขาดเกินโควตา (มส.)";
              statusClass = "bg-rose-50 text-rose-700 border-rose-200";
            } else if (maxAbsence === 0) {
              statusLabel = "ห้ามขาด";
              statusClass = "bg-amber-50 text-amber-800 border-amber-200";
            } else if (isAtQuota) {
              statusLabel = "ครบโควตาแล้ว";
              statusClass = "bg-amber-50 text-amber-800 border-amber-200";
            } else if (isWarning) {
              statusLabel = `เสี่ยง • เหลือ ${remainingQuota} ครั้ง`;
              statusClass = "bg-orange-50 text-orange-700 border-orange-200";
            } else {
              statusLabel = `ปลอดภัย • เหลือ ${remainingQuota} ครั้ง`;
              statusClass = "bg-emerald-50 text-emerald-700 border-emerald-200";
            }

            return (
              <article
                key={`${subject.id}-${subject.subject}`}
                className="relative pl-5 pr-4 sm:pr-5 py-4 hover:bg-surface-subtle/40 transition-colors"
              >
                {/* Left semantic status edge */}
                <span
                  aria-hidden="true"
                  className={`absolute left-0 top-3 bottom-3 w-[3px] rounded-r-full ${accentEdge}`}
                />

                {/* Primary Spec Row + Quota Figure */}
                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-2.5">
                  <div className="min-w-0 space-y-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <h3 className="text-[15px] font-bold text-foreground leading-snug">
                        {subject.subject}
                      </h3>
                      <span className="text-[11px] font-mono font-medium px-1.5 py-0.5 rounded bg-surface-subtle text-foreground-muted border border-border/70">
                        {subject.id}
                      </span>
                    </div>

                    {/* Exact required Thai summary specification */}
                    <p className="text-xs text-foreground-muted leading-relaxed">
                      <span>โดย {subject.teacher}</span>
                      <span className="mx-1.5 text-border-strong">•</span>
                      <span className="font-semibold text-brand-700 tabular-nums">
                        ขาด {totalMissed}/{maxAbsence} จากทั้งหมด {totalHours}ชั่วโมงเรียน
                      </span>
                    </p>
                  </div>

                  {/* Status Pill */}
                  <span
                    className={`self-start shrink-0 inline-flex items-center text-[11px] font-semibold px-2.5 py-1 rounded-lg border tabular-nums ${statusClass}`}
                  >
                    {statusLabel}
                  </span>
                </div>

                {/* Progress Bar + Compact Tabular Breakdown */}
                <div className="mt-3 space-y-2">
                  <div className="w-full h-1.5 rounded-full bg-surface-subtle overflow-hidden">
                    <div
                      className={`h-full rounded-full transition-all duration-300 ${barColor}`}
                      style={{ width: `${percentageUsed}%` }}
                    />
                  </div>

                  <div className="flex items-center justify-between gap-2 text-[11px] text-foreground-subtle flex-wrap tabular-nums">
                    <div className="flex items-center gap-3 flex-wrap">
                      <span>
                        เข้าเรียน{" "}
                        <strong className="font-semibold text-emerald-700">
                          {totalAttended}
                        </strong>
                      </span>
                      <span>
                        ขาด{" "}
                        <strong className="font-semibold text-rose-600">
                          {totalMissed}
                        </strong>
                      </span>
                      <span>
                        ยังลาได้{" "}
                        <strong
                          className={`font-semibold ${
                            remainingQuota <= 0 ? "text-rose-600" : "text-foreground"
                          }`}
                        >
                          {remainingQuota > 0 ? remainingQuota : 0} คาบ
                        </strong>
                      </span>
                    </div>

                    <span className="font-mono font-medium text-foreground-muted">
                      ใช้โควตา {percentageUsed}%
                    </span>
                  </div>
                </div>
              </article>
            );
          }
        )}
      </div>
    </section>
  );
}
