"use client";

import { useState } from "react";
import Link from "next/link";
import { FaEye, FaEyeSlash } from "react-icons/fa";
import { Header } from "@/lib/client/components/Components";

export default function SettingsPage() {
  const [oldPassword, setOldPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showOld, setShowOld] = useState(false);
  const [showNew, setShowNew] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [loading, setLoading] = useState(false);
  const [success, setSuccess] = useState(false);

  const [oldPasswordError, setOldPasswordError] = useState<string | null>(null);
  const [touched, setTouched] = useState({ old: false, new: false, confirm: false });

  const oldErr =
    touched.old && !oldPassword ? "กรุณากรอกรหัสผ่านเดิม" : oldPasswordError;
  const newErr =
    touched.new && !newPassword
      ? "กรุณากรอกรหัสผ่านใหม่"
      : touched.new && newPassword.length < 6
        ? "รหัสผ่านต้องมีอย่างน้อย 6 ตัวอักษร"
        : null;
  const confirmErr =
    touched.confirm && !confirmPassword
      ? "กรุณายืนยันรหัสผ่านใหม่"
      : touched.confirm && confirmPassword !== newPassword
        ? "รหัสผ่านไม่ตรงกัน"
        : null;

  const hasMinLength = newPassword.length >= 6;
  const passwordsMatch =
    confirmPassword.length > 0 && confirmPassword === newPassword;
  const isValid = !!oldPassword && hasMinLength && confirmPassword === newPassword;

  const handleChangePassword = async () => {
    setTouched({ old: true, new: true, confirm: true });
    setOldPasswordError(null);
    setSuccess(false);
    if (!isValid) return;

    setLoading(true);
    try {
      const res = await fetch("/api/user/change-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ oldPassword, newPassword }),
      });
      const data = await res.json();
      if (!res.ok) {
        setOldPasswordError(data.error || "เกิดข้อผิดพลาด");
      } else {
        setSuccess(true);
        setOldPassword("");
        setNewPassword("");
        setConfirmPassword("");
        setTouched({ old: false, new: false, confirm: false });
      }
    } catch {
      setOldPasswordError("ไม่สามารถเชื่อมต่อเซิร์ฟเวอร์ได้");
    } finally {
      setLoading(false);
    }
  };

  const inputBase =
    "w-full pl-3.5 pr-11 py-2.5 border rounded-xl text-sm bg-surface text-foreground placeholder:text-foreground-subtle/60 focus:outline-none focus:ring-2 transition-all";
  const inputOk = "border-border focus:border-brand-500 focus:ring-brand-500/15";
  const inputBad = "border-rose-300 bg-rose-50/40 focus:border-rose-500 focus:ring-rose-500/15";

  return (
    <div className="min-h-screen bg-background">
      <Header />

      <main className="max-w-xl mx-auto pt-26 pb-20 px-4 sm:px-6 animate-fade-up">
        <div className="mb-7 space-y-2">
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-foreground-subtle hover:text-brand-600 transition-colors"
          >
            <span>←</span>
            <span>กลับหน้าปฏิทิน</span>
          </Link>
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-brand-600">
              Account Security
            </p>
            <h1 className="text-2xl sm:text-3xl font-bold text-foreground tracking-tight mt-0.5">
              ตั้งค่าบัญชี
            </h1>
            <p className="text-sm text-foreground-muted mt-1">
              อัปเดตรหัสผ่านสำหรับเข้าสู่ระบบ SixSeven
            </p>
          </div>
        </div>

        <section className="bg-surface rounded-2xl border border-border shadow-[0_1px_4px_rgba(27,23,25,0.04)] overflow-hidden">
          <div className="px-6 py-4 border-b border-border bg-surface-subtle/40 flex items-center justify-between">
            <div>
              <h2 className="text-base font-bold text-foreground">
                เปลี่ยนรหัสผ่าน
              </h2>
              <p className="text-xs text-foreground-subtle mt-0.5">
                กรอกรหัสผ่านเดิมเพื่อยืนยันตัวตนก่อนตั้งรหัสผ่านใหม่
              </p>
            </div>
          </div>

          <form
            autoComplete="off"
            onSubmit={(e) => {
              e.preventDefault();
              handleChangePassword();
            }}
            className="p-6 space-y-5"
          >
            {/* Old password */}
            <div>
              <label
                htmlFor="old-password"
                className="block text-xs font-semibold text-foreground-muted mb-1.5"
              >
                รหัสผ่านเดิม
              </label>
              <div className="relative">
                <input
                  id="old-password"
                  type={showOld ? "text" : "password"}
                  value={oldPassword}
                  onChange={(e) => {
                    setOldPassword(e.target.value);
                    setOldPasswordError(null);
                  }}
                  onBlur={() => setTouched((t) => ({ ...t, old: true }))}
                  autoComplete="current-password"
                  className={`${inputBase} ${oldErr ? inputBad : inputOk}`}
                  placeholder="กรอกรหัสผ่านเดิม"
                />
                <button
                  type="button"
                  onClick={() => setShowOld((v) => !v)}
                  aria-label={showOld ? "ซ่อนรหัสผ่านเดิม" : "แสดงรหัสผ่านเดิม"}
                  className="absolute right-3 top-1/2 -translate-y-1/2 p-1.5 rounded-lg text-foreground-subtle hover:text-foreground hover:bg-surface-subtle transition-colors cursor-pointer"
                >
                  {showOld ? <FaEyeSlash size={14} /> : <FaEye size={14} />}
                </button>
              </div>
              {oldErr && <p className="text-xs text-rose-600 mt-1.5">{oldErr}</p>}
            </div>

            <div className="border-t border-border/70 pt-5 space-y-5">
              {/* New password */}
              <div>
                <label
                  htmlFor="new-password"
                  className="block text-xs font-semibold text-foreground-muted mb-1.5"
                >
                  รหัสผ่านใหม่
                </label>
                <div className="relative">
                  <input
                    id="new-password"
                    type={showNew ? "text" : "password"}
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    onBlur={() => setTouched((t) => ({ ...t, new: true }))}
                    autoComplete="new-password"
                    className={`${inputBase} ${newErr ? inputBad : inputOk}`}
                    placeholder="อย่างน้อย 6 ตัวอักษร"
                  />
                  <button
                    type="button"
                    onClick={() => setShowNew((v) => !v)}
                    aria-label={showNew ? "ซ่อนรหัสผ่านใหม่" : "แสดงรหัสผ่านใหม่"}
                    className="absolute right-3 top-1/2 -translate-y-1/2 p-1.5 rounded-lg text-foreground-subtle hover:text-foreground hover:bg-surface-subtle transition-colors cursor-pointer"
                  >
                    {showNew ? <FaEyeSlash size={14} /> : <FaEye size={14} />}
                  </button>
                </div>
                {newErr && <p className="text-xs text-rose-600 mt-1.5">{newErr}</p>}
              </div>

              {/* Confirm password */}
              <div>
                <label
                  htmlFor="confirm-password"
                  className="block text-xs font-semibold text-foreground-muted mb-1.5"
                >
                  ยืนยันรหัสผ่านใหม่
                </label>
                <div className="relative">
                  <input
                    id="confirm-password"
                    type={showConfirm ? "text" : "password"}
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    onBlur={() => setTouched((t) => ({ ...t, confirm: true }))}
                    autoComplete="new-password"
                    className={`${inputBase} ${confirmErr ? inputBad : inputOk}`}
                    placeholder="กรอกรหัสผ่านใหม่อีกครั้ง"
                  />
                  <button
                    type="button"
                    onClick={() => setShowConfirm((v) => !v)}
                    aria-label={
                      showConfirm ? "ซ่อนยืนยันรหัสผ่าน" : "แสดงยืนยันรหัสผ่าน"
                    }
                    className="absolute right-3 top-1/2 -translate-y-1/2 p-1.5 rounded-lg text-foreground-subtle hover:text-foreground hover:bg-surface-subtle transition-colors cursor-pointer"
                  >
                    {showConfirm ? <FaEyeSlash size={14} /> : <FaEye size={14} />}
                  </button>
                </div>
                {confirmErr && (
                  <p className="text-xs text-rose-600 mt-1.5">{confirmErr}</p>
                )}
              </div>

              {/* Live Requirement Checklist */}
              <div className="flex flex-wrap gap-x-5 gap-y-1.5 text-xs pt-0.5">
                <span
                  className={`inline-flex items-center gap-1.5 transition-colors ${
                    hasMinLength ? "text-emerald-700 font-medium" : "text-foreground-subtle"
                  }`}
                >
                  <span
                    className={`h-1.5 w-1.5 rounded-full ${
                      hasMinLength ? "bg-emerald-500" : "bg-border-strong"
                    }`}
                  />
                  อย่างน้อย 6 ตัวอักษร
                </span>
                <span
                  className={`inline-flex items-center gap-1.5 transition-colors ${
                    passwordsMatch ? "text-emerald-700 font-medium" : "text-foreground-subtle"
                  }`}
                >
                  <span
                    className={`h-1.5 w-1.5 rounded-full ${
                      passwordsMatch ? "bg-emerald-500" : "bg-border-strong"
                    }`}
                  />
                  รหัสผ่านใหม่ตรงกัน
                </span>
              </div>
            </div>

            {/* Success banner */}
            {success && (
              <div
                role="status"
                className="flex items-center gap-2.5 bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-medium px-4 py-3 rounded-xl"
              >
                <svg
                  className="w-4 h-4 shrink-0 text-emerald-600"
                  fill="none"
                  stroke="currentColor"
                  viewBox="0 0 24 24"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M5 13l4 4L19 7"
                  />
                </svg>
                <span>เปลี่ยนรหัสผ่านสำเร็จเรียบร้อยแล้ว</span>
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="w-full py-3 text-sm font-semibold bg-brand-500 hover:bg-brand-600 text-white rounded-xl disabled:opacity-50 transition-all active:scale-[0.99] shadow-[0_2px_8px_rgba(204,40,113,0.25)] cursor-pointer"
            >
              {loading ? "กำลังบันทึก..." : "บันทึกรหัสผ่านใหม่"}
            </button>
          </form>
        </section>

        <p className="text-center text-xs text-foreground-subtle mt-8">
          หากพบปัญหาติดต่อเจ้ปูน ห้อง 76 ตึกศิลปะ
        </p>
      </main>
    </div>
  );
}
