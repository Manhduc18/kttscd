"use strict";

const demoAuth = (() => {
  const samplePassword = "Demo@12345";
  const policyKey = "sotaisan-demo-role-policy-v1";
  const sessionKey = "sotaisan-demo-account-v1";
  const roles = Object.freeze({ admin: "Quản trị viên", accountant: "Kế toán", viewer: "Người xem" });
  const samples = Object.freeze([
    { username: "admin", name: "Quản trị viên mẫu", role: "admin" },
    { username: "ketoan", name: "Kế toán mẫu", role: "accountant" },
    { username: "nguoixem", name: "Người xem mẫu", role: "viewer" }
  ]);
  let activeLogin = null;
  let policy = {};
  try { activeLogin = sessionStorage.getItem(sessionKey); } catch { /* Use this tab's memory. */ }
  readPolicy();

  function readPolicy() {
    try { policy = JSON.parse(localStorage.getItem(policyKey)) ?? {}; } catch { /* Use default roles in memory. */ }
  }

  function accounts() {
    return samples.map(account => {
      const override = account.username === "admin" ? null : policy[account.username];
      return {
        ...account,
        role: override && Object.hasOwn(roles, override.role) ? override.role : account.role,
        enabled: override?.enabled !== false
      };
    });
  }

  function setSession(username) {
    activeLogin = username;
    try {
      if (username) sessionStorage.setItem(sessionKey, username); else sessionStorage.removeItem(sessionKey);
    } catch { /* The session remains usable in memory. */ }
  }

  function signIn(username, password) {
    const account = accounts().find(item => item.username === username.trim().toLowerCase());
    if (!account?.enabled || password !== samplePassword) return false;
    setSession(account.username);
    return true;
  }

  function current() {
    return accounts().find(item => item.username === activeLogin && item.enabled) ?? null;
  }

  function can(action) {
    const account = current();
    if (!account) return false;
    if (action === "manage") return account.role === "admin";
    if (action === "write") return account.role !== "viewer";
    return action === "read";
  }

  function update(username, role, enabled) {
    const account = current();
    if (!can("manage") || !Object.hasOwn(roles, role) || username === "admin" || username === account.username ||
        !samples.some(item => item.username === username)) return false;
    policy = { ...policy, [username]: { role, enabled } };
    try { localStorage.setItem(policyKey, JSON.stringify(policy)); } catch { /* Use this tab's memory. */ }
    return true;
  }

  function reset() {
    if (!can("manage")) return false;
    policy = {};
    try { localStorage.removeItem(policyKey); } catch { /* Use this tab's memory. */ }
    return true;
  }

  function sync(event) {
    if (event.key !== null && event.key !== policyKey) return false;
    readPolicy();
    return true;
  }

  return { accounts, roles, samplePassword, signIn, signOut: () => setSession(null), current, can, update, reset, sync };
})();
