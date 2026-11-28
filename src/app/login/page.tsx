"use client";

import { useFirebaseContext } from "@/lib/client/context/firebaseContext";

import { useState } from "react";
import { useRouter } from "next/navigation";
import {
  FaUser,
  FaLock,
  FaEye,
  FaEyeSlash,
  FaSignInAlt,
  FaSpinner,
} from "react-icons/fa";
import { Header } from "@/lib/client/components/Components";
import { logInToFirebase } from "@/lib/client/client.firebaseTokenFetcher";

export default function AuthPage() {
  const { setIsFirebaseReady } = useFirebaseContext();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);

  const router = useRouter();
  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();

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
        console.error(data.error);
        return;
      }
      localStorage.setItem("userData", JSON.stringify(data));
      logInToFirebase(setIsFirebaseReady);
      router.push("/");
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#f7f5f2]">
      <Header />
      <main className="flex min-h-screen items-center justify-center px-4 pb-8 pt-24 sm:px-6">
        <section className="w-full max-w-md border border-stone-200 bg-white px-6 py-8 shadow-sm sm:px-9 sm:py-9">
          <div className="mb-7 border-b border-stone-200 pb-6 text-left">
            <p className="mb-3 text-xs font-semibold tracking-wide text-pink-700">
              โรงเรียนเตรียมอุดมศึกษา
            </p>
            <h1 className="font-display text-3xl font-bold text-slate-900">
              เข้าสู่ระบบ
            </h1>
            <p className="mt-2 text-sm text-slate-500">ระบบช่วยหาวันโดดเรียน</p>
          </div>

          <form onSubmit={handleLogin} className="space-y-5" noValidate>
            <div className="space-y-2">
              <label htmlFor="username" className="block text-sm font-medium text-slate-700">
                ชื่อผู้ใช้
              </label>
              <div className="relative">
                <FaUser className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 text-sm" />
                <input
                  id="username"
                  type="text"
                  placeholder="กรอกชื่อผู้ใช้"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  required
                  autoFocus
                  className="w-full border border-slate-300 bg-slate-50 py-3 pl-10 pr-3 text-slate-900 placeholder:text-slate-400 transition-colors focus:border-pink-600 focus:bg-white focus:outline-none focus:ring-2 focus:ring-pink-100"
                />
              </div>
            </div>

            <div className="space-y-2">
              <label htmlFor="password" className="block text-sm font-medium text-slate-700">
                รหัสผ่าน
              </label>
              <div className="relative">
                <FaLock className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 text-sm" />
                <input
                  id="password"
                  type={showPassword ? "text" : "password"}
                  placeholder="กรอกรหัสผ่าน"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                  className="w-full border border-slate-300 bg-slate-50 py-3 pl-10 pr-12 text-slate-900 placeholder:text-slate-400 transition-colors focus:border-pink-600 focus:bg-white focus:outline-none focus:ring-2 focus:ring-pink-100"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-3.5 top-1/2 -translate-y-1/2 text-slate-500 transition-colors hover:text-slate-800"
                  aria-label={showPassword ? "ซ่อนรหัสผ่าน" : "แสดงรหัสผ่าน"}
                >
                  {showPassword ? <FaEyeSlash /> : <FaEye />}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="flex w-full items-center justify-center gap-2 bg-pink-700 py-3 text-base font-semibold text-white transition-colors hover:bg-pink-800 disabled:cursor-not-allowed disabled:bg-pink-300"
            >
              {loading ? <FaSpinner className="animate-spin" /> : <FaSignInAlt />}
              {loading ? "กำลังเข้าสู่ระบบ..." : "ล็อกอิน"}
            </button>
          </form>
        </section>
      </main>

    </div>
  );
}
