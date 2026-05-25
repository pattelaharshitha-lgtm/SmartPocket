import { useState, useEffect, useCallback } from "react";

const STORAGE_KEY = "pocketmoney_data_v2";

const defaultData = {
  balance: 0,
  pockets: [],
  transactions: [],
  notes: [],
  savings: [],
  lastUpdated: null,
};

const COLORS = [
  { bg: "#FFF3E0", border: "#FB8C00", text: "#E65100", icon: "💰" },
  { bg: "#E3F2FD", border: "#1E88E5", text: "#0D47A1", icon: "🎯" },
  { bg: "#F3E5F5", border: "#8E24AA", text: "#4A148C", icon: "✨" },
  { bg: "#E8F5E9", border: "#43A047", text: "#1B5E20", icon: "🌱" },
  { bg: "#FCE4EC", border: "#E91E63", text: "#880E4F", icon: "❤️" },
  { bg: "#E0F7FA", border: "#00ACC1", text: "#006064", icon: "💎" },
  { bg: "#FFF9C4", border: "#F9A825", text: "#F57F17", icon: "⭐" },
  { bg: "#EFEBE9", border: "#6D4C41", text: "#3E2723", icon: "🏠" },
];

const SAVING_EMOJIS = ["🏖️","🏠","🚗","📱","💍","✈️","🎓","💻","👶","🏋️","🎸","🌍","🛒","💊","🎁","🐶"];

function formatCurrency(val) {
  return "₹" + Number(val || 0).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

function timeAgo(dateStr) {
  const date = new Date(dateStr);
  const now = new Date();
  const diff = Math.floor((now - date) / 1000);
  if (diff < 60) return "just now";
  if (diff < 3600) return `${Math.floor(diff / 60)}m ago`;
  if (diff < 86400) return `${Math.floor(diff / 3600)}h ago`;
  return `${Math.floor(diff / 86400)}d ago`;
}

function daysLeft(dateStr) {
  if (!dateStr) return null;
  const diff = Math.ceil((new Date(dateStr) - new Date()) / 86400000);
  return diff;
}

function Modal({ title, onClose, children }) {
  return (
    <div style={{
      position: "fixed", inset: 0, background: "rgba(0,0,0,0.5)",
      display: "flex", alignItems: "flex-end", justifyContent: "center",
      zIndex: 1000,
    }} onClick={onClose}>
      <div onClick={e => e.stopPropagation()} style={{
        background: "#FAFAF8", borderRadius: "20px 20px 0 0",
        width: "100%", maxWidth: 480, maxHeight: "90vh",
        overflowY: "auto", padding: "24px 20px 32px"
      }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 20 }}>
          <h2 style={{ margin: 0, fontSize: 18, fontWeight: 700, color: "#1A1A1A" }}>{title}</h2>
          <button onClick={onClose} style={{
            background: "#F0EDE8", border: "none", borderRadius: "50%",
            width: 32, height: 32, cursor: "pointer", fontSize: 16, color: "#555"
          }}>✕</button>
        </div>
        {children}
      </div>
    </div>
  );
}

function Input({ label, ...props }) {
  return (
    <div style={{ marginBottom: 14 }}>
      {label && <label style={{ display: "block", fontSize: 13, fontWeight: 600, color: "#555", marginBottom: 6 }}>{label}</label>}
      <input {...props} style={{
        width: "100%", padding: "10px 14px", border: "1.5px solid #E0DDD8",
        borderRadius: 10, fontSize: 15, color: "#1A1A1A", background: "#FFF",
        outline: "none", boxSizing: "border-box", ...props.style
      }} />
    </div>
  );
}

function Btn({ children, variant = "primary", style: s, ...props }) {
  const styles = {
    primary: { background: "#2D2A26", color: "#FFF", border: "none" },
    secondary: { background: "#F0EDE8", color: "#2D2A26", border: "none" },
    danger: { background: "#FEE2E2", color: "#DC2626", border: "none" },
    success: { background: "#D1FAE5", color: "#059669", border: "none" },
  };
  return (
    <button {...props} style={{
      padding: "11px 20px", borderRadius: 10, fontSize: 14, fontWeight: 600,
      cursor: "pointer", transition: "opacity 0.2s", ...styles[variant], ...s
    }}>{children}</button>
  );
}

