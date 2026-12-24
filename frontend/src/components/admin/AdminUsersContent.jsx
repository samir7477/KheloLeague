"use client";

import { useCallback, useEffect, useState } from "react";
import {
  Ban,
  Loader2,
  RefreshCw,
  Search,
  ShieldCheck,
  UserCheck,
  UserRound,
  Users,
  X,
} from "lucide-react";
import Button from "@/components/ui/Button";
import Card from "@/components/ui/Card";
import FormAlert from "@/components/ui/FormAlert";
import { useAuth } from "@/hooks/useAuth";
import { getAdminUsers, updateAdminUser } from "@/services/admin.service";
import { formatSubmittedDate } from "@/utils/event-display";
import { cn } from "@/utils/cn";

const EMPTY_FILTERS = { search: "", role: "", accountStatus: "" };

const ACCOUNT_STATUS_STYLES = {
  active: "bg-success-tint text-success",
  pending: "bg-orange-tint text-midnight",
  suspended: "bg-danger-tint text-danger",
};

const selectClassName =
  "h-11 w-full rounded-xl border border-border bg-surface px-3 text-sm text-midnight transition-all duration-200 hover:border-border-strong focus:border-blue focus:outline-none focus:ring-2 focus:ring-blue/20";

function getInitials(fullName = "") {
  const initials = fullName
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0])
    .join("")
    .toUpperCase();
  return initials || "KL";
}

function matchesFilters(user, filters) {
  if (filters.role && user.role !== filters.role) return false;
  if (filters.accountStatus && user.accountStatus !== filters.accountStatus) {
    return false;
  }
  if (filters.search) {
    const needle = filters.search.toLowerCase();
    const haystack = [user.fullName, user.email, user.phone]
      .map((value) => String(value ?? "").toLowerCase())
      .join(" ");
    if (!haystack.includes(needle)) return false;
  }
  return true;
}

