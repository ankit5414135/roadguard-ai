"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { Search, UserX } from "lucide-react";
import Badge from "@/components/ui/Badge";
import Card from "@/components/ui/Card";
import { inputClasses } from "@/components/ui/Input";
import { formatDate } from "@/lib/format";
import { ROLE_LABELS } from "@/lib/roles";

const roleTones = {
  super_admin: "critical",
  municipal_admin: "high",
  inspection_officer: "brand",
  field_worker: "medium",
  citizen: "neutral",
};

// The list of accounts with search and filters. Each name opens the account's page.
export default function UsersTable({ users, currentUserId }) {
  const [search, setSearch] = useState("");
  const [role, setRole] = useState("all");
  const [status, setStatus] = useState("all");

  const filtered = useMemo(() => {
    const term = search.trim().toLowerCase();
    return users.filter((user) => {
      if (role !== "all" && user.role !== role) return false;
      if (status !== "all" && user.status !== status) return false;
      if (term && !user.name.toLowerCase().includes(term) && !user.email.toLowerCase().includes(term)) {
        return false;
      }
      return true;
    });
  }, [users, search, role, status]);

  const roleOptions = Object.entries(ROLE_LABELS).filter(([value]) => users.some((user) => user.role === value));

  return (
    <Card className="p-0!">
      <div className="flex flex-col gap-3 border-b border-border p-4 sm:flex-row">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" aria-hidden="true" />
          <input
            type="search"
            aria-label="Search users by name or email"
            placeholder="Search by name or email"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            className={`${inputClasses} pl-9`}
          />
        </div>
        <select
          aria-label="Filter by role"
          value={role}
          onChange={(event) => setRole(event.target.value)}
          className={`${inputClasses} sm:w-48`}
        >
          <option value="all">All roles</option>
          {roleOptions.map(([value, label]) => (
            <option key={value} value={value}>
              {label}
            </option>
          ))}
        </select>
        <select
          aria-label="Filter by status"
          value={status}
          onChange={(event) => setStatus(event.target.value)}
          className={`${inputClasses} sm:w-40`}
        >
          <option value="all">All statuses</option>
          <option value="active">Active</option>
          <option value="disabled">Disabled</option>
        </select>
      </div>

      {filtered.length === 0 ? (
        <div className="flex flex-col items-center py-16 text-center">
          <UserX className="h-8 w-8 text-muted" aria-hidden="true" />
          <p className="mt-3 font-medium">No users found</p>
          <p className="mt-1 text-sm text-muted">Try a different search or clear the filters.</p>
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[720px] text-left text-sm">
            <caption className="sr-only">User accounts</caption>
            <thead className="border-b border-border text-xs uppercase tracking-wide text-muted">
              <tr>
                <th scope="col" className="px-4 py-3 font-medium">Name</th>
                <th scope="col" className="px-4 py-3 font-medium">Email</th>
                <th scope="col" className="px-4 py-3 font-medium">Role</th>
                <th scope="col" className="px-4 py-3 font-medium">Status</th>
                <th scope="col" className="px-4 py-3 font-medium">Created</th>
                <th scope="col" className="px-4 py-3 font-medium">Last login</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {filtered.map((user) => (
                <tr key={user.id} className="hover:bg-surface-muted">
                  <td className="px-4 py-3 font-medium">
                    <Link href={`/users/${user.id}`} className="text-brand underline-offset-2 hover:underline">{user.name}</Link>
                    {user.id === currentUserId && <span className="ml-2 text-xs text-muted">(you)</span>}
                  </td>
                  <td className="px-4 py-3 text-muted">{user.email}</td>
                  <td className="px-4 py-3">
                    <Badge tone={roleTones[user.role] || "neutral"}>{ROLE_LABELS[user.role] || user.role}</Badge>
                  </td>
                  <td className="px-4 py-3">
                    <Badge tone={user.status === "active" ? "low" : "critical"}>
                      {user.status === "active" ? "Active" : "Disabled"}
                    </Badge>
                  </td>
                  <td className="px-4 py-3 text-muted">{formatDate(user.createdAt)}</td>
                  <td className="px-4 py-3 text-muted">{formatDate(user.lastLoginAt)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <p className="border-t border-border px-4 py-3 text-xs text-muted" aria-live="polite">
        Showing {filtered.length} of {users.length} users
      </p>
    </Card>
  );
}
