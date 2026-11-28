"use client";

import { useEffect, useState } from "react";
import Link from "next/link";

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

type FooterProps = {
  /** Show a warning when the visitor is not logged in. */
  showLoginWarning?: boolean;
};

export default function Footer({ showLoginWarning = false }: FooterProps) {
  // Render the warning only after mount so server-rendered HTML matches first
  // client paint and never flashes for logged-in users.
  const [mounted, setMounted] = useState(false);
  const [isLoggedIn, setIsLoggedIn] = useState(false);

  useEffect(() => {
    setIsLoggedIn(!!getStoredUsername());
    setMounted(true);
  }, []);

  return (
    <footer className="border-t border-border bg-surface/70">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-5 flex flex-col items-center justify-center gap-2 text-center">
        {showLoginWarning && mounted && !isLoggedIn && (
          <p className="inline-flex flex-wrap items-center justify-center gap-x-1.5 gap-y-0.5 text-xs font-semibold text-rose-600">
            <span>
              กรุณาเข้าสู่ระบบก่อน หากไม่เข้าสู่ระบบ การเปลี่ยนแปลงจะไม่ถูกบันทึก
            </span>
            <Link
              href="/login"
              className="underline underline-offset-2 hover:text-rose-700 transition-colors"
            >
              เข้าสู่ระบบ
            </Link>
          </p>
        )}
        <p className="text-xs text-foreground-subtle">
          หากพบปัญหาติดต่อเจ้ปูน ห้อง 76 ตึกศิลปะ
        </p>
      </div>
    </footer>
  );
}