export default function AdminUsersContent() {
  const { user: currentUser } = useAuth();
  const [users, setUsers] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [busyAction, setBusyAction] = useState("");
  const [searchInput, setSearchInput] = useState("");
  const [roleInput, setRoleInput] = useState("");
  const [statusInput, setStatusInput] = useState("");
  const [appliedFilters, setAppliedFilters] = useState(EMPTY_FILTERS);

  const loadUsers = useCallback(async () => {
    setIsLoading(true);
    setError("");

    try {
      const data = await getAdminUsers(appliedFilters);
      setUsers(data.users ?? []);
    } catch (loadError) {
      setError(loadError?.message ?? "Unable to load users. Please try again.");
    } finally {
      setIsLoading(false);
    }
  }, [appliedFilters]);

  useEffect(() => {
    loadUsers();
  }, [loadUsers]);

  const handleApplyFilters = (event) => {
    event.preventDefault();
    setNotice("");
    setAppliedFilters({
      search: searchInput.trim(),
      role: roleInput,
      accountStatus: statusInput,
    });
  };

  const handleReset = () => {
    setSearchInput("");
    setRoleInput("");
    setStatusInput("");
    setNotice("");
    setAppliedFilters(EMPTY_FILTERS);
  };

  const refresh = () => {
    setNotice("");
    loadUsers();
  };

  const handleUpdateUser = async (member, payload, actionKey) => {
    if (busyAction) return;

    setError("");
    setNotice("");
    setBusyAction(`${member.id}:${actionKey}`);

    try {
      const data = await updateAdminUser(member.id, payload);
      const updated = data.user;

      setUsers((current) => {
        if (!matchesFilters(updated, appliedFilters)) {
          return current.filter((user) => user.id !== updated.id);
        }
        return current.map((user) => (user.id === updated.id ? updated : user));
      });
      setNotice(data.message ?? "User updated successfully.");
    } catch (updateError) {
      setError(updateError?.message ?? "Unable to update this user. Please try again.");
    } finally {
      setBusyAction("");
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <span className="inline-flex items-center gap-2 rounded-full border border-blue/15 bg-blue-tint px-3.5 py-1.5 text-sm font-semibold text-blue-hover">
            <Users className="size-4" aria-hidden="true" />
            User Management
          </span>
          <h1 className="mt-5 text-3xl font-bold tracking-tight text-midnight sm:text-4xl">
            Manage Users
          </h1>
          <p className="mt-3 max-w-2xl text-base leading-7 text-muted">
            Review registered accounts, change user roles, and suspend or reactivate accounts.
          </p>
        </div>

        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={refresh}
          disabled={isLoading}
        >
          {isLoading ? (
            <Loader2 className="size-4 animate-spin" aria-hidden="true" />
          ) : (
            <RefreshCw className="size-4" aria-hidden="true" />
          )}
          Refresh
        </Button>
      </div>

      <Card padding="md">
        <form
          onSubmit={handleApplyFilters}
          className="grid gap-4 sm:grid-cols-2 xl:grid-cols-[minmax(0,1fr)_170px_170px_auto_auto] xl:items-end"
        >
          <div>
            <label
              htmlFor="admin-user-search"
              className="mb-1.5 block text-sm font-medium text-midnight"
            >
              Search users
            </label>
            <div className="relative">
              <Search
                className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-muted"
                aria-hidden="true"
              />
              <input
                id="admin-user-search"
                name="search"
                type="search"
                value={searchInput}
                onChange={(event) => setSearchInput(event.target.value)}
                placeholder="Name, email, or phone"
                className="h-11 w-full rounded-xl border border-border bg-surface pl-10 pr-3.5 text-sm text-midnight placeholder:text-muted/70 transition-all duration-200 hover:border-border-strong focus:border-blue focus:outline-none focus:ring-2 focus:ring-blue/20"
              />
            </div>
          </div>

          <div>
            <label
              htmlFor="admin-user-role"
              className="mb-1.5 block text-sm font-medium text-midnight"
            >
              Role
            </label>
            <select
              id="admin-user-role"
              name="role"
              value={roleInput}
              onChange={(event) => setRoleInput(event.target.value)}
              className={selectClassName}
            >
              <option value="">All roles</option>
              <option value="User">User</option>
              <option value="Admin">Admin</option>
            </select>
          </div>

          <div>
            <label
              htmlFor="admin-user-status"
              className="mb-1.5 block text-sm font-medium text-midnight"
            >
              Account status
            </label>
            <select
              id="admin-user-status"
              name="accountStatus"
              value={statusInput}
              onChange={(event) => setStatusInput(event.target.value)}
              className={selectClassName}
            >
              <option value="">All statuses</option>
              <option value="active">Active</option>
              <option value="pending">Pending</option>
              <option value="suspended">Suspended</option>
            </select>
          </div>

          <Button type="submit" variant="outline">
            Apply Filters
          </Button>
          <Button type="button" variant="ghost" onClick={handleReset}>
            <X className="size-4" aria-hidden="true" />
            Reset
          </Button>
        </form>
      </Card>

      {notice ? <FormAlert type="success">{notice}</FormAlert> : null}
      {error ? (
        <FormAlert type="error">
          {error}
          <div className="mt-3">
            <Button type="button" variant="outline" size="sm" onClick={refresh}>
              Try again
            </Button>
          </div>
        </FormAlert>
      ) : null}

      <p className="text-sm font-medium text-muted" role="status">
        {isLoading ? "Loading users..." : `${users.length} user${users.length === 1 ? "" : "s"} found`}
      </p>

      {isLoading ? (
        <div className="space-y-3" aria-hidden="true">
          {[0, 1, 2, 3].map((item) => (
            <div
              key={item}
              className="h-20 animate-pulse rounded-2xl border border-border bg-surface"
            />
          ))}
        </div>
      ) : users.length === 0 ? (
        <Card padding="lg" className="text-center">
          <span className="mx-auto flex size-12 items-center justify-center rounded-2xl bg-orange-tint text-midnight">
            <Users className="size-6" aria-hidden="true" />
          </span>
          <h2 className="mt-4 text-xl font-semibold text-midnight">No users found</h2>
          <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-muted">
            No accounts match the selected search and filters.
          </p>
          <Button type="button" variant="outline" className="mt-5" onClick={handleReset}>
            Reset Filters
          </Button>
        </Card>
      ) : (
        <Card padding="none" className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-border text-left text-sm">
              <thead className="bg-light">
                <tr className="text-xs font-semibold uppercase tracking-wider text-muted">
                  <th scope="col" className="px-4 py-3 sm:px-5">
                    User
                  </th>
                  <th scope="col" className="px-4 py-3 sm:px-5">
                    Role
                  </th>
                  <th scope="col" className="px-4 py-3 sm:px-5">
                    Account Status
                  </th>
                  <th scope="col" className="px-4 py-3 sm:px-5">
                    Verification
                  </th>
                  <th scope="col" className="px-4 py-3 sm:px-5">
                    Joined
                  </th>
                  <th scope="col" className="px-4 py-3 text-right sm:px-5">
                    Actions
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border bg-surface">
                {users.map((member) => {
                  const isSelf =
                    String(currentUser?.id) === String(member.id);
                  const isAdminAccount = member.role === "Admin";
                  const isVerified = Boolean(
                    member.isVerified ||
                      member.emailVerified ||
                      member.verifiedVia === "Email",
                  );
                  const roleBusy = busyAction === `${member.id}:role`;
                  const statusBusy = busyAction === `${member.id}:status`;
                  const anyBusy = Boolean(busyAction);

                  return (
                    <tr key={member.id} className="align-top">
                      <td className="px-4 py-4 sm:px-5">
                        <div className="flex items-start gap-3">
                          <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-blue-tint text-sm font-bold text-blue-hover">
                            {getInitials(member.fullName)}
                          </span>
                          <div className="min-w-0">
                            <p className="font-semibold text-midnight">
                              {member.fullName}
                              {isSelf ? (
                                <span className="ml-2 rounded-full bg-light px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-muted">
                                  You
                                </span>
                              ) : null}
                            </p>
                            <p className="mt-0.5 break-all text-xs text-muted">
                              {member.email || "No email"}
                            </p>
                            {member.phone ? (
                              <p className="mt-0.5 text-xs text-muted">{member.phone}</p>
                            ) : null}
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-4 sm:px-5">
                        <span
                          className={cn(
                            "inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold",
                            isAdminAccount
                              ? "bg-blue-tint text-blue-hover"
                              : "bg-light text-midnight",
                          )}
                        >
                          {isAdminAccount ? (
                            <ShieldCheck className="size-3.5" aria-hidden="true" />
                          ) : (
                            <UserRound className="size-3.5" aria-hidden="true" />
                          )}
                          {member.role}
                        </span>
                      </td>
                      <td className="px-4 py-4 sm:px-5">
                        <span
                          className={cn(
                            "inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold capitalize",
                            ACCOUNT_STATUS_STYLES[member.accountStatus] ??
                              "bg-light text-muted",
                          )}
                        >
                          <span className="size-1.5 rounded-full bg-current" aria-hidden="true" />
                          {member.accountStatus}
                        </span>
                      </td>
                      <td className="px-4 py-4 sm:px-5">
                        <p className="font-medium text-midnight">
                          {isVerified ? "Email verified" : "Not verified"}
                        </p>
                        <p className="mt-0.5 text-xs text-muted">
                          {member.verifiedVia || (isVerified ? "Email" : "Email OTP pending")}
                        </p>
                      </td>
                      <td className="whitespace-nowrap px-4 py-4 text-xs text-muted sm:px-5">
                        {formatSubmittedDate(member.createdAt) ?? "-"}
                      </td>
                      <td className="px-4 py-4 sm:px-5">
                        {isSelf ? (
                          <p className="text-right text-xs font-medium text-muted">
                            Current account
                          </p>
                        ) : (
                          <div className="flex flex-col items-stretch gap-2 sm:items-end">
                            <Button
                              type="button"
                              variant="outline"
                              size="sm"
                              onClick={() =>
                                handleUpdateUser(
                                  member,
                                  { role: isAdminAccount ? "User" : "Admin" },
                                  "role",
                                )
                              }
                              disabled={anyBusy || isSelf}
                              aria-label={
                                isAdminAccount
                                  ? `Make User ${member.fullName}`
                                  : `Make Admin ${member.fullName}`
                              }
                            >
                              {roleBusy ? (
                                <Loader2 className="size-4 animate-spin" aria-hidden="true" />
                              ) : isAdminAccount ? (
                                <UserRound className="size-4" aria-hidden="true" />
                              ) : (
                                <ShieldCheck className="size-4" aria-hidden="true" />
                              )}
                              {roleBusy
                                ? "Updating..."
                                : isAdminAccount
                                  ? "Make User"
                                  : "Make Admin"}
                            </Button>

                            {member.accountStatus === "active" ? (
                              <Button
                                type="button"
                                variant="outline"
                                size="sm"
                                onClick={() =>
                                  handleUpdateUser(
                                    member,
                                    { accountStatus: "suspended" },
                                    "status",
                                  )
                                }
                                disabled={anyBusy}
                                aria-label={`Suspend ${member.fullName}`}
                                className="border-danger/30 text-danger hover:border-danger hover:bg-danger-tint hover:text-danger"
                              >
                                {statusBusy ? (
                                  <Loader2 className="size-4 animate-spin" aria-hidden="true" />
                                ) : (
                                  <Ban className="size-4" aria-hidden="true" />
                                )}
                                {statusBusy ? "Updating..." : "Suspend"}
                              </Button>
                            ) : member.accountStatus === "suspended" ? (
                              <Button
                                type="button"
                                variant="outline"
                                size="sm"
                                onClick={() =>
                                  handleUpdateUser(
                                    member,
                                    { accountStatus: "active" },
                                    "status",
                                  )
                                }
                                disabled={anyBusy || !isVerified}
                                aria-label={`Reactivate ${member.fullName}`}
                                title={
                                  isVerified
                                    ? "Reactivate this account"
                                    : "Email verification is required before activation"
                                }
                              >
                                {statusBusy ? (
                                  <Loader2 className="size-4 animate-spin" aria-hidden="true" />
                                ) : (
                                  <UserCheck className="size-4" aria-hidden="true" />
                                )}
                                {statusBusy ? "Updating..." : "Reactivate"}
                              </Button>
                            ) : (
                              <span className="text-xs font-medium text-muted">
                                Email verification pending
                              </span>
                            )}
                          </div>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </Card>
      )}
    </div>
  );
}
