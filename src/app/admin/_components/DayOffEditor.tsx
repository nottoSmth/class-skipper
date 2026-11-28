"use client";

import { useState, useMemo } from "react";

const MONTH_NAMES = [
  "มกราคม", "กุมภาพันธ์", "มีนาคม", "เมษายน", "พฤษภาคม", "มิถุนายน",
  "กรกฎาคม", "สิงหาคม", "กันยายน", "ตุลาคม", "พฤศจิกายน", "ธันวาคม",
];

interface DayOffEditorProps {
  initialDayoffs: Record<string, number>;
  calendarStart: string;
  calendarEnd: string;
}

export default function DayOffEditor({
  initialDayoffs,
  calendarStart,
  calendarEnd,
}: DayOffEditorProps) {
  const [dayoffs, setDayoffs] = useState<Record<string, number>>(initialDayoffs);
  const [dirtyMonths, setDirtyMonths] = useState<Record<string, boolean>>({});
  const [saving, setSaving] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 2500);
  };

  const months = useMemo(() => {
    const result: { key: string; year: number; month: number }[] = [];
    if (!calendarStart) return result;

    const startParts = calendarStart.split("-").map(Number);
    const endParts = calendarEnd.split("-").map(Number);

    let y = startParts[0];
    let m = startParts[1];
    const endY = endParts[0];
    const endM = endParts[1];

    while (y < endY || (y === endY && m <= endM)) {
      result.push({
        key: `${y}-${String(m).padStart(2, "0")}`,
        year: y,
        month: m,
      });
      m++;
      if (m > 12) {
        m = 1;
        y++;
      }
    }
    return result;
  }, [calendarStart, calendarEnd]);

  const toggleDay = (monthKey: string, day: number) => {
    setDayoffs((prev) => {
      const currentBin = prev[monthKey] || 0;
      const bit = 1 << (day - 1);
      const newBin = currentBin ^ bit;
      return { ...prev, [monthKey]: newBin };
    });
    setDirtyMonths((prev) => ({ ...prev, [monthKey]: true }));
  };

  const isDayOff = (monthKey: string, day: number): boolean => {
    const bin = dayoffs[monthKey] || 0;
    return ((bin >> (day - 1)) & 1) === 1;
  };

  const countDayOffs = (monthKey: string, daysInMonth: number): number => {
    let count = 0;
    for (let d = 1; d <= daysInMonth; d++) {
      if (isDayOff(monthKey, d)) count++;
    }
    return count;
  };

  const handleSaveMonth = async (monthKey: string) => {
    setSaving(monthKey);
    try {
      const res = await fetch("/api/admin/dayoff", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ monthKey, bin: dayoffs[monthKey] || 0 }),
      });
      if (!res.ok) throw new Error("Failed to save");
      setDirtyMonths((prev) => ({ ...prev, [monthKey]: false }));
      showToast(`บันทึกวันหยุด ${monthKey} สำเร็จ`);
    } catch (err) {
      console.error(err);
      showToast("บันทึกล้มเหลว");
    } finally {
      setSaving(null);
    }
  };

  return (
    <div className="space-y-5">
      {months.length === 0 ? (
        <p className="text-sm text-foreground-subtle">
          ไม่มีข้อมูลช่วงภาคเรียน กรุณาตั้งค่าวันเปิด-ปิดภาคเรียนก่อน
        </p>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {months.map(({ key, year, month }) => {
            const daysInMonth = new Date(year, month, 0).getDate();
            const isSaving = saving === key;
            const isDirty = !!dirtyMonths[key];
            const offCount = countDayOffs(key, daysInMonth);

            return (
              <div
                key={key}
                className="bg-surface-subtle/45 rounded-xl p-4 border border-border"
              >
                <div className="flex items-center justify-between gap-2 mb-3">
                  <div className="flex items-baseline gap-2">
                    <h4 className="text-sm font-bold text-foreground">
                      {MONTH_NAMES[month - 1]} {year}
                    </h4>
                    <span className="text-[11px] font-medium text-foreground-subtle tabular-nums">
                      {offCount > 0 ? `หยุด ${offCount} วัน` : "ไม่มีวันหยุด"}
                    </span>
                  </div>

                  <button
                    type="button"
                    onClick={() => handleSaveMonth(key)}
                    disabled={isSaving}
                    className={`px-3 py-1.5 text-xs font-semibold rounded-lg disabled:opacity-50 cursor-pointer transition-colors ${
                      isDirty
                        ? "bg-brand-500 hover:bg-brand-600 text-white shadow-xs"
                        : "bg-surface hover:bg-surface-subtle text-foreground-muted border border-border"
                    }`}
                  >
                    {isSaving ? "..." : isDirty ? "บันทึก*" : "บันทึก"}
                  </button>
                </div>

                <div className="grid grid-cols-7 gap-1">
                  {["อา", "จ", "อ", "พ", "พฤ", "ศ", "ส"].map((label, idx) => (
                    <div
                      key={label}
                      className={`text-center text-[10px] font-bold py-1 ${
                        idx === 0
                          ? "text-rose-500"
                          : idx === 6
                            ? "text-violet-500"
                            : "text-foreground-subtle"
                      }`}
                    >
                      {label}
                    </div>
                  ))}

                  {Array.from({
                    length: new Date(year, month - 1, 1).getDay(),
                  }).map((_, i) => (
                    <div key={`empty-${i}`} />
                  ))}

                  {Array.from({ length: daysInMonth }).map((_, i) => {
                    const day = i + 1;
                    const date = new Date(year, month - 1, day);
                    const dow = date.getDay();
                    const isWeekend = dow === 0 || dow === 6;
                    const isOff = isDayOff(key, day);

                    return (
                      <button
                        type="button"
                        key={day}
                        onClick={() => toggleDay(key, day)}
                        className={`h-8 rounded-lg text-xs font-semibold tabular-nums transition-all cursor-pointer active:scale-95 ${
                          isOff
                            ? "bg-violet-500 text-white shadow-xs ring-1 ring-violet-400"
                            : isWeekend
                              ? "bg-surface-subtle/90 text-foreground-subtle hover:bg-violet-50 hover:text-violet-700"
                              : "bg-surface text-foreground hover:bg-violet-50 border border-border/90"
                        }`}
                        title={
                          isOff
                            ? `${day}: วันหยุด (คลิกเพื่อยกเลิก)`
                            : `${day}: คลิกเพื่อตั้งเป็นวันหยุด`
                        }
                      >
                        {day}
                      </button>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Legend */}
      <div className="flex items-center flex-wrap gap-4 text-[11px] text-foreground-muted pt-1">
        <div className="flex items-center gap-1.5">
          <span className="w-3 h-3 rounded bg-violet-500" />
          <span>วันหยุด</span>
        </div>
        <div className="flex items-center gap-1.5">
          <span className="w-3 h-3 rounded bg-surface border border-border" />
          <span>วันเรียน</span>
        </div>
        <span className="text-foreground-subtle">
          คลิกเพื่อสลับวันหยุด → กดปุ่มบันทึกในแต่ละเดือน
        </span>
      </div>

      {toast && (
        <div
          role="status"
          className="fixed bottom-6 right-6 bg-foreground text-white text-xs font-medium px-4 py-3 rounded-xl shadow-[0_12px_32px_rgba(27,23,25,0.24)] border border-white/10 z-50 animate-fade-up"
        >
          {toast}
        </div>
      )}
    </div>
  );
}
