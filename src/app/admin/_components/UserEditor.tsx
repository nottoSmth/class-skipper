"use client";

import { useState, useEffect, useCallback } from "react";

interface UserData {
  username: string;
  role: string;
  room: string;
}

interface UserEditorProps {
  allRoomIds: string[];
}

export default function UserEditor({ allRoomIds }: UserEditorProps) {
  const [users, setUsers] = useState<UserData[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  const [editUser, setEditUser] = useState<UserData | null>(null);
  const [isNewUser, setIsNewUser] = useState(false);
  const [newPassword, setNewPassword] = useState("");

  const [searchQuery, setSearchQuery] = useState("");
  const [roleFilter, setRoleFilter] = useState("all");
  const [roomFilter, setRoomFilter] = useState("all");
  const [sortBy, setSortBy] = useState<"username" | "room" | "role">("username");
  const [sortOrder, setSortOrder] = useState<"asc" | "desc">("asc");

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 2500);
  };

  const fetchUsers = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch(`/api/admin/users`);
      if (!res.ok) throw new Error("Failed to fetch");
      const data = await res.json();
      setUsers(data.users || []);
    } catch (err) {
      console.error(err);
      showToast("โหลดข้อมูลผู้ใช้ล้มเหลว");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchUsers();
  }, [fetchUsers]);

  useEffect(() => {
    if (!editUser) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setEditUser(null);
        setIsNewUser(false);
        setNewPassword("");
      }
    };
    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [editUser]);

  const handleSaveUser = async () => {
    if (!editUser) return;
    setSaving(true);
    try {
      if (isNewUser) {
        if (!newPassword) {
          showToast("กรุณาใส่รหัสผ่าน");
          setSaving(false);
          return;
        }
        const res = await fetch("/api/admin/users", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ ...editUser, password: newPassword }),
        });
        if (!res.ok) throw new Error("Failed to create user");
        showToast("เพิ่มผู้ใช้สำเร็จ");
      } else {
        const res = await fetch("/api/admin/users", {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(editUser),
        });
        if (!res.ok) throw new Error("Failed to update user");

        if (newPassword) {
          const passRes = await fetch("/api/admin/users/password", {
            method: "PUT",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              username: editUser.username,
              password: newPassword,
            }),
          });
          if (!passRes.ok) throw new Error("Failed to update password");
        }
        showToast("อัปเดตผู้ใช้สำเร็จ");
      }
      setEditUser(null);
      setIsNewUser(false);
      setNewPassword("");
      fetchUsers();
    } catch (err) {
      console.error(err);
      showToast("บันทึกล้มเหลว");
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteUser = async (username: string) => {
    if (!confirm(`คุณแน่ใจหรือไม่ว่าต้องการลบผู้ใช้ ${username}?`)) return;
    setSaving(true);
    try {
      const res = await fetch(`/api/admin/users?username=${username}`, {
        method: "DELETE",
      });
      if (!res.ok) throw new Error("Failed to delete user");
      showToast("ลบผู้ใช้สำเร็จ");
      fetchUsers();
    } catch (err) {
      console.error(err);
      showToast("ลบล้มเหลว");
    } finally {
      setSaving(false);
    }
  };

  const filteredAndSortedUsers = users
    .filter((u) => {
      if (
        searchQuery &&
        !u.username.toLowerCase().includes(searchQuery.toLowerCase())
      )
        return false;
      if (roleFilter !== "all" && u.role !== roleFilter) return false;
      if (
        roomFilter !== "all" &&
        (u.room || "") !== (roomFilter === "none" ? "" : roomFilter)
      )
        return false;
      return true;
    })
    .sort((a, b) => {
      const aVal = a[sortBy] || "";
      const bVal = b[sortBy] || "";
      if (aVal < bVal) return sortOrder === "asc" ? -1 : 1;
      if (aVal > bVal) return sortOrder === "asc" ? 1 : -1;
      return 0;
    });

  const handleSort = (col: "username" | "room" | "role") => {
    if (sortBy === col) {
      setSortOrder((o) => (o === "asc" ? "desc" : "asc"));
    } else {
      setSortBy(col);
      setSortOrder("asc");
    }
  };

  return (
    <>
      <div className="space-y-5">
        {/* Filter & Action Toolbar */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <input
              type="text"
              placeholder="ค้นหาชื่อผู้ใช้..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              autoComplete="off"
              className="w-full sm:w-52 px-3.5 py-2 text-xs border border-border rounded-xl bg-surface text-foreground placeholder:text-foreground-subtle/70 focus:border-brand-500 focus:ring-2 focus:ring-brand-500/15 focus:outline-none"
            />
            <select
              value={roleFilter}
              onChange={(e) => setRoleFilter(e.target.value)}
              className="px-3 py-2 text-xs font-medium border border-border rounded-xl bg-surface text-foreground focus:border-brand-500 focus:ring-2 focus:ring-brand-500/15 focus:outline-none"
            >
              <option value="all">ทุกสิทธิ์</option>
              <option value="user">User</option>
              <option value="privileged">Privileged User</option>
              <option value="admin">Admin</option>
            </select>
            <select
              value={roomFilter}
              onChange={(e) => setRoomFilter(e.target.value)}
              className="px-3 py-2 text-xs font-medium border border-border rounded-xl bg-surface text-foreground focus:border-brand-500 focus:ring-2 focus:ring-brand-500/15 focus:outline-none"
            >
              <option value="all">ทุกห้อง</option>
              <option value="none">ไม่มีห้อง</option>
              {allRoomIds.map((r) => (
                <option key={r} value={r}>
                  ห้อง {r}
                </option>
              ))}
            </select>
            {!loading && (
              <span className="text-xs text-foreground-subtle tabular-nums pl-1">
                {filteredAndSortedUsers.length} / {users.length} คน
              </span>
            )}
          </div>

          <button
            type="button"
            onClick={() => {
              setEditUser({ username: "", role: "user", room: "" });
              setIsNewUser(true);
              setNewPassword("");
            }}
            className="px-4 py-2 text-xs font-semibold bg-brand-500 hover:bg-brand-600 text-white rounded-xl transition-colors shadow-[0_1px_4px_rgba(204,40,113,0.28)] cursor-pointer shrink-0"
          >
            + เพิ่มผู้ใช้ใหม่
          </button>
        </div>

        {/* Users Table */}
        {loading ? (
          <div className="py-12 flex flex-col items-center justify-center gap-3 text-sm text-foreground-subtle">
            <div className="h-6 w-6 rounded-full border-2 border-brand-200 border-t-brand-500 animate-spin" />
            <span>กำลังโหลดข้อมูลผู้ใช้...</span>
          </div>
        ) : (
          <div className="overflow-x-auto rounded-xl border border-border">
            <table className="w-full text-sm border-collapse">
              <thead>
                <tr className="bg-surface-subtle/70 border-b border-border">
                  <th
                    className="px-4 py-3 text-left text-xs font-bold text-foreground-muted cursor-pointer hover:text-foreground select-none"
                    onClick={() => handleSort("username")}
                  >
                    ชื่อผู้ใช้{" "}
                    {sortBy === "username" && (sortOrder === "asc" ? "↑" : "↓")}
                  </th>
                  <th
                    className="px-4 py-3 text-left text-xs font-bold text-foreground-muted cursor-pointer hover:text-foreground select-none"
                    onClick={() => handleSort("room")}
                  >
                    ห้อง{" "}
                    {sortBy === "room" && (sortOrder === "asc" ? "↑" : "↓")}
                  </th>
                  <th
                    className="px-4 py-3 text-left text-xs font-bold text-foreground-muted cursor-pointer hover:text-foreground select-none"
                    onClick={() => handleSort("role")}
                  >
                    สิทธิ์{" "}
                    {sortBy === "role" && (sortOrder === "asc" ? "↑" : "↓")}
                  </th>
                  <th className="px-4 py-3 text-right text-xs font-bold text-foreground-muted">
                    จัดการ
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {filteredAndSortedUsers.length === 0 ? (
                  <tr>
                    <td
                      colSpan={4}
                      className="px-4 py-10 text-center text-xs text-foreground-subtle"
                    >
                      ไม่พบข้อมูลผู้ใช้งานที่ตรงกับเงื่อนไข
                    </td>
                  </tr>
                ) : (
                  filteredAndSortedUsers.map((u) => (
                    <tr
                      key={u.username}
                      className="hover:bg-surface-subtle/40 transition-colors"
                    >
                      <td className="px-4 py-3 font-semibold text-foreground">
                        {u.username}
                      </td>
                      <td className="px-4 py-3 text-foreground-muted tabular-nums">
                        {u.room ? `ห้อง ${u.room}` : "—"}
                      </td>
                      <td className="px-4 py-3">
                        <span
                          className={`inline-flex items-center px-2.5 py-0.5 rounded-md text-[11px] font-semibold border ${
                            u.role === "admin"
                              ? "bg-brand-50 text-brand-700 border-brand-200"
                              : u.role === "privileged"
                                ? "bg-amber-50 text-amber-800 border-amber-200"
                                : "bg-surface-subtle text-foreground-muted border-border"
                          }`}
                        >
                          {u.role || "user"}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-right space-x-2">
                        <button
                          type="button"
                          onClick={() => {
                            setEditUser(u);
                            setIsNewUser(false);
                            setNewPassword("");
                          }}
                          className="px-2.5 py-1 rounded-lg text-xs font-semibold text-brand-700 hover:bg-brand-50 transition-colors cursor-pointer"
                        >
                          แก้ไข
                        </button>
                        {u.username !== "admin" && (
                          <button
                            type="button"
                            onClick={() => handleDeleteUser(u.username)}
                            className="px-2.5 py-1 rounded-lg text-xs font-semibold text-rose-600 hover:bg-rose-50 transition-colors cursor-pointer"
                          >
                            ลบ
                          </button>
                        )}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        )}

        {/* User Modal */}
        {editUser && (
          <div
            role="dialog"
            aria-modal="true"
            className="fixed inset-0 bg-foreground/45 backdrop-blur-[3px] flex items-center justify-center z-50 p-4 animate-modal-backdrop"
            onClick={() => {
              setEditUser(null);
              setIsNewUser(false);
              setNewPassword("");
            }}
          >
            <form
              autoComplete="off"
              onClick={(e) => e.stopPropagation()}
              onSubmit={(e) => {
                e.preventDefault();
                handleSaveUser();
              }}
              className="bg-surface rounded-2xl border border-border shadow-[0_24px_64px_rgba(27,23,25,0.22)] p-6 w-full max-w-md space-y-4 animate-modal-panel"
            >
              <div className="flex items-center justify-between border-b border-border pb-3.5">
                <h3 className="text-base font-bold text-foreground">
                  {isNewUser ? "เพิ่มผู้ใช้ใหม่" : `แก้ไขผู้ใช้: ${editUser.username}`}
                </h3>
                <button
                  type="button"
                  onClick={() => {
                    setEditUser(null);
                    setIsNewUser(false);
                    setNewPassword("");
                  }}
                  aria-label="ปิด"
                  className="h-8 w-8 inline-flex items-center justify-center rounded-lg text-foreground-subtle hover:text-foreground hover:bg-surface-subtle cursor-pointer"
                >
                  ✕
                </button>
              </div>

              <div>
                <label className="block text-xs font-semibold text-foreground-muted mb-1.5">
                  ชื่อผู้ใช้
                </label>
                <input
                  type="text"
                  value={editUser.username}
                  onChange={(e) =>
                    setEditUser({ ...editUser, username: e.target.value })
                  }
                  disabled={!isNewUser}
                  autoComplete="off"
                  name="username-no-autofill"
                  className="w-full px-3.5 py-2.5 border border-border rounded-xl bg-surface text-sm font-medium text-foreground focus:border-brand-500 focus:ring-2 focus:ring-brand-500/15 focus:outline-none disabled:bg-surface-subtle disabled:text-foreground-subtle"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-foreground-muted mb-1.5">
                    ห้องเรียน
                  </label>
                  <select
                    value={editUser.room}
                    onChange={(e) =>
                      setEditUser({ ...editUser, room: e.target.value })
                    }
                    className="w-full px-3 py-2.5 border border-border rounded-xl bg-surface text-sm font-medium text-foreground focus:border-brand-500 focus:ring-2 focus:ring-brand-500/15 focus:outline-none"
                  >
                    <option value="">(ไม่มี)</option>
                    {allRoomIds.map((r) => (
                      <option key={r} value={r}>
                        ห้อง {r}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-foreground-muted mb-1.5">
                    สิทธิ์ (Role)
                  </label>
                  <select
                    value={editUser.role}
                    onChange={(e) =>
                      setEditUser({ ...editUser, role: e.target.value })
                    }
                    className="w-full px-3 py-2.5 border border-border rounded-xl bg-surface text-sm font-medium text-foreground focus:border-brand-500 focus:ring-2 focus:ring-brand-500/15 focus:outline-none"
                  >
                    <option value="user">User</option>
                    <option value="privileged">Privileged User</option>
                    <option value="admin">Admin</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-foreground-muted mb-1.5">
                  {isNewUser
                    ? "รหัสผ่าน"
                    : "เปลี่ยนรหัสผ่าน (เว้นว่างไว้หากไม่ต้องการเปลี่ยน)"}
                </label>
                <input
                  type="password"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  autoComplete="new-password"
                  name="new-password-no-autofill"
                  className="w-full px-3.5 py-2.5 border border-border rounded-xl bg-surface text-sm font-medium text-foreground focus:border-brand-500 focus:ring-2 focus:ring-brand-500/15 focus:outline-none"
                />
              </div>

              <div className="flex justify-end gap-2.5 pt-2 border-t border-border">
                <button
                  type="button"
                  onClick={() => {
                    setEditUser(null);
                    setIsNewUser(false);
                    setNewPassword("");
                  }}
                  className="px-4 py-2 text-xs font-semibold bg-surface-subtle text-foreground-muted rounded-xl hover:bg-border/70 transition-colors cursor-pointer"
                >
                  ยกเลิก
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-4 py-2 text-xs font-semibold bg-brand-500 text-white rounded-xl hover:bg-brand-600 disabled:opacity-50 transition-colors shadow-xs cursor-pointer"
                >
                  {saving ? "กำลังบันทึก..." : "บันทึก"}
                </button>
              </div>
            </form>
          </div>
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
    </>
  );
}
