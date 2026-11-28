import Link from "next/link";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { handleClientLogout } from "@/lib/client/auth";

import { useFirebaseContext } from "@/lib/client/context/firebaseContext";

type UserData = {
    username: string;
    role?: string;
};

export function Header() {
    const [scrolled, setScrolled] = useState(false);
    const [userData, setUserData] = useState<UserData | null>(null);

    useEffect(() => {
        const stored = localStorage.getItem("userData");

        if (stored) {
            setUserData(JSON.parse(stored) as UserData);
        }
    }, []);

    const router = useRouter();

    const { setIsFirebaseReady } = useFirebaseContext();
    async function logout() {
        setIsFirebaseReady(false);
        await handleClientLogout("/login");
        setUserData(null);
    }



    useEffect(() => {
        const handleScroll = () => {
            if (window.scrollY > 50) {
                setScrolled(true);
            } else {
                setScrolled(false);
            }
        };

        window.addEventListener("scroll", handleScroll);
        return () => window.removeEventListener("scroll", handleScroll);
    }, []);

    return (
        <header
            className={`w-full fixed top-0 left-0 z-50 border-b transition-all duration-300 ${scrolled
                    ? "border-stone-200/80 bg-[#f6f3ee]/90 shadow-[0_10px_35px_-18px_rgba(28,25,23,0.45)] backdrop-blur-md"
                    : "border-stone-200/50 bg-[#f6f3ee]/75 backdrop-blur-md"
                }`}
        >
            <div className="max-w-6xl mx-auto flex justify-between items-center px-4 sm:px-6 py-3">
                <h1 className={`transition-all duration-300 ${scrolled ? "text-lg" : "text-xl"}`}>
                    <Link
                        href="/"
                        className="flex items-center gap-2.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-pink-400 rounded-lg"
                    >
                        <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-stone-900 font-display text-xs font-bold text-white shadow-sm">
                            S7
                        </span>
                        <span className="font-display font-bold text-stone-900 tracking-tight">
                            Six<span className="text-pink-700">Seven</span>
                        </span>
                    </Link>
                </h1>
                <nav>
                    {userData ? (
                        <details className="group relative">
                            <summary className="flex cursor-pointer list-none items-center gap-2 rounded-xl border border-stone-200 bg-white px-3 py-2 text-stone-800 shadow-xs transition hover:border-pink-300 hover:bg-pink-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-pink-400">
                                <span className="h-7 w-7 grid place-items-center rounded-full bg-pink-100 text-pink-700 font-display font-bold text-xs">
                                    {userData.username.charAt(0).toUpperCase()}
                                </span>
                                <span className="font-medium text-sm max-w-[12ch] truncate">
                                    {userData.username}
                                </span>

                                <svg
                                    className="h-4 w-4 transition-transform group-open:rotate-180 text-stone-400"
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
                            </summary>

                            <div className="absolute right-0 mt-2 w-60 overflow-hidden rounded-2xl border border-stone-200 bg-white shadow-xl">
                                <div className="border-b border-stone-100 px-4 py-3 bg-stone-50/70">
                                    <p className="text-[10px] font-semibold uppercase tracking-widest text-stone-400">
                                        Logged in as
                                    </p>
                                    <p className="font-semibold text-stone-800">
                                        {userData.username}
                                    </p>
                                </div>

                                {(userData.role === "admin" || userData.role === "privileged") && (
                                    <Link
                                        href="/admin"
                                        className="block px-4 py-3 text-stone-700 hover:bg-pink-50 focus-visible:outline-none focus-visible:bg-pink-50 font-medium"
                                    >
                                        Admin Panel
                                    </Link>
                                )}

                                <Link
                                    href="/settings"
                                    className="block px-4 py-3 text-stone-700 hover:bg-pink-50 focus-visible:outline-none focus-visible:bg-pink-50"
                                >
                                    User Settings
                                </Link>

                                <button
                                    onClick={logout}
                                    className="block w-full px-4 py-3 text-left text-rose-700 hover:bg-rose-50 focus-visible:outline-none focus-visible:bg-rose-50 border-t border-stone-100"
                                >
                                    Logout
                                </button>
                            </div>
                        </details>
                    ) : (
                        <Link
                            href="/login"
                            className="flex h-10 items-center rounded-xl bg-stone-900 px-4 font-medium text-white transition hover:bg-stone-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-pink-400"
                        >
                            Login
                        </Link>
                    )}
                </nav>
            </div>
        </header>
    );
}
