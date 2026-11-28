"use client";

import { useState } from "react";

interface CalendarEditorProps {
  initialStart: string;
  initialEnd: string;
}

export default function CalendarEditor({
  initialStart,
  initialEnd,
}: CalendarEditorProps) {
  const [start, setStart] = useState(initialStart);
  const [end, setEnd] = useState(initialEnd);
  const [saving, setSaving] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [dirty, setDirty] = useState(false);

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 2500);
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      const res = await fetch("/api/admin/calendar", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ start, end }),
      });
      if (!res.ok) throw new Error("Failed to save");
      showToast("บันทึกวันเปิด-ปิดภาคเรียนสำเร็จ");
      setDirty(false);
    } catch (err) {
      console.error(err);
      showToast("บันทึกล้มเหลว");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div>
          <label
            htmlFor="term-start-date"
            className="block text-xs font-semibold text-foreground-muted mb-1.5"
          >
            วันเปิดภาคเรียน (Start)
          </label>
          <input
            id="term-start-date"
            type="date"
            value={start}
            onChange={(e) => {
              setStart(e.target.value);
              setDirty(true);
            }}
            className="w-full px-3.5 py-2.5 border border-border rounded-xl bg-surface text-sm font-medium text-foreground tabular-nums focus:border-brand-500 focus:ring-2 focus:ring-brand-500/15 focus:outline-none"
          />
        </div>
        <div>
          <label
            htmlFor="term-end-date"
            className="block text-xs font-semibold text-foreground-muted mb-1.5"
          >
            วันปิดภาคเรียน (End)
          </label>
          <input
            id="term-end-date"
            type="date"
            value={end}
            onChange={(e) => {
              setEnd(e.target.value);
              setDirty(true);
            }}
            className="w-full px-3.5 py-2.5 border border-border rounded-xl bg-surface text-sm font-medium text-foreground tabular-nums focus:border-brand-500 focus:ring-2 focus:ring-brand-500/15 focus:outline-none"
          />
        </div>
      </div>

      <div className="flex items-center gap-3">
        <button
          type="button"
          onClick={handleSave}
          disabled={saving || !dirty}
          className="px-4 py-2 text-xs font-semibold bg-brand-500 text-white rounded-xl hover:bg-brand-600 disabled:opacity-45 disabled:cursor-not-allowed cursor-pointer transition-colors shadow-xs"
        >
          {saving ? "กำลังบันทึก..." : "บันทึกช่วงภาคเรียน"}
        </button>
        {dirty && (
          <span className="inline-flex items-center gap-1.5 text-xs text-amber-700 font-medium">
            <span className="h-1.5 w-1.5 rounded-full bg-amber-500" />
            มีการเปลี่ยนแปลงที่ยังไม่ได้บันทึก
          </span>
        )}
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
