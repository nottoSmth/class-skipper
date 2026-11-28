"use client";

import { useFirebaseContext } from "@/lib/client/context/firebaseContext";
import { useState } from "react";
import { useRouter } from "next/navigation";
import {
  FaUser,
  FaLock,
  FaEye,
  FaEyeSlash,
  FaSpinner,
} from "react-icons/fa";
import { Header } from "@/lib/client/components/Components";
import Footer from "@/lib/client/components/Footer";
import { logInToFirebase } from "@/lib/client/client.firebaseTokenFetcher";

export default function AuthPage() {
  const { setIsFirebaseReady } = useFirebaseContext();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const router = useRouter();

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!username.trim() || !password) {
      setError("กรุณากรอกชื่อผู้ใช้และรหัสผ่านให้ครบถ้วน");
      return;
    }

    setLoading(true);

    try {
      const res = await fetch("/api/login", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          username,
          password,
        }),
      });

      const data = await res.json();

      if (!res.ok) {
        if (data?.error === "Invalid credentials") {
          setError("ชื่อผู้ใช้หรือรหัสผ่านไม่ถูกต้อง");
        } else {
          setError(data?.error || "เข้าสู่ระบบไม่สำเร็จ กรุณาลองใหม่อีกครั้ง");
        }
        return;
      }

      localStorage.setItem("userData", JSON.stringify(data));
      logInToFirebase(setIsFirebaseReady);
      router.push("/");
    } catch (err) {
      console.error(err);
      setError("ไม่สามารถเชื่อมต่อเซิร์ฟเวอร์ได้ กรุณาลองใหม่อีกครั้ง");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-background flex flex-col">
      <Header />

      <main className="flex-1 flex items-center justify-center px-4 pt-24 pb-16">
        <div className="w-full max-w-4xl grid grid-cols-1 md:grid-cols-12 rounded-2xl border border-border bg-surface shadow-[0_10px_38px_rgba(27,23,25,0.06)] overflow-hidden animate-fade-up">
          {/* Left Editorial Identity Panel */}
          <div className="md:col-span-5 bg-brand-50/75 border-b md:border-b-0 md:border-r border-brand-200/70 p-7 sm:p-9 flex flex-col justify-between gap-8">
            <div className="space-y-4">
              <div className="inline-flex items-center gap-2.5">
                <span className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-brand-500 text-white font-display font-extrabold text-sm tracking-tight shadow-[0_2px_6px_rgba(204,40,113,0.3)]">
                  67
                </span>
                <span className="font-display font-extrabold text-lg tracking-tight text-foreground">
                  SixSeven
                </span>
              </div>

              <div className="space-y-1.5">
                <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-brand-700">
                  โรงเรียนเตรียมอุดมศึกษา
                </p>
                <h1 className="text-2xl sm:text-[26px] font-bold text-foreground tracking-tight leading-snug">
                  ระบบช่วยหาวันโดดเรียน
                </h1>
                <p className="text-sm text-foreground-muted leading-relaxed">
                  เช็กประวัติการเข้าเรียนรายคาบและคำนวณโควตาวันลาที่เหลืออยู่แบบเรียลไทม์
                </p>
              </div>
            </div>

            {/* Functional 80/20 Rule Visual Motif */}
            <div className="space-y-4 pt-5 border-t border-brand-200/80">
              <div className="space-y-2">
                <div className="flex items-center justify-between text-xs font-semibold tabular-nums">
                  <span className="text-foreground">เกณฑ์เวลาเรียนขั้นต่ำ</span>
                  <span className="text-brand-700">80% / โควตาลา 20%</span>
                </div>
                <div className="h-2.5 w-full rounded-full bg-surface border border-brand-200/80 overflow-hidden flex">
                  <div className="w-4/5 bg-emerald-500/85 h-full" />
                  <div className="w-1/5 bg-brand-500 h-full" />
                </div>
              </div>

              <ul className="space-y-2 text-xs text-foreground-muted">
                <li className="flex items-start gap-2">
                  <span className="mt-1.5 h-1.5 w-1.5 rounded-full bg-brand-500 shrink-0" />
                  <span>ซิงก์ข้อมูลการเช็กชื่ออัตโนมัติผ่านบัญชีของคุณ</span>
                </li>
                <li className="flex items-start gap-2">
                  <span className="mt-1.5 h-1.5 w-1.5 rounded-full bg-brand-500 shrink-0" />
                  <span>เชื่อมต่อตารางเรียนและวันหยุดประจำภาคเรียนตรงตามห้อง</span>
                </li>
              </ul>
            </div>
          </div>

          {/* Right Sign-In Form Panel */}
          <div className="md:col-span-7 p-7 sm:p-10 flex flex-col justify-center">
            <div className="mb-7">
              <h2 className="text-2xl font-bold text-foreground tracking-tight">
                เข้าสู่ระบบ
              </h2>
              <p className="text-sm text-foreground-muted mt-1">
                กรอกชื่อผู้ใช้และรหัสผ่านเพื่อเข้าถึงข้อมูลห้องเรียนของคุณ
              </p>
            </div>

            <form onSubmit={handleLogin} className="space-y-5" noValidate>
              {/* Username */}
              <div>
                <label
                  htmlFor="login-username"
                  className="block text-xs font-semibold text-foreground-muted mb-1.5"
                >
                  ชื่อผู้ใช้
                </label>
                <div className="relative">
                  <FaUser
                    aria-hidden="true"
                    className="absolute left-3.5 top-1/2 -translate-y-1/2 text-foreground-subtle text-xs"
                  />
                  <input
                    id="login-username"
                    type="text"
                    placeholder="เช่น student01"
                    value={username}
                    onChange={(e) => {
                      setUsername(e.target.value);
                      if (error) setError(null);
                    }}
                    required
                    autoFocus
                    autoComplete="username"
                    className="w-full pl-10 pr-4 py-3 rounded-xl border border-border bg-surface text-sm text-foreground placeholder:text-foreground-subtle/60 focus:border-brand-500 focus:ring-2 focus:ring-brand-500/15 focus:outline-none transition-all"
                  />
                </div>
              </div>

              {/* Password */}
              <div>
                <label
                  htmlFor="login-password"
                  className="block text-xs font-semibold text-foreground-muted mb-1.5"
                >
                  รหัสผ่าน
                </label>
                <div className="relative">
                  <FaLock
                    aria-hidden="true"
                    className="absolute left-3.5 top-1/2 -translate-y-1/2 text-foreground-subtle text-xs"
                  />
                  <input
                    id="login-password"
                    type={showPassword ? "text" : "password"}
                    placeholder="กรอกรหัสผ่านของคุณ"
                    value={password}
                    onChange={(e) => {
                      setPassword(e.target.value);
                      if (error) setError(null);
                    }}
                    required
                    autoComplete="current-password"
                    className="w-full pl-10 pr-11 py-3 rounded-xl border border-border bg-surface text-sm text-foreground placeholder:text-foreground-subtle/60 focus:border-brand-500 focus:ring-2 focus:ring-brand-500/15 focus:outline-none transition-all"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((v) => !v)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 p-1.5 rounded-lg text-foreground-subtle hover:text-foreground hover:bg-surface-subtle transition-colors cursor-pointer"
                    aria-label={showPassword ? "ซ่อนรหัสผ่าน" : "แสดงรหัสผ่าน"}
                  >
                    {showPassword ? <FaEyeSlash size={15} /> : <FaEye size={15} />}
                  </button>
                </div>
              </div>

              {/* Inline Error State */}
              {error && (
                <div
                  role="alert"
                  className="flex items-start gap-2.5 px-3.5 py-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-medium"
                >
                  <svg
                    className="h-4 w-4 shrink-0 mt-0.5 text-rose-500"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth={2}
                    viewBox="0 0 24 24"
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      d="M12 9v2m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z"
                    />
                  </svg>
                  <span>{error}</span>
                </div>
              )}

              {/* Submit */}
              <button
                type="submit"
                disabled={loading}
                className="w-full flex items-center justify-center gap-2 py-3 rounded-xl bg-brand-500 hover:bg-brand-600 disabled:bg-brand-300 disabled:cursor-not-allowed text-white font-semibold text-sm shadow-[0_2px_8px_rgba(204,40,113,0.28)] transition-all active:scale-[0.99] cursor-pointer"
              >
                {loading && <FaSpinner className="animate-spin" size={14} />}
                <span>{loading ? "กำลังเข้าสู่ระบบ..." : "เข้าสู่ระบบ"}</span>
              </button>
            </form>
          </div>
        </div>
      </main>

      <Footer />
    </div>
  );
}
