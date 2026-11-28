"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import { handleClientLogout } from "@/lib/client/auth";
import { useFirebaseContext } from "@/lib/client/context/firebaseContext";

type UserData = {
  username: string;
  role?: string;
};

export function Header() {
  const [scrolled, setScrolled] = useState(false);
  const [userData, setUserData] = useState<UserData | null>(null);
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);
  const pathname = usePathname();

  useEffect(() => {
    try {
      const stored = localStorage.getItem("userData");
      if (stored) {
        setUserData(JSON.parse(stored) as UserData);
      }
    } catch {
      setUserData(null);
    }
  }, []);

  const { setIsFirebaseReady } = useFirebaseContext();

  async function logout() {
    setMenuOpen(false);
    setIsFirebaseReady(false);
    await handleClientLogout("/login");
    setUserData(null);
  }

  useEffect(() => {
    const handleScroll = () => {
      setScrolled(window.scrollY > 12);
    };
    handleScroll();
    window.addEventListener("scroll", handleScroll, { passive: true });
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  useEffect(() => {
    if (!menuOpen) return;

    const handleClickOutside = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setMenuOpen(false);
    };

    document.addEventListener("mousedown", handleClickOutside);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [menuOpen]);

  const canAccessAdmin =
    userData?.role === "admin" || userData?.role === "privileged";

  const roleLabel =
    userData?.role === "admin"
      ? "Admin"
      : userData?.role === "privileged"
        ? "Privileged"
        : "นักเรียน";

  const initial = userData?.username
    ? userData.username.trim().charAt(0).toUpperCase()
    : "?";

  return (
    <header
      className={`w-full fixed top-0 left-0 z-50 transition-all duration-200 border-b ${
        scrolled
          ? "bg-surface/92 backdrop-blur-md border-border shadow-[0_2px_16px_rgba(27,23,25,0.06)]"
          : "bg-surface/80 backdrop-blur-md border-border/70"
      }`}
    >
      {/* Signature Triam Udom rose accent hairline */}
      <div className="h-[3px] w-full bg-brand-500" />

      <div className="max-w-7xl mx-auto h-15 px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-4">
        {/* Brand Identity */}
        <Link
          href="/"
          className="group flex items-center gap-2.5 focus-visible:rounded-lg"
        >
          <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-brand-500 text-white font-display font-extrabold text-sm tracking-tight shadow-[0_1px_2px_rgba(204,40,113,0.35)] transition-transform duration-200 group-hover:scale-[1.03]">
            67
          </span>
          <div className="flex items-baseline gap-2.5">
            <span className="font-display font-extrabold text-lg tracking-tight text-foreground">
              SixSeven
            </span>
            <span className="hidden sm:inline-block h-3.5 w-px bg-border-strong" />
            <span className="hidden sm:inline-block text-xs font-medium text-foreground-subtle">
              เตรียมอุดมศึกษา
            </span>
          </div>
        </Link>

        {/* Navigation & Account Controls */}
        <nav className="flex items-center gap-2 sm:gap-3">
          {pathname !== "/" && (
            <Link
              href="/"
              className="hidden sm:inline-flex items-center px-3 py-1.5 rounded-lg text-sm font-medium text-foreground-muted hover:text-foreground hover:bg-surface-subtle transition-colors"
            >
              หน้าหลัก
            </Link>
          )}

          {canAccessAdmin && (
            <Link
              href="/admin"
              className={`hidden md:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-sm font-medium transition-colors ${
                pathname.startsWith("/admin")
                  ? "bg-brand-50 text-brand-700"
                  : "text-foreground-muted hover:text-foreground hover:bg-surface-subtle"
              }`}
            >
              จัดการระบบ
            </Link>
          )}

          {userData ? (
            <div ref={menuRef} className="relative">
              <button
                type="button"
                onClick={() => setMenuOpen((prev) => !prev)}
                aria-expanded={menuOpen}
                aria-haspopup="menu"
                className={`flex items-center gap-2 rounded-xl pl-1.5 pr-2.5 py-1.5 border transition-all cursor-pointer ${
                  menuOpen
                    ? "bg-brand-50/70 border-brand-200 text-foreground"
                    : "bg-surface border-border hover:border-border-strong text-foreground"
                }`}
              >
                <span className="inline-flex h-7 w-7 items-center justify-center rounded-lg bg-brand-100 text-brand-700 font-display font-bold text-xs">
                  {initial}
                </span>
                <span className="text-sm font-semibold max-w-[120px] truncate">
                  {userData.username}
                </span>
                <svg
                  className={`h-4 w-4 text-foreground-subtle transition-transform duration-150 ${
                    menuOpen ? "rotate-180 text-brand-600" : ""
                  }`}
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
              </button>

              {menuOpen && (
                <div
                  role="menu"
                  className="absolute right-0 mt-2 w-60 overflow-hidden rounded-xl bg-surface border border-border shadow-[0_12px_32px_rgba(27,23,25,0.12)] animate-fade-up"
                >
                  <div className="px-4 py-3 bg-surface-subtle/60 border-b border-border flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <p className="text-[11px] font-medium text-foreground-subtle">
                        เข้าสู่ระบบในชื่อ
                      </p>
                      <p className="text-sm font-bold text-foreground truncate">
                        {userData.username}
                      </p>
                    </div>
                    <span
                      className={`shrink-0 text-[10px] font-semibold px-2 py-0.5 rounded-md border ${
                        userData.role === "admin"
                          ? "bg-brand-50 text-brand-700 border-brand-200"
                          : userData.role === "privileged"
                            ? "bg-amber-50 text-amber-800 border-amber-200"
                            : "bg-surface text-foreground-muted border-border"
                      }`}
                    >
                      {roleLabel}
                    </span>
                  </div>

                  <div className="p-1.5 space-y-0.5">
                    <Link
                      href="/"
                      role="menuitem"
                      onClick={() => setMenuOpen(false)}
                      className={`flex items-center justify-between px-3 py-2 rounded-lg text-sm font-medium transition-colors ${
                        pathname === "/"
                          ? "bg-brand-50 text-brand-700"
                          : "text-foreground-muted hover:text-foreground hover:bg-surface-subtle"
                      }`}
                    >
                      <span>ปฏิทินและโควตา</span>
                    </Link>

                    {canAccessAdmin && (
                      <Link
                        href="/admin"
                        role="menuitem"
                        onClick={() => setMenuOpen(false)}
                        className={`flex items-center justify-between px-3 py-2 rounded-lg text-sm font-medium transition-colors ${
                          pathname.startsWith("/admin")
                            ? "bg-brand-50 text-brand-700"
                            : "text-foreground-muted hover:text-foreground hover:bg-surface-subtle"
                        }`}
                      >
                        <span>Admin Panel</span>
                      </Link>
                    )}

                    <Link
                      href="/settings"
                      role="menuitem"
                      onClick={() => setMenuOpen(false)}
                      className={`flex items-center justify-between px-3 py-2 rounded-lg text-sm font-medium transition-colors ${
                        pathname === "/settings"
                          ? "bg-brand-50 text-brand-700"
                          : "text-foreground-muted hover:text-foreground hover:bg-surface-subtle"
                      }`}
                    >
                      <span>ตั้งค่าบัญชี</span>
                    </Link>
                  </div>

                  <div className="p-1.5 border-t border-border">
                    <button
                      type="button"
                      role="menuitem"
                      onClick={logout}
                      className="w-full flex items-center gap-2 px-3 py-2 rounded-lg text-left text-sm font-medium text-rose-600 hover:bg-rose-50 transition-colors cursor-pointer"
                    >
                      ออกจากระบบ
                    </button>
                  </div>
                </div>
              )}
            </div>
          ) : pathname === "/login" ? (
            <Link
              href="/"
              className="inline-flex items-center px-3.5 py-2 rounded-xl text-sm font-semibold text-foreground-muted hover:text-foreground bg-surface-subtle hover:bg-border/60 transition-colors"
            >
              กลับหน้าหลัก
            </Link>
          ) : (
            <Link
              href="/login"
              className="inline-flex items-center px-4 py-2 rounded-xl text-sm font-semibold bg-brand-500 hover:bg-brand-600 active:scale-[0.98] text-white shadow-[0_1px_2px_rgba(204,40,113,0.3)] transition-all"
            >
              เข้าสู่ระบบ
            </Link>
          )}
        </nav>
      </div>
    </header>
  );
}
