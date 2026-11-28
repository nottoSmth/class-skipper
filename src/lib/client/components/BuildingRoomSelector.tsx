"use client";

import { collection, getDocs } from "firebase/firestore";
import { useEffect, useState } from "react";
import { singletonFirestorePublic } from "../singleton/client.firebasePublic";

interface RoomSelectorProps {
  value?: string;
  onChange?: (room: string) => void;
  disabled?: boolean;
}

export default function RoomSelector({
  value,
  onChange,
  disabled = false,
}: RoomSelectorProps) {
  const [mounted, setMounted] = useState(false);
  const [internalRoom, setInternalRoom] = useState(value || "67");
  const [allRooms, setAllRooms] = useState<string[]>([]);

  const selectedRoom = value !== undefined ? value : internalRoom;

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    async function fetchAllRoom() {
      try {
        const snapshot = await getDocs(
          collection(singletonFirestorePublic, "rooms")
        );
        const rooms: string[] = snapshot.docs.map((doc) => doc.id);
        setAllRooms(rooms);
      } catch (e) {
        console.error("Error fetching rooms:", e);
      }
    }
    fetchAllRoom();
  }, []);

  const handleChange = (newRoom: string) => {
    setInternalRoom(newRoom);
    if (onChange) {
      onChange(newRoom);
    }
  };

  const isDisabled = mounted ? disabled : false;

  return (
    <div className="flex items-center gap-3 bg-surface px-3.5 py-2.5 rounded-xl border border-border shadow-[0_1px_2px_rgba(27,23,25,0.03)]">
      <div className="flex flex-col shrink-0">
        <label
          htmlFor="room-select"
          className="text-[11px] font-semibold uppercase tracking-wider text-foreground-subtle leading-none"
        >
          ห้องเรียน
        </label>
        {isDisabled && (
          <span className="text-[10px] text-brand-600 font-medium mt-1 leading-none">
            ตามบัญชีผู้ใช้
          </span>
        )}
      </div>

      <div className="h-6 w-px bg-border shrink-0" />

      <div className="relative flex-1 sm:w-36 flex items-center">
        <select
          id="room-select"
          value={selectedRoom}
          onChange={(e) => handleChange(e.target.value)}
          disabled={isDisabled}
          className={`w-full appearance-none pl-3 pr-8 py-1.5 rounded-lg text-sm font-bold tabular-nums transition-colors ${
            isDisabled
              ? "bg-surface-subtle text-foreground-muted cursor-not-allowed"
              : "bg-brand-50/60 hover:bg-brand-50 text-brand-900 border border-brand-200/70 cursor-pointer focus:bg-surface"
          }`}
        >
          {allRooms.length === 0 ? (
            <option value={selectedRoom}>ห้อง {selectedRoom}</option>
          ) : (
            allRooms.map((r) => (
              <option key={r} value={r}>
                ห้อง {r}
              </option>
            ))
          )}
        </select>

        <span
          aria-hidden="true"
          className="pointer-events-none absolute right-2.5 text-foreground-subtle"
        >
          {isDisabled ? (
            <svg
              xmlns="http://www.w3.org/2000/svg"
              className="h-3.5 w-3.5 text-brand-500"
              viewBox="0 0 24 24"
              fill="currentColor"
            >
              <path
                fillRule="evenodd"
                d="M12 1a5 5 0 00-5 5v2H6a2 2 0 00-2 2v10a2 2 0 002 2h12a2 2 0 002-2V10a2 2 0 00-2-2h-1V6a5 5 0 00-5-5zm3 7V6a3 3 0 10-6 0v2h6zm-3 4a1 1 0 011 1v3a1 1 0 11-2 0v-3a1 1 0 011-1z"
                clipRule="evenodd"
              />
            </svg>
          ) : (
            <svg
              className="h-4 w-4 text-brand-600"
              fill="none"
              stroke="currentColor"
              strokeWidth={2}
              viewBox="0 0 24 24"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                d="M19 9l-7 7-7-7"
              />
            </svg>
          )}
        </span>
      </div>
    </div>
  );
}