export default function App() {
  const [data, setData] = useState(defaultData);
  const [page, setPage] = useState("home");
  const [modal, setModal] = useState(null);
  const [form, setForm] = useState({});
  const [filter, setFilter] = useState("all");

  useEffect(() => {
    (async () => {
      try {
        const res = await window.storage.get(STORAGE_KEY);
        if (res && res.value) {
          const parsed = JSON.parse(res.value);
          setData({ ...defaultData, ...parsed });
        }
      } catch {}
    })();
  }, []);

  const save = useCallback(async (updated) => {
    setData(updated);
    try {
      await window.storage.set(STORAGE_KEY, JSON.stringify(updated));
    } catch {}
  }, []);

  const totalPocketed = data.pockets.reduce((s, p) => s + (p.amount || 0), 0);
  const totalSaved = (data.savings || []).reduce((s, g) => s + (g.saved || 0), 0);
  const freeBalance = data.balance - totalPocketed - totalSaved;
  const totalSpent = data.transactions.filter(t => t.type === "debit").reduce((s, t) => s + t.amount, 0);
  const totalReceived = data.transactions.filter(t => t.type === "credit").reduce((s, t) => s + t.amount, 0);

  function openModal(name, prefill = {}) { setForm(prefill); setModal(name); }
  function closeModal() { setModal(null); setForm({}); }

  function handleSetBalance() {
    const b = parseFloat(form.balance);
    if (isNaN(b) || b < 0) return;
    save({ ...data, balance: b, lastUpdated: new Date().toISOString() });
    closeModal();
  }

  function handleSavePocket() {
    const name = (form.name || "").trim();
    const amount = parseFloat(form.amount) || 0;
    if (!name) return;
    const colorIdx = parseInt(form.colorIdx ?? 0);
    if (form.editId) {
      save({ ...data, pockets: data.pockets.map(p => p.id === form.editId ? { ...p, name, amount, colorIdx } : p) });
    } else {
      save({ ...data, pockets: [...data.pockets, { id: Date.now().toString(), name, amount, colorIdx, createdAt: new Date().toISOString() }] });
    }
    closeModal();
  }

  function handleDeletePocket(id) {
    save({ ...data, pockets: data.pockets.filter(p => p.id !== id) });
    closeModal();
  }

  function handleAddTransaction() {
    const amount = parseFloat(form.amount);
    if (!form.type || isNaN(amount) || amount <= 0) return;
    const tx = {
      id: Date.now().toString(), type: form.type, amount,
      category: form.category || "General", pocketId: form.pocketId || null,
      note: form.note || "", date: new Date().toISOString(),
    };
    let newBalance = data.balance;
    let newPockets = [...data.pockets];
    if (form.type === "debit") {
      newBalance = data.balance - amount;
      if (form.pocketId) newPockets = newPockets.map(p => p.id === form.pocketId ? { ...p, amount: Math.max(0, p.amount - amount) } : p);
    } else {
      newBalance = data.balance + amount;
    }
    save({ ...data, balance: newBalance, pockets: newPockets, transactions: [tx, ...data.transactions] });
    closeModal();
  }

  function handleSaveNote() {
    const text = (form.text || "").trim();
    if (!text) return;
    if (form.editId) {
      save({ ...data, notes: data.notes.map(n => n.id === form.editId ? { ...n, text, updatedAt: new Date().toISOString() } : n) });
    } else {
      save({ ...data, notes: [{ id: Date.now().toString(), text, createdAt: new Date().toISOString() }, ...data.notes] });
    }
    closeModal();
  }

  function handleDeleteNote(id) { save({ ...data, notes: data.notes.filter(n => n.id !== id) }); }
  function handleDeleteTx(id) { save({ ...data, transactions: data.transactions.filter(t => t.id !== id) }); }

  // SAVINGS HANDLERS
  function handleSaveSavingsGoal() {
    const name = (form.name || "").trim();
    const target = parseFloat(form.target) || 0;
    if (!name || target <= 0) return;
    const goal = {
      id: form.editId || Date.now().toString(),
      name, target,
      saved: form.editId ? (data.savings.find(g => g.id === form.editId)?.saved || 0) : 0,
      emoji: form.emoji || "🎯",
      deadline: form.deadline || null,
      history: form.editId ? (data.savings.find(g => g.id === form.editId)?.history || []) : [],
      createdAt: form.editId ? (data.savings.find(g => g.id === form.editId)?.createdAt) : new Date().toISOString(),
    };
    const savings = form.editId
      ? (data.savings || []).map(g => g.id === form.editId ? goal : g)
      : [...(data.savings || []), goal];
    save({ ...data, savings });
    closeModal();
  }

  function handleDeleteSavingsGoal(id) {
    const goal = (data.savings || []).find(g => g.id === id);
    const refund = goal ? (goal.saved || 0) : 0;
    save({ ...data, balance: data.balance + refund, savings: (data.savings || []).filter(g => g.id !== id) });
    closeModal();
  }

  function handleAddToSavings() {
    const amount = parseFloat(form.addAmount);
    if (isNaN(amount) || amount <= 0) return;
    const savings = (data.savings || []).map(g => {
      if (g.id !== form.goalId) return g;
      return {
        ...g,
        saved: (g.saved || 0) + amount,
        history: [{ type: "add", amount, date: new Date().toISOString(), note: form.note || "" }, ...(g.history || [])],
      };
    });
    save({ ...data, balance: data.balance - amount, savings });
    closeModal();
  }

  function handleWithdrawFromSavings() {
    const amount = parseFloat(form.withdrawAmount);
    if (isNaN(amount) || amount <= 0) return;
    const savings = (data.savings || []).map(g => {
      if (g.id !== form.goalId) return g;
      return {
        ...g,
        saved: Math.max(0, (g.saved || 0) - amount),
        history: [{ type: "withdraw", amount, date: new Date().toISOString(), note: form.note || "" }, ...(g.history || [])],
      };
    });
    save({ ...data, balance: data.balance + amount, savings });
    closeModal();
  }

  const filteredTx = data.transactions.filter(t => filter === "all" ? true : t.type === filter);

  const tabs = [
    { id: "home", icon: "🏠", label: "Home" },
    { id: "pockets", icon: "👛", label: "Pockets" },
    { id: "savings", icon: "🏦", label: "Savings" },
    { id: "transactions", icon: "↕️", label: "Txns" },
    { id: "notes", icon: "📝", label: "Notes" },
  ];

  return (
    <div style={{
      maxWidth: 480, margin: "0 auto", minHeight: "100vh",
      background: "#F7F4EF", fontFamily: "'Segoe UI', system-ui, sans-serif",
      paddingBottom: 88,
    }}>

      {/* HOME */}
      {page === "home" && (
        <div>
          <div style={{ background: "#2D2A26", padding: "32px 20px 24px", borderRadius: "0 0 28px 28px" }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start" }}>
              <div>
                <p style={{ color: "#B8A99A", margin: "0 0 4px", fontSize: 13 }}>Total Balance</p>
                <h1 style={{ color: "#FFF", margin: 0, fontSize: 32, fontWeight: 800, letterSpacing: -1 }}>
                  {formatCurrency(data.balance)}
                </h1>
                <p style={{ color: "#8A7B6F", margin: "6px 0 0", fontSize: 12 }}>
                  {data.lastUpdated ? `Updated ${timeAgo(data.lastUpdated)}` : "Tap Edit to set your balance"}
                </p>
              </div>
              <button onClick={() => openModal("balance", { balance: data.balance })} style={{
                background: "#FFF2", border: "1px solid #FFF3", color: "#FFF",
                padding: "8px 14px", borderRadius: 10, cursor: "pointer", fontSize: 13, fontWeight: 600
              }}>Edit</button>
            </div>
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr 1fr", gap: 8, marginTop: 20 }}>
              {[
                { label: "Free", val: freeBalance, clr: freeBalance >= 0 ? "#6EE7B7" : "#FCA5A5" },
                { label: "Pocketed", val: totalPocketed, clr: "#FCD34D" },
                { label: "Saved", val: totalSaved, clr: "#93C5FD" },
                { label: "Spent", val: totalSpent, clr: "#FCA5A5" },
              ].map(s => (
                <div key={s.label} style={{ background: "#FFF1", borderRadius: 10, padding: "8px 6px", textAlign: "center" }}>
                  <p style={{ color: s.clr, fontSize: 12, fontWeight: 700, margin: "0 0 2px" }}>{formatCurrency(s.val)}</p>
                  <p style={{ color: "#9A8B80", fontSize: 10, margin: 0 }}>{s.label}</p>
                </div>
              ))}
            </div>
          </div>

          <div style={{ padding: "20px 16px 0" }}>
            <p style={{ fontSize: 13, fontWeight: 700, color: "#8A7B6F", margin: "0 0 12px", letterSpacing: 0.5 }}>QUICK ACTIONS</p>
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
              <button onClick={() => openModal("transaction", { type: "debit" })} style={{ background: "#FEE2E2", border: "none", borderRadius: 14, padding: "16px", cursor: "pointer", textAlign: "left" }}>
                <div style={{ fontSize: 22, marginBottom: 6 }}>📤</div>
                <div style={{ fontSize: 14, fontWeight: 700, color: "#991B1B" }}>Withdraw</div>
                <div style={{ fontSize: 11, color: "#EF4444" }}>Record expense</div>
              </button>
              <button onClick={() => openModal("transaction", { type: "credit" })} style={{ background: "#D1FAE5", border: "none", borderRadius: 14, padding: "16px", cursor: "pointer", textAlign: "left" }}>
                <div style={{ fontSize: 22, marginBottom: 6 }}>📥</div>
                <div style={{ fontSize: 14, fontWeight: 700, color: "#065F46" }}>Add Money</div>
                <div style={{ fontSize: 11, color: "#059669" }}>Record income</div>
              </button>
            </div>
          </div>

          {(data.savings || []).length > 0 && (
            <div style={{ padding: "20px 16px 0" }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 12 }}>
                <p style={{ fontSize: 13, fontWeight: 700, color: "#8A7B6F", margin: 0, letterSpacing: 0.5 }}>SAVINGS GOALS</p>
                <button onClick={() => setPage("savings")} style={{ background: "none", border: "none", cursor: "pointer", fontSize: 12, color: "#B8A99A" }}>See all →</button>
              </div>
              {(data.savings || []).slice(0, 2).map(g => {
                const pct = g.target > 0 ? Math.min(100, (g.saved / g.target) * 100) : 0;
                return (
                  <div key={g.id} style={{ background: "#FFF", borderRadius: 14, padding: "14px", marginBottom: 8 }}>
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 8 }}>
                      <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                        <span style={{ fontSize: 22 }}>{g.emoji}</span>
                        <div>
                          <div style={{ fontWeight: 700, fontSize: 14, color: "#1A1A1A" }}>{g.name}</div>
                          <div style={{ fontSize: 11, color: "#9A8B80" }}>{formatCurrency(g.saved)} of {formatCurrency(g.target)}</div>
                        </div>
                      </div>
                      <span style={{ fontSize: 13, fontWeight: 800, color: pct >= 100 ? "#059669" : "#1A1A1A" }}>{pct.toFixed(0)}%</span>
                    </div>
                    <div style={{ background: "#F0EDE8", borderRadius: 6, height: 6 }}>
                      <div style={{ height: "100%", borderRadius: 6, background: pct >= 100 ? "#059669" : "#3B82F6", width: `${pct}%`, transition: "width 0.5s" }} />
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {data.pockets.length > 0 && (
            <div style={{ padding: "20px 16px 0" }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 12 }}>
                <p style={{ fontSize: 13, fontWeight: 700, color: "#8A7B6F", margin: 0, letterSpacing: 0.5 }}>MY POCKETS</p>
                <button onClick={() => setPage("pockets")} style={{ background: "none", border: "none", cursor: "pointer", fontSize: 12, color: "#B8A99A" }}>See all →</button>
              </div>
              <div style={{ display: "flex", gap: 10, overflowX: "auto", paddingBottom: 8 }}>
                {data.pockets.map(p => {
                  const clr = COLORS[p.colorIdx % COLORS.length];
                  return (
                    <div key={p.id} style={{ minWidth: 120, background: clr.bg, border: `1.5px solid ${clr.border}`, borderRadius: 14, padding: "12px 14px", flexShrink: 0 }}>
                      <div style={{ fontSize: 20, marginBottom: 4 }}>{clr.icon}</div>
                      <div style={{ fontSize: 12, fontWeight: 700, color: clr.text, marginBottom: 2 }}>{p.name}</div>
                      <div style={{ fontSize: 13, fontWeight: 800, color: clr.text }}>{formatCurrency(p.amount)}</div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {data.transactions.length > 0 && (
            <div style={{ padding: "20px 16px 0" }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 12 }}>
                <p style={{ fontSize: 13, fontWeight: 700, color: "#8A7B6F", margin: 0, letterSpacing: 0.5 }}>RECENT</p>
                <button onClick={() => setPage("transactions")} style={{ background: "none", border: "none", cursor: "pointer", fontSize: 12, color: "#B8A99A" }}>See all →</button>
              </div>
              {data.transactions.slice(0, 4).map(tx => (
                <div key={tx.id} style={{ background: "#FFF", borderRadius: 12, padding: "12px 14px", marginBottom: 8, display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                  <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
                    <div style={{ width: 36, height: 36, borderRadius: 10, background: tx.type === "credit" ? "#D1FAE5" : "#FEE2E2", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 16 }}>
                      {tx.type === "credit" ? "📥" : "📤"}
                    </div>
                    <div>
                      <div style={{ fontSize: 14, fontWeight: 600, color: "#1A1A1A" }}>{tx.category}</div>
                      <div style={{ fontSize: 11, color: "#9A8B80" }}>{tx.note || timeAgo(tx.date)}</div>
                    </div>
                  </div>
                  <div style={{ fontSize: 15, fontWeight: 700, color: tx.type === "credit" ? "#059669" : "#DC2626" }}>
                    {tx.type === "credit" ? "+" : "-"}{formatCurrency(tx.amount)}
                  </div>
                </div>
              ))}
            </div>
          )}

          {data.pockets.length === 0 && data.transactions.length === 0 && (data.savings || []).length === 0 && (
            <div style={{ textAlign: "center", padding: "40px 20px" }}>
              <div style={{ fontSize: 48, marginBottom: 12 }}>👛</div>
              <p style={{ color: "#9A8B80", fontSize: 15, margin: 0 }}>Set your balance, create pockets<br />and savings goals to get started!</p>
            </div>
          )}
        </div>
      )}

      {/* POCKETS */}
      {page === "pockets" && (
        <div style={{ padding: "24px 16px" }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 20 }}>
            <h2 style={{ margin: 0, fontSize: 22, fontWeight: 800, color: "#1A1A1A" }}>My Pockets 👛</h2>
            <Btn onClick={() => openModal("pocket")} style={{ padding: "8px 14px", fontSize: 13 }}>+ New</Btn>
          </div>
          <div style={{ background: "#2D2A26", borderRadius: 16, padding: "16px", marginBottom: 20 }}>
            <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 8 }}>
              <span style={{ color: "#B8A99A", fontSize: 13 }}>Total: {formatCurrency(data.balance)}</span>
              <span style={{ color: "#FCD34D", fontSize: 13 }}>Free: {formatCurrency(freeBalance)}</span>
            </div>
            <div style={{ background: "#FFF2", borderRadius: 6, height: 8, overflow: "hidden" }}>
              <div style={{ height: "100%", background: "#FCD34D", borderRadius: 6, width: `${data.balance > 0 ? Math.min(100, (totalPocketed / data.balance) * 100) : 0}%`, transition: "width 0.5s" }} />
            </div>
            <p style={{ color: "#8A7B6F", fontSize: 11, margin: "6px 0 0", textAlign: "right" }}>{formatCurrency(totalPocketed)} pocketed</p>
          </div>
          {data.pockets.length === 0 ? (
            <div style={{ textAlign: "center", padding: "40px 0" }}>
              <div style={{ fontSize: 40, marginBottom: 10 }}>📦</div>
              <p style={{ color: "#9A8B80" }}>No pockets yet. Create one!</p>
            </div>
          ) : data.pockets.map(p => {
            const clr = COLORS[p.colorIdx % COLORS.length];
            const pct = data.balance > 0 ? ((p.amount / data.balance) * 100).toFixed(1) : 0;
            return (
              <div key={p.id} style={{ background: "#FFF", borderRadius: 14, padding: "16px", marginBottom: 10, border: `2px solid ${clr.border}20` }}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start" }}>
                  <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                    <div style={{ width: 40, height: 40, borderRadius: 10, background: clr.bg, display: "flex", alignItems: "center", justifyContent: "center", fontSize: 20 }}>{clr.icon}</div>
                    <div>
                      <div style={{ fontWeight: 700, fontSize: 15, color: "#1A1A1A" }}>{p.name}</div>
                      <div style={{ fontSize: 11, color: "#9A8B80" }}>{pct}% of balance</div>
                    </div>
                  </div>
                  <div style={{ textAlign: "right" }}>
                    <div style={{ fontSize: 17, fontWeight: 800, color: clr.text }}>{formatCurrency(p.amount)}</div>
                    <button onClick={() => openModal("pocket", { editId: p.id, name: p.name, amount: p.amount, colorIdx: p.colorIdx ?? 0 })} style={{ background: "none", border: "none", cursor: "pointer", fontSize: 11, color: "#B8A99A" }}>Edit ✏️</button>
                  </div>
                </div>
                <div style={{ marginTop: 10, background: "#F0EDE8", borderRadius: 6, height: 6 }}>
                  <div style={{ height: "100%", background: clr.border, borderRadius: 6, width: `${Math.min(100, pct)}%` }} />
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* SAVINGS PAGE */}
      {page === "savings" && (
        <div style={{ padding: "24px 16px" }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 16 }}>
            <h2 style={{ margin: 0, fontSize: 22, fontWeight: 800, color: "#1A1A1A" }}>Savings 🏦</h2>
            <Btn onClick={() => openModal("savingsGoal")} style={{ padding: "8px 14px", fontSize: 13 }}>+ Goal</Btn>
          </div>

          {/* Summary */}
          <div style={{ background: "linear-gradient(135deg, #1E3A5F 0%, #2563EB 100%)", borderRadius: 18, padding: "20px", marginBottom: 20 }}>
            <p style={{ color: "#BFDBFE", margin: "0 0 4px", fontSize: 13 }}>Total Saved</p>
            <h2 style={{ color: "#FFF", margin: "0 0 12px", fontSize: 28, fontWeight: 800 }}>{formatCurrency(totalSaved)}</h2>
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
              <div style={{ background: "rgba(255,255,255,0.1)", borderRadius: 10, padding: "10px 12px" }}>
                <p style={{ color: "#BFDBFE", margin: "0 0 2px", fontSize: 11 }}>Active Goals</p>
                <p style={{ color: "#FFF", margin: 0, fontSize: 16, fontWeight: 700 }}>{(data.savings || []).filter(g => g.saved < g.target).length}</p>
              </div>
              <div style={{ background: "rgba(255,255,255,0.1)", borderRadius: 10, padding: "10px 12px" }}>
                <p style={{ color: "#BFDBFE", margin: "0 0 2px", fontSize: 11 }}>Completed</p>
                <p style={{ color: "#6EE7B7", margin: 0, fontSize: 16, fontWeight: 700 }}>{(data.savings || []).filter(g => g.saved >= g.target).length} 🎉</p>
              </div>
            </div>
          </div>

          {(data.savings || []).length === 0 ? (
            <div style={{ textAlign: "center", padding: "40px 0" }}>
              <div style={{ fontSize: 48, marginBottom: 12 }}>🎯</div>
              <p style={{ color: "#9A8B80", fontSize: 15 }}>No savings goals yet.</p>
              <p style={{ color: "#B8A99A", fontSize: 13, margin: 0 }}>Create a goal — holiday, gadget, emergency fund...</p>
            </div>
          ) : (
            (data.savings || []).map(g => {
              const pct = g.target > 0 ? Math.min(100, (g.saved / g.target) * 100) : 0;
              const remaining = Math.max(0, g.target - g.saved);
              const dl = daysLeft(g.deadline);
              const completed = g.saved >= g.target;
              return (
                <div key={g.id} style={{ background: "#FFF", borderRadius: 16, padding: "16px", marginBottom: 12, border: completed ? "2px solid #059669" : "1.5px solid #F0EDE8" }}>
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: 10 }}>
                    <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                      <div style={{ width: 44, height: 44, borderRadius: 12, background: completed ? "#D1FAE5" : "#EFF6FF", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 22 }}>{g.emoji}</div>
                      <div>
                        <div style={{ fontWeight: 700, fontSize: 15, color: "#1A1A1A" }}>{g.name}</div>
                        {completed
                          ? <div style={{ fontSize: 11, color: "#059669", fontWeight: 600 }}>✅ Goal reached!</div>
                          : <div style={{ fontSize: 11, color: "#9A8B80" }}>{formatCurrency(remaining)} more to go</div>
                        }
                      </div>
                    </div>
                    <div style={{ textAlign: "right" }}>
                      <div style={{ fontSize: 16, fontWeight: 800, color: completed ? "#059669" : "#1E3A5F" }}>{pct.toFixed(0)}%</div>
                      <button onClick={() => openModal("savingsGoal", { editId: g.id, name: g.name, target: g.target, emoji: g.emoji, deadline: g.deadline })} style={{ background: "none", border: "none", cursor: "pointer", fontSize: 11, color: "#B8A99A" }}>✏️ edit</button>
                    </div>
                  </div>

                  {/* Progress bar */}
                  <div style={{ background: "#F0EDE8", borderRadius: 8, height: 10, overflow: "hidden", marginBottom: 8 }}>
                    <div style={{ height: "100%", borderRadius: 8, background: completed ? "#059669" : "#2563EB", width: `${pct}%`, transition: "width 0.6s" }} />
                  </div>

                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 12 }}>
                    <span style={{ fontSize: 12, color: "#9A8B80" }}>{formatCurrency(g.saved)} saved</span>
                    <div style={{ display: "flex", gap: 6, alignItems: "center" }}>
                      {dl !== null && (
                        <span style={{ fontSize: 11, color: dl <= 7 ? "#DC2626" : "#9A8B80", background: dl <= 7 ? "#FEE2E2" : "#F0EDE8", padding: "2px 8px", borderRadius: 20 }}>
                          {dl > 0 ? `${dl}d left` : dl === 0 ? "Due today!" : "Overdue"}
                        </span>
                      )}
                      <span style={{ fontSize: 12, color: "#6B7280" }}>/ {formatCurrency(g.target)}</span>
                    </div>
                  </div>

                  {/* Action buttons */}
                  <div style={{ display: "flex", gap: 8 }}>
                    <button onClick={() => openModal("addToSavings", { goalId: g.id, goalName: g.name })} style={{
                      flex: 1, padding: "9px", borderRadius: 10, border: "none", cursor: "pointer",
                      background: "#EFF6FF", color: "#1D4ED8", fontWeight: 700, fontSize: 13
                    }}>+ Add</button>
                    <button onClick={() => openModal("withdrawSavings", { goalId: g.id, goalName: g.name, saved: g.saved })} style={{
                      flex: 1, padding: "9px", borderRadius: 10, border: "none", cursor: "pointer",
                      background: "#FEF3C7", color: "#92400E", fontWeight: 700, fontSize: 13
                    }}>↩ Withdraw</button>
                    {g.history && g.history.length > 0 && (
                      <button onClick={() => openModal("savingsHistory", { goal: g })} style={{
                        padding: "9px 12px", borderRadius: 10, border: "none", cursor: "pointer",
                        background: "#F0EDE8", color: "#6B5E52", fontSize: 13
                      }}>📋</button>
                    )}
                  </div>
                </div>
              );
            })
          )}
        </div>
      )}

      {/* TRANSACTIONS */}
      {page === "transactions" && (
        <div style={{ padding: "24px 16px" }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 16 }}>
            <h2 style={{ margin: 0, fontSize: 22, fontWeight: 800, color: "#1A1A1A" }}>Transactions ↕️</h2>
            <Btn onClick={() => openModal("transaction")} style={{ padding: "8px 14px", fontSize: 13 }}>+ Add</Btn>
          </div>
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10, marginBottom: 16 }}>
            <div style={{ background: "#D1FAE5", borderRadius: 12, padding: "12px 14px" }}>
              <p style={{ margin: "0 0 4px", fontSize: 11, color: "#065F46", fontWeight: 600 }}>TOTAL CREDITED</p>
              <p style={{ margin: 0, fontSize: 16, fontWeight: 800, color: "#059669" }}>+{formatCurrency(totalReceived)}</p>
            </div>
            <div style={{ background: "#FEE2E2", borderRadius: 12, padding: "12px 14px" }}>
              <p style={{ margin: "0 0 4px", fontSize: 11, color: "#991B1B", fontWeight: 600 }}>TOTAL WITHDRAWN</p>
              <p style={{ margin: 0, fontSize: 16, fontWeight: 800, color: "#DC2626" }}>-{formatCurrency(totalSpent)}</p>
            </div>
          </div>
          <div style={{ display: "flex", gap: 8, marginBottom: 16 }}>
            {["all", "credit", "debit"].map(f => (
              <button key={f} onClick={() => setFilter(f)} style={{
                padding: "7px 16px", borderRadius: 20, border: "none", cursor: "pointer", fontSize: 13, fontWeight: 600,
                background: filter === f ? "#2D2A26" : "#F0EDE8",
                color: filter === f ? "#FFF" : "#6B5E52"
              }}>{f === "all" ? "All" : f === "credit" ? "📥 Credited" : "📤 Withdrawn"}</button>
            ))}
          </div>
          {filteredTx.length === 0 ? (
            <div style={{ textAlign: "center", padding: "40px 0" }}>
              <div style={{ fontSize: 40, marginBottom: 10 }}>📋</div>
              <p style={{ color: "#9A8B80" }}>No transactions yet</p>
            </div>
          ) : filteredTx.map(tx => (
            <div key={tx.id} style={{ background: "#FFF", borderRadius: 12, padding: "14px", marginBottom: 8, display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
                <div style={{ width: 40, height: 40, borderRadius: 10, background: tx.type === "credit" ? "#D1FAE5" : "#FEE2E2", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 18 }}>
                  {tx.type === "credit" ? "📥" : "📤"}
                </div>
                <div>
                  <div style={{ fontSize: 14, fontWeight: 700, color: "#1A1A1A" }}>{tx.category}</div>
                  {tx.note && <div style={{ fontSize: 12, color: "#9A8B80", marginTop: 1 }}>{tx.note}</div>}
                  <div style={{ fontSize: 11, color: "#B8A99A", marginTop: 2 }}>
                    {new Date(tx.date).toLocaleDateString("en-IN", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })}
                    {tx.pocketId && ` • ${data.pockets.find(p => p.id === tx.pocketId)?.name}`}
                  </div>
                </div>
              </div>
              <div style={{ textAlign: "right" }}>
                <div style={{ fontSize: 15, fontWeight: 800, color: tx.type === "credit" ? "#059669" : "#DC2626" }}>
                  {tx.type === "credit" ? "+" : "-"}{formatCurrency(tx.amount)}
                </div>
                <button onClick={() => handleDeleteTx(tx.id)} style={{ background: "none", border: "none", cursor: "pointer", fontSize: 11, color: "#EF4444" }}>delete</button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* NOTES */}
      {page === "notes" && (
        <div style={{ padding: "24px 16px" }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 20 }}>
            <h2 style={{ margin: 0, fontSize: 22, fontWeight: 800, color: "#1A1A1A" }}>Notes 📝</h2>
            <Btn onClick={() => openModal("note")} style={{ padding: "8px 14px", fontSize: 13 }}>+ Note</Btn>
          </div>
          {data.notes.length === 0 ? (
            <div style={{ textAlign: "center", padding: "40px 0" }}>
              <div style={{ fontSize: 40, marginBottom: 10 }}>📒</div>
              <p style={{ color: "#9A8B80" }}>Add notes about spending, reminders, or money goals</p>
            </div>
          ) : data.notes.map(note => (
            <div key={note.id} style={{ background: "#FFFDF0", border: "1.5px solid #FCD34D", borderRadius: 14, padding: "14px 16px", marginBottom: 10 }}>
              <p style={{ margin: "0 0 8px", fontSize: 14, color: "#1A1A1A", lineHeight: 1.6 }}>{note.text}</p>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                <span style={{ fontSize: 11, color: "#B8A99A" }}>{timeAgo(note.updatedAt || note.createdAt)}</span>
                <div style={{ display: "flex", gap: 8 }}>
                  <button onClick={() => openModal("note", { editId: note.id, text: note.text })} style={{ background: "none", border: "none", cursor: "pointer", fontSize: 12, color: "#B8A99A" }}>✏️ Edit</button>
                  <button onClick={() => handleDeleteNote(note.id)} style={{ background: "none", border: "none", cursor: "pointer", fontSize: 12, color: "#EF4444" }}>🗑️</button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* BOTTOM NAV */}
      <div style={{
        position: "fixed", bottom: 0, left: "50%", transform: "translateX(-50%)",
        width: "100%", maxWidth: 480, background: "#FFF",
        borderTop: "1px solid #E0DDD8", display: "flex", zIndex: 100,
        paddingBottom: "env(safe-area-inset-bottom)"
      }}>
        {tabs.map(tab => (
          <button key={tab.id} onClick={() => setPage(tab.id)} style={{
            flex: 1, padding: "10px 0 6px", border: "none", background: "none", cursor: "pointer",
            display: "flex", flexDirection: "column", alignItems: "center", gap: 2
          }}>
            <span style={{ fontSize: 18 }}>{tab.icon}</span>
            <span style={{ fontSize: 9, fontWeight: page === tab.id ? 700 : 400, color: page === tab.id ? "#2D2A26" : "#9A8B80" }}>{tab.label}</span>
            {page === tab.id && <div style={{ width: 14, height: 2, background: "#2D2A26", borderRadius: 2 }} />}
          </button>
        ))}
      </div>

      {/* MODALS */}
      {modal === "balance" && (
        <Modal title="Set Balance" onClose={closeModal}>
          <p style={{ fontSize: 13, color: "#9A8B80", margin: "0 0 16px" }}>Enter your current balance — no bank details needed, just the number!</p>
          <Input label="Balance Amount (₹)" type="number" placeholder="e.g. 25000" value={form.balance || ""} onChange={e => setForm({ ...form, balance: e.target.value })} />
          <div style={{ display: "flex", gap: 10 }}>
            <Btn variant="secondary" onClick={closeModal} style={{ flex: 1 }}>Cancel</Btn>
            <Btn onClick={handleSetBalance} style={{ flex: 1 }}>Save</Btn>
          </div>
        </Modal>
      )}

      {modal === "pocket" && (
        <Modal title={form.editId ? "Edit Pocket" : "New Pocket"} onClose={closeModal}>
          <Input label="Pocket Name" placeholder="e.g. Rent, Food, Emergency..." value={form.name || ""} onChange={e => setForm({ ...form, name: e.target.value })} />
          <Input label="Amount (₹)" type="number" placeholder="e.g. 5000" value={form.amount || ""} onChange={e => setForm({ ...form, amount: e.target.value })} />
          <div style={{ marginBottom: 16 }}>
            <label style={{ display: "block", fontSize: 13, fontWeight: 600, color: "#555", marginBottom: 8 }}>Pick a Color</label>
            <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
              {COLORS.map((c, i) => (
                <button key={i} onClick={() => setForm({ ...form, colorIdx: i })} style={{ width: 36, height: 36, borderRadius: 8, background: c.bg, border: form.colorIdx == i ? `2.5px solid ${c.border}` : `1.5px solid ${c.border}50`, cursor: "pointer", fontSize: 18 }}>{c.icon}</button>
              ))}
            </div>
          </div>
          <div style={{ display: "flex", gap: 10 }}>
            {form.editId && <Btn variant="danger" onClick={() => handleDeletePocket(form.editId)} style={{ flex: 1 }}>Delete</Btn>}
            <Btn variant="secondary" onClick={closeModal} style={{ flex: 1 }}>Cancel</Btn>
            <Btn onClick={handleSavePocket} style={{ flex: 2 }}>{form.editId ? "Update" : "Create"}</Btn>
          </div>
        </Modal>
      )}

      {modal === "savingsGoal" && (
        <Modal title={form.editId ? "Edit Goal" : "New Savings Goal"} onClose={closeModal}>
          <div style={{ marginBottom: 14 }}>
            <label style={{ display: "block", fontSize: 13, fontWeight: 600, color: "#555", marginBottom: 8 }}>Pick an Emoji</label>
            <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
              {SAVING_EMOJIS.map(e => (
                <button key={e} onClick={() => setForm({ ...form, emoji: e })} style={{
                  width: 38, height: 38, borderRadius: 8, border: form.emoji === e ? "2.5px solid #2563EB" : "1.5px solid #E0DDD8",
                  background: form.emoji === e ? "#EFF6FF" : "#FFF", cursor: "pointer", fontSize: 20
                }}>{e}</button>
              ))}
            </div>
          </div>
          <Input label="Goal Name" placeholder="e.g. Holiday Trip, New Phone..." value={form.name || ""} onChange={e => setForm({ ...form, name: e.target.value })} />
          <Input label="Target Amount (₹)" type="number" placeholder="e.g. 50000" value={form.target || ""} onChange={e => setForm({ ...form, target: e.target.value })} />
          <Input label="Deadline (optional)" type="date" value={form.deadline || ""} onChange={e => setForm({ ...form, deadline: e.target.value })} />
          <div style={{ display: "flex", gap: 10 }}>
            {form.editId && <Btn variant="danger" onClick={() => handleDeleteSavingsGoal(form.editId)} style={{ flex: 1 }}>Delete</Btn>}
            <Btn variant="secondary" onClick={closeModal} style={{ flex: 1 }}>Cancel</Btn>
            <Btn onClick={handleSaveSavingsGoal} style={{ flex: 2 }}>{form.editId ? "Update" : "Create Goal"}</Btn>
          </div>
        </Modal>
      )}

      {modal === "addToSavings" && (
        <Modal title={`Add to "${form.goalName}"`} onClose={closeModal}>
          <div style={{ background: "#EFF6FF", borderRadius: 10, padding: "12px 14px", marginBottom: 16 }}>
            <p style={{ margin: 0, fontSize: 13, color: "#1E40AF" }}>Available to save: <strong>{formatCurrency(freeBalance)}</strong></p>
          </div>
          <Input label="Amount to Add (₹)" type="number" placeholder="e.g. 1000" value={form.addAmount || ""} onChange={e => setForm({ ...form, addAmount: e.target.value })} />
          <div style={{ marginBottom: 16 }}>
            <label style={{ display: "block", fontSize: 13, fontWeight: 600, color: "#555", marginBottom: 6 }}>Note (optional)</label>
            <input value={form.note || ""} onChange={e => setForm({ ...form, note: e.target.value })} placeholder="e.g. Monthly savings" style={{ width: "100%", padding: "10px 14px", border: "1.5px solid #E0DDD8", borderRadius: 10, fontSize: 14, outline: "none", boxSizing: "border-box" }} />
          </div>
          <div style={{ display: "flex", gap: 10 }}>
            <Btn variant="secondary" onClick={closeModal} style={{ flex: 1 }}>Cancel</Btn>
            <Btn onClick={handleAddToSavings} style={{ flex: 2, background: "#2563EB" }}>💰 Add to Savings</Btn>
          </div>
        </Modal>
      )}

      {modal === "withdrawSavings" && (
        <Modal title={`Withdraw from "${form.goalName}"`} onClose={closeModal}>
          <div style={{ background: "#FEF3C7", borderRadius: 10, padding: "12px 14px", marginBottom: 16 }}>
            <p style={{ margin: 0, fontSize: 13, color: "#92400E" }}>Available in this goal: <strong>{formatCurrency(form.saved)}</strong></p>
          </div>
          <Input label="Amount to Withdraw (₹)" type="number" placeholder="e.g. 500" value={form.withdrawAmount || ""} onChange={e => setForm({ ...form, withdrawAmount: e.target.value })} />
          <div style={{ marginBottom: 16 }}>
            <label style={{ display: "block", fontSize: 13, fontWeight: 600, color: "#555", marginBottom: 6 }}>Reason (optional)</label>
            <input value={form.note || ""} onChange={e => setForm({ ...form, note: e.target.value })} placeholder="e.g. Emergency" style={{ width: "100%", padding: "10px 14px", border: "1.5px solid #E0DDD8", borderRadius: 10, fontSize: 14, outline: "none", boxSizing: "border-box" }} />
          </div>
          <div style={{ display: "flex", gap: 10 }}>
            <Btn variant="secondary" onClick={closeModal} style={{ flex: 1 }}>Cancel</Btn>
            <Btn onClick={handleWithdrawFromSavings} style={{ flex: 2, background: "#D97706" }}>↩ Withdraw</Btn>
          </div>
        </Modal>
      )}

      {modal === "savingsHistory" && form.goal && (
        <Modal title={`${form.goal.emoji} ${form.goal.name} — History`} onClose={closeModal}>
          {(form.goal.history || []).length === 0 ? (
            <p style={{ color: "#9A8B80", textAlign: "center" }}>No history yet</p>
          ) : (
            (form.goal.history || []).map((h, i) => (
              <div key={i} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "10px 0", borderBottom: "1px solid #F0EDE8" }}>
                <div>
                  <div style={{ fontSize: 14, fontWeight: 600, color: h.type === "add" ? "#1D4ED8" : "#D97706" }}>
                    {h.type === "add" ? "💰 Added" : "↩ Withdrawn"}
                  </div>
                  {h.note && <div style={{ fontSize: 12, color: "#9A8B80" }}>{h.note}</div>}
                  <div style={{ fontSize: 11, color: "#B8A99A" }}>{timeAgo(h.date)}</div>
                </div>
                <div style={{ fontSize: 15, fontWeight: 700, color: h.type === "add" ? "#059669" : "#DC2626" }}>
                  {h.type === "add" ? "+" : "-"}{formatCurrency(h.amount)}
                </div>
              </div>
            ))
          )}
        </Modal>
      )}

      {modal === "transaction" && (
        <Modal title="Add Transaction" onClose={closeModal}>
          <div style={{ display: "flex", gap: 8, marginBottom: 16 }}>
            {["debit", "credit"].map(t => (
              <button key={t} onClick={() => setForm({ ...form, type: t })} style={{
                flex: 1, padding: "10px", borderRadius: 10, border: "none", cursor: "pointer", fontWeight: 700, fontSize: 14,
                background: form.type === t ? (t === "credit" ? "#D1FAE5" : "#FEE2E2") : "#F0EDE8",
                color: form.type === t ? (t === "credit" ? "#059669" : "#DC2626") : "#9A8B80"
              }}>{t === "debit" ? "📤 Withdraw" : "📥 Credit"}</button>
            ))}
          </div>
          <Input label="Amount (₹)" type="number" placeholder="0.00" value={form.amount || ""} onChange={e => setForm({ ...form, amount: e.target.value })} />
          <div style={{ marginBottom: 14 }}>
            <label style={{ display: "block", fontSize: 13, fontWeight: 600, color: "#555", marginBottom: 6 }}>Category</label>
            <select value={form.category || ""} onChange={e => setForm({ ...form, category: e.target.value })} style={{ width: "100%", padding: "10px 14px", border: "1.5px solid #E0DDD8", borderRadius: 10, fontSize: 15, color: "#1A1A1A", background: "#FFF", outline: "none" }}>
              <option value="">Select category...</option>
              {["Food", "Transport", "Shopping", "Bills", "Entertainment", "Medical", "Education", "Rent", "Salary", "Freelance", "Gift", "Other"].map(c => (
                <option key={c} value={c}>{c}</option>
              ))}
            </select>
          </div>
          {form.type === "debit" && data.pockets.length > 0 && (
            <div style={{ marginBottom: 14 }}>
              <label style={{ display: "block", fontSize: 13, fontWeight: 600, color: "#555", marginBottom: 6 }}>From Pocket (optional)</label>
              <select value={form.pocketId || ""} onChange={e => setForm({ ...form, pocketId: e.target.value })} style={{ width: "100%", padding: "10px 14px", border: "1.5px solid #E0DDD8", borderRadius: 10, fontSize: 15, background: "#FFF", outline: "none" }}>
                <option value="">None (from free balance)</option>
                {data.pockets.map(p => <option key={p.id} value={p.id}>{COLORS[p.colorIdx % COLORS.length].icon} {p.name} — {formatCurrency(p.amount)}</option>)}
              </select>
            </div>
          )}
          <div style={{ marginBottom: 16 }}>
            <label style={{ display: "block", fontSize: 13, fontWeight: 600, color: "#555", marginBottom: 6 }}>Note (optional)</label>
            <textarea value={form.note || ""} onChange={e => setForm({ ...form, note: e.target.value })} placeholder="Add a note..." rows={2} style={{ width: "100%", padding: "10px 14px", border: "1.5px solid #E0DDD8", borderRadius: 10, fontSize: 14, color: "#1A1A1A", background: "#FFF", outline: "none", resize: "none", boxSizing: "border-box" }} />
          </div>
          <div style={{ display: "flex", gap: 10 }}>
            <Btn variant="secondary" onClick={closeModal} style={{ flex: 1 }}>Cancel</Btn>
            <Btn onClick={handleAddTransaction} style={{ flex: 2, background: form.type === "credit" ? "#059669" : "#DC2626" }}>
              {form.type === "credit" ? "Add Credit +" : "Add Withdrawal -"}
            </Btn>
          </div>
        </Modal>
      )}

      {modal === "note" && (
        <Modal title={form.editId ? "Edit Note" : "New Note"} onClose={closeModal}>
          <textarea value={form.text || ""} onChange={e => setForm({ ...form, text: e.target.value })} placeholder="Write a note about your finances, goals, reminders..." rows={5} style={{ width: "100%", padding: "12px 14px", border: "1.5px solid #E0DDD8", borderRadius: 10, fontSize: 14, color: "#1A1A1A", background: "#FFF", outline: "none", resize: "none", boxSizing: "border-box", marginBottom: 14 }} />
          <div style={{ display: "flex", gap: 10 }}>
            <Btn variant="secondary" onClick={closeModal} style={{ flex: 1 }}>Cancel</Btn>
            <Btn onClick={handleSaveNote} style={{ flex: 2 }}>{form.editId ? "Update" : "Save Note"}</Btn>
          </div>
        </Modal>
      )}
    </div>
  );
}
