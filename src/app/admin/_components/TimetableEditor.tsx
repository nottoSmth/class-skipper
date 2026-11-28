"use client";

import { useState, useEffect, useCallback } from "react";

const DAYS = [
  { en: "Monday", th: "จันทร์" },
  { en: "Tuesday", th: "อังคาร" },
  { en: "Wednesday", th: "พุธ" },
  { en: "Thursday", th: "พฤหัสบดี" },
  { en: "Friday", th: "ศุกร์" },
];
const PERIODS = [
  { id: 1, time: "07:50–08:40" },
  { id: 2, time: "08:40–09:30" },
  { id: 3, time: "09:40–10:30" },
  { id: 4, time: "10:30–11:20" },
  { id: 5, time: "12:20–13:10" },
  { id: 6, time: "13:10–14:00" },
  { id: 7, time: "14:10–15:00" },
  { id: 8, time: "15:00–15:50" },
];

interface PeriodData {
  id: string;
  subject: string;
  teacher: string;
}

type TimetableData = Record<string, Record<string, PeriodData>>;

interface TimetableEditorProps {
  roomId: string;
  allRoomIds: string[];
  canSwitchRoom: boolean;
  onRoomsChange?: (newRooms: string[]) => void;
}

export default function TimetableEditor({
  roomId: initialRoomId,
  allRoomIds: initialAllRoomIds,
  canSwitchRoom,
  onRoomsChange,
}: TimetableEditorProps) {
  const [roomId, setRoomId] = useState(initialRoomId);
  const [allRoomIds, setAllRoomIds] = useState(initialAllRoomIds);
  const [timetable, setTimetable] = useState<TimetableData>({});
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState<string | null>(null);
  const [editCell, setEditCell] = useState<{
    dayId: string;
    periodId: string;
    data: PeriodData;
  } | null>(null);
  const [addingRoom, setAddingRoom] = useState(false);
  const [newRoomInput, setNewRoomInput] = useState("");
  const [toast, setToast] = useState<string | null>(null);

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 2500);
  };

  const fetchTimetable = useCallback(async () => {
    if (!roomId) {
      setTimetable({});
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const res = await fetch(`/api/admin/timetable?roomId=${roomId}`);
      if (!res.ok) throw new Error("Failed to fetch");
      const data = await res.json();
      setTimetable(data.timetable || {});
    } catch (err) {
      console.error(err);
      showToast("โหลดข้อมูลตารางเรียนล้มเหลว");
    } finally {
      setLoading(false);
    }
  }, [roomId]);

  useEffect(() => {
    fetchTimetable();
  }, [fetchTimetable]);

  const handleSave = async (
    dayId: string,
    periodId: string,
    data: PeriodData | null
  ) => {
    const key = `${dayId}-${periodId}`;
    setSaving(key);
    try {
      const res = await fetch("/api/admin/timetable", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ roomId, dayId, periodId, data }),
      });
      if (!res.ok) throw new Error("Failed to save");

      setTimetable((prev) => {
        const next = { ...prev };
        next[dayId] = { ...(next[dayId] || {}) };
        if (data === null) {
          delete next[dayId][periodId];
        } else {
          next[dayId][periodId] = data;
        }
        return next;
      });
      showToast("บันทึกตารางเรียนสำเร็จ");
      setEditCell(null);
    } catch (err) {
      console.error(err);
      showToast("บันทึกล้มเหลว");
    } finally {
      setSaving(null);
    }
  };

  const handleCreateRoom = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newRoomInput.trim();
    if (!trimmed) return;
    if (allRoomIds.includes(trimmed)) {
      showToast("ห้องนี้มีอยู่แล้ว");
      return;
    }

    try {
      const res = await fetch("/api/admin/rooms", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ roomId: trimmed }),
      });
      if (!res.ok) throw new Error("Failed to add room");
      const newRooms = [...allRoomIds, trimmed].sort();
      setAllRoomIds(newRooms);
      setRoomId(trimmed);
      setNewRoomInput("");
      setAddingRoom(false);
      if (onRoomsChange) onRoomsChange(newRooms);
      showToast(`เพิ่มห้อง ${trimmed} สำเร็จ`);
    } catch (err) {
      console.error(err);
      showToast("เพิ่มห้องล้มเหลว");
    }
  };

  const handleDeleteRoom = async () => {
    if (!roomId) return;
    if (!confirm(`คุณแน่ใจหรือไม่ว่าต้องการลบห้อง ${roomId}?`)) return;

    try {
      const res = await fetch(`/api/admin/rooms?roomId=${roomId}`, {
        method: "DELETE",
      });
      if (!res.ok) throw new Error("Failed to delete room");
      const newRooms = allRoomIds.filter((r) => r !== roomId);
      setAllRoomIds(newRooms);
      if (newRooms.length > 0) {
        setRoomId(newRooms[0]);
      } else {
        setRoomId("");
        setTimetable({});
      }
      if (onRoomsChange) onRoomsChange(newRooms);
      showToast(`ลบห้อง ${roomId} สำเร็จ`);
    } catch (err) {
      console.error(err);
      showToast("ลบห้องล้มเหลว");
    }
  };

  return (
    <div className="space-y-5">
      {/* Room Management Toolbar */}
      {canSwitchRoom && (
        <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-border/80">
          <div className="flex flex-wrap items-center gap-2.5">
            <label
              htmlFor="admin-room-select"
              className="text-xs font-semibold text-foreground-muted"
            >
              เลือกห้องเรียน:
            </label>
            <select
              id="admin-room-select"
              value={roomId}
              onChange={(e) => {
                setRoomId(e.target.value);
                setEditCell(null);
              }}
              className="px-3 py-2 border border-border rounded-xl bg-surface text-sm font-semibold text-foreground focus:border-brand-500 focus:ring-2 focus:ring-brand-500/15 focus:outline-none tabular-nums"
            >
              {allRoomIds.map((r) => (
                <option key={r} value={r}>
                  ห้อง {r}
                </option>
              ))}
            </select>

            {addingRoom ? (
              <form
                onSubmit={handleCreateRoom}
                className="flex items-center gap-1.5"
              >
                <input
                  type="text"
                  value={newRoomInput}
                  onChange={(e) => setNewRoomInput(e.target.value)}
                  placeholder="ชื่อห้อง เช่น 67"
                  autoFocus
                  className="w-36 px-3 py-1.5 text-xs border border-brand-300 rounded-lg bg-surface text-foreground focus:border-brand-500 focus:ring-2 focus:ring-brand-500/15 focus:outline-none"
                />
                <button
                  type="submit"
                  className="px-3 py-1.5 text-xs font-semibold bg-brand-500 hover:bg-brand-600 text-white rounded-lg cursor-pointer transition-colors"
                >
                  สร้าง
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setAddingRoom(false);
                    setNewRoomInput("");
                  }}
                  className="px-2.5 py-1.5 text-xs font-medium bg-surface-subtle hover:bg-border/70 text-foreground-muted rounded-lg cursor-pointer transition-colors"
                >
                  ยกเลิก
                </button>
              </form>
            ) : (
              <button
                type="button"
                onClick={() => setAddingRoom(true)}
                className="px-3 py-2 text-xs font-semibold bg-brand-50 hover:bg-brand-100 text-brand-700 rounded-xl transition-colors border border-brand-200/80 cursor-pointer"
              >
                + เพิ่มห้อง
              </button>
            )}
          </div>

          <button
            type="button"
            onClick={handleDeleteRoom}
            disabled={!roomId}
            className="px-3 py-2 text-xs font-semibold bg-surface hover:bg-rose-50 text-rose-600 rounded-xl transition-colors border border-rose-200 disabled:opacity-40 cursor-pointer"
          >
            ลบห้องนี้
          </button>
        </div>
      )}

      {loading ? (
        <div className="py-12 flex flex-col items-center justify-center gap-3 text-sm text-foreground-subtle">
          <div className="h-6 w-6 rounded-full border-2 border-brand-200 border-t-brand-500 animate-spin" />
          <span>กำลังโหลดตารางเรียน...</span>
        </div>
      ) : (
        <div className="overflow-x-auto rounded-xl border border-border">
          <table className="w-full text-sm border-collapse">
            <thead>
              <tr className="bg-surface-subtle/70">
                <th className="sticky left-0 z-10 bg-surface-subtle px-3 py-3 text-center text-xs font-bold text-foreground-muted border-b border-r border-border w-28 min-w-[104px]">
                  วัน / คาบ
                </th>
                {PERIODS.map((p, idx) => (
                  <th
                    key={p.id}
                    className={`px-2.5 py-3 text-center border-b border-border min-w-[138px] ${
                      idx < PERIODS.length - 1 ? "border-r" : ""
                    } ${
                      p.id === 2 || p.id === 4 || p.id === 6
                        ? "border-r-2 border-r-border-strong/70"
                        : ""
                    }`}
                  >
                    <div className="text-xs font-bold text-foreground tabular-nums">
                      คาบ {p.id}
                    </div>
                    <div className="text-[10px] font-mono font-medium text-foreground-subtle tabular-nums mt-0.5">
                      {p.time}
                    </div>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {DAYS.map((day, dayIdx) => {
                const dayId = String(dayIdx + 1);
                return (
                  <tr key={day.en}>
                    <td className="sticky left-0 z-10 px-3 py-3 text-center bg-surface-subtle/95 border-r border-border align-middle">
                      <div className="text-xs font-bold text-foreground">
                        {day.th}
                      </div>
                      <div className="text-[10px] font-medium text-foreground-subtle mt-0.5">
                        {day.en}
                      </div>
                    </td>
                    {PERIODS.map((p, pIdx) => {
                      const periodId = String(p.id);
                      const cell = timetable[dayId]?.[periodId];
                      const isEditing =
                        editCell?.dayId === dayId &&
                        editCell?.periodId === periodId;
                      const isSaving = saving === `${dayId}-${periodId}`;

                      return (
                        <td
                          key={periodId}
                          className={`p-2 align-top min-w-[138px] transition-colors ${
                            pIdx < PERIODS.length - 1 ? "border-r border-border" : ""
                          } ${
                            p.id === 2 || p.id === 4 || p.id === 6
                              ? "border-r-2 border-r-border-strong/70"
                              : ""
                          } ${
                            isEditing
                              ? "bg-brand-50/70 ring-2 ring-brand-400 ring-inset"
                              : cell
                                ? "bg-surface hover:bg-surface-subtle/50"
                                : "bg-surface/40 hover:bg-surface-subtle/60"
                          }`}
                        >
                          {isEditing ? (
                            <EditForm
                              initial={editCell!.data}
                              isSaving={isSaving}
                              onSave={(data) =>
                                handleSave(dayId, periodId, data)
                              }
                              onDelete={() =>
                                handleSave(dayId, periodId, null)
                              }
                              onCancel={() => setEditCell(null)}
                            />
                          ) : cell ? (
                            <button
                              type="button"
                              onClick={() =>
                                setEditCell({
                                  dayId,
                                  periodId,
                                  data: {
                                    id: cell.id || "",
                                    subject: cell.subject || "",
                                    teacher: cell.teacher || "",
                                  },
                                })
                              }
                              className="w-full text-left group cursor-pointer space-y-0.5 p-1 rounded-lg"
                            >
                              <div className="text-xs font-bold text-foreground group-hover:text-brand-700 transition-colors leading-snug">
                                {cell.subject || "—"}
                              </div>
                              {cell.id && (
                                <div className="text-[10px] text-foreground-subtle font-mono">
                                  {cell.id}
                                </div>
                              )}
                              {cell.teacher && (
                                <div className="text-[10px] text-foreground-muted">
                                  {cell.teacher}
                                </div>
                              )}
                            </button>
                          ) : (
                            <button
                              type="button"
                              aria-label={`เพิ่มวิชา วัน${day.th} คาบ ${p.id}`}
                              onClick={() =>
                                setEditCell({
                                  dayId,
                                  periodId,
                                  data: {
                                    id: "",
                                    subject: "",
                                    teacher: "",
                                  },
                                })
                              }
                              className="w-full h-full min-h-[54px] flex items-center justify-center rounded-lg text-border-strong hover:text-brand-500 hover:bg-brand-50/50 transition-colors cursor-pointer"
                            >
                              <svg
                                className="w-4 h-4"
                                fill="none"
                                stroke="currentColor"
                                viewBox="0 0 24 24"
                              >
                                <path
                                  strokeLinecap="round"
                                  strokeLinejoin="round"
                                  strokeWidth={2}
                                  d="M12 4v16m8-8H4"
                                />
                              </svg>
                            </button>
                          )}
                        </td>
                      );
                    })}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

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

function EditForm({
  initial,
  isSaving,
  onSave,
  onDelete,
  onCancel,
}: {
  initial: PeriodData;
  isSaving: boolean;
  onSave: (data: PeriodData) => void;
  onDelete: () => void;
  onCancel: () => void;
}) {
  const [subject, setSubject] = useState(initial.subject);
  const [id, setId] = useState(initial.id);
  const [teacher, setTeacher] = useState(initial.teacher);
  const hasContent = initial.subject || initial.id || initial.teacher;

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Escape") onCancel();
  };

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        onSave({ id, subject, teacher });
      }}
      onKeyDown={handleKeyDown}
      className="flex flex-col gap-1.5"
    >
      <input
        type="text"
        value={subject}
        onChange={(e) => setSubject(e.target.value)}
        placeholder="ชื่อวิชา"
        className="w-full px-2.5 py-1.5 text-xs border border-border rounded-lg bg-surface text-foreground focus:border-brand-500 focus:ring-1 focus:ring-brand-500 focus:outline-none"
        autoFocus
      />
      <input
        type="text"
        value={id}
        onChange={(e) => setId(e.target.value)}
        placeholder="รหัสวิชา"
        className="w-full px-2.5 py-1.5 text-xs border border-border rounded-lg bg-surface text-foreground focus:border-brand-500 focus:ring-1 focus:ring-brand-500 focus:outline-none font-mono"
      />
      <input
        type="text"
        value={teacher}
        onChange={(e) => setTeacher(e.target.value)}
        placeholder="ผู้สอน"
        className="w-full px-2.5 py-1.5 text-xs border border-border rounded-lg bg-surface text-foreground focus:border-brand-500 focus:ring-1 focus:ring-brand-500 focus:outline-none"
      />
      <div className="flex gap-1 mt-1">
        <button
          type="submit"
          disabled={isSaving}
          className="flex-1 px-2 py-1.5 text-[11px] font-semibold bg-brand-500 text-white rounded-lg hover:bg-brand-600 disabled:opacity-50 cursor-pointer transition-colors"
        >
          {isSaving ? "..." : "บันทึก"}
        </button>
        {hasContent && (
          <button
            type="button"
            onClick={onDelete}
            disabled={isSaving}
            className="px-2 py-1.5 text-[11px] font-semibold bg-rose-50 text-rose-600 border border-rose-200 rounded-lg hover:bg-rose-100 disabled:opacity-50 cursor-pointer transition-colors"
          >
            ลบ
          </button>
        )}
        <button
          type="button"
          onClick={onCancel}
          className="px-2 py-1.5 text-[11px] font-medium bg-surface-subtle text-foreground-muted rounded-lg hover:bg-border/70 cursor-pointer transition-colors"
        >
          ยกเลิก
        </button>
      </div>
    </form>
  );
}
