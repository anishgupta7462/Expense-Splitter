import { useEffect, useMemo, useState } from "react";
import { api } from "../api";
import { formatPaise, rupeesToPaise } from "../utils/money";

export default function GroupDetailPage({ group, onBack }) {
  const [tab, setTab] = useState("expenses"); // "expenses" | "balances" | "settle"
  const [ledger, setLedger] = useState({
    expenses: [],
    balancesPaise: {},
    suggestedSettlements: [],
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  // Add Expense form state
  const [description, setDescription] = useState("");
  const [amountRupees, setAmountRupees] = useState("");
  const [splitType, setSplitType] = useState("equal"); // "equal" | "exact" | "percentage"
  const [customValues, setCustomValues] = useState({}); // { [userId]: string }
  const [submitting, setSubmitting] = useState(false);
  const [settlingKey, setSettlingKey] = useState(null);

  // Add Member form state
  const [memberEmail, setMemberEmail] = useState("");
  const [addingMember, setAddingMember] = useState(false);
  const [memberMsg, setMemberMsg] = useState("");

  async function loadLedger() {
    setError("");
    try {
      const data = await api.getGroupLedger(group._id);
      setLedger({
        expenses: data.expenses || [],
        balancesPaise: data.balancesPaise || {},
        suggestedSettlements: data.suggestedSettlements || [],
      });
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadLedger();
  }, [group._id]);

  // All group members normalized as [{ _id, name, email }]
  const membersList = useMemo(() => {
    return (group.members || [])
      .map((m) => (typeof m === "object" && m._id ? m : { _id: String(m), name: `Member (${String(m).slice(-4)})` }))
      .filter((m) => m._id);
  }, [group.members]);

  // Map userId -> display name from group members & populated expenses
  const userNameMap = useMemo(() => {
    const map = {};
    membersList.forEach((m) => {
      map[m._id] = m.name || m.email || m._id;
    });
    ledger.expenses.forEach((exp) => {
      if (exp.paidBy?._id) {
        map[exp.paidBy._id] = exp.paidBy.name || exp.paidBy.email;
      }
      (exp.splitBetween || []).forEach((s) => {
        if (s.user?._id) {
          map[s.user._id] = s.user.name || s.user.email;
        }
      });
    });
    return map;
  }, [membersList, ledger.expenses]);

  const getName = (id) => userNameMap[id] || `Member (${String(id).slice(-4)})`;

  function handleCustomChange(userId, value) {
    setCustomValues((prev) => ({ ...prev, [userId]: value }));
  }

  async function handleAddExpense(e) {
    e.preventDefault();
    const paise = rupeesToPaise(amountRupees);
    if (!description.trim() || paise <= 0) {
      setError("Enter a valid description and amount.");
      return;
    }

    const payload = {
      groupId: group._id,
      description: description.trim(),
      amountPaise: paise,
      splitType,
    };

    if (splitType === "exact") {
      const customSplits = membersList.map((m) => ({
        user: m._id,
        sharePaise: rupeesToPaise(customValues[m._id] || "0"),
      }));
      const total = customSplits.reduce((acc, s) => acc + s.sharePaise, 0);
      if (total !== paise) {
        setError(`Exact amounts must add up to ${formatPaise(paise)} (currently ${formatPaise(total)}).`);
        return;
      }
      payload.customSplits = customSplits;
    } else if (splitType === "percentage") {
      const customSplits = membersList.map((m) => ({
        user: m._id,
        percent: Number(customValues[m._id] || 0),
      }));
      const totalPct = customSplits.reduce((acc, s) => acc + s.percent, 0);
      if (Math.abs(totalPct - 100) > 0.01) {
        setError(`Percentages must add up to 100% (currently ${totalPct}%).`);
        return;
      }
      payload.customSplits = customSplits;
    }

    setSubmitting(true);
    setError("");
    try {
      await api.addExpense(payload);
      setDescription("");
      setAmountRupees("");
      setSplitType("equal");
      setCustomValues({});
      await loadLedger();
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  }

  async function handleMarkPaid(settlement, key) {
    setSettlingKey(key);
    setError("");
    try {
      await api.settleDebt({
        groupId: group._id,
        fromUserId: settlement.from,
        toUserId: settlement.to,
        amountPaise: settlement.amountPaise,
      });
      await loadLedger();
    } catch (err) {
      setError(err.message);
    } finally {
      setSettlingKey(null);
    }
  }

  async function handleAddMember(e) {
    e.preventDefault();
    const email = memberEmail.trim();
    if (!email) return;

    setAddingMember(true);
    setError("");
    setMemberMsg("");
    try {
      const updatedGroup = await api.addGroupMember(group._id, email);
      setMemberEmail("");
      setMemberMsg("Member added!");
      if (updatedGroup?.members) {
        group.members = updatedGroup.members;
      }
      await loadLedger();
    } catch (err) {
      setError(err.message);
    } finally {
      setAddingMember(false);
    }
  }

  const balanceEntries = Object.entries(ledger.balancesPaise);

  return (
    <div style={styles.page}>
      <div style={styles.container}>
        <header style={styles.header}>
          <button onClick={onBack} style={styles.backBtn}>
            ← Groups
          </button>
          <h1 style={styles.title}>{group.name}</h1>
          <div style={{ width: "64px" }} />
        </header>

        <form onSubmit={handleAddMember} style={{ display: "flex", gap: "8px", marginBottom: "12px" }}>
          <input
            style={{ ...styles.input, flex: 1 }}
            type="email"
            placeholder="Add friend by email (e.g. rahul@iitr.ac.in)"
            value={memberEmail}
            onChange={(e) => setMemberEmail(e.target.value)}
            required
          />
          <button type="submit" style={styles.primaryBtn} disabled={addingMember}>
            {addingMember ? "Adding..." : "+ Member"}
          </button>
        </form>
        {memberMsg && (
          <p style={{ margin: "0 0 12px", fontSize: "13px", color: "#1f6f4a" }}>
            {memberMsg}
          </p>
        )}

        <div style={styles.tabs}>
          {[
            { id: "expenses", label: "Expenses" },
            { id: "balances", label: "Balances" },
            {
              id: "settle",
              label: `Settle Up (${ledger.suggestedSettlements.length})`,
            },
          ].map((t) => (
            <button
              key={t.id}
              onClick={() => setTab(t.id)}
              style={{
                ...styles.tab,
                ...(tab === t.id ? styles.activeTab : {}),
              }}
            >
              {t.label}
            </button>
          ))}
        </div>

        {error && <p style={styles.error}>{error}</p>}

        {loading ? (
          <p style={styles.muted}>Loading ledger...</p>
        ) : (
          <>
            {tab === "expenses" && (
              <div>
                <form onSubmit={handleAddExpense} style={styles.addForm}>
                  <input
                    style={styles.input}
                    type="text"
                    placeholder="What was it for? (e.g. Dinner, Cab)"
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    required
                  />
                  <div style={styles.amountRow}>
                    <input
                      style={{ ...styles.input, flex: 1 }}
                      type="number"
                      step="0.01"
                      min="0.01"
                      placeholder="Amount in ₹"
                      value={amountRupees}
                      onChange={(e) => setAmountRupees(e.target.value)}
                      required
                    />
                    <select
                      style={styles.select}
                      value={splitType}
                      onChange={(e) => {
                        setSplitType(e.target.value);
                        setCustomValues({});
                      }}
                    >
                      <option value="equal">Equal</option>
                      <option value="exact">Exact (₹)</option>
                      <option value="percentage">Percent (%)</option>
                    </select>
                    <button
                      type="submit"
                      style={styles.primaryBtn}
                      disabled={submitting}
                    >
                      {submitting ? "Saving..." : "+ Add"}
                    </button>
                  </div>

                  {splitType !== "equal" && (
                    <div style={styles.customBox}>
                      <div style={styles.customHint}>
                        {splitType === "exact"
                          ? "Enter each member's exact share in ₹:"
                          : "Enter each member's share in % (total 100%):"}
                      </div>
                      {membersList.map((m) => (
                        <div key={m._id} style={styles.customRow}>
                          <span style={styles.customName}>{getName(m._id)}</span>
                          <input
                            style={styles.customInput}
                            type="number"
                            step="0.01"
                            min="0"
                            placeholder={splitType === "exact" ? "₹ 0.00" : "0 %"}
                            value={customValues[m._id] || ""}
                            onChange={(e) => handleCustomChange(m._id, e.target.value)}
                          />
                        </div>
                      ))}
                    </div>
                  )}
                </form>

                {ledger.expenses.length === 0 ? (
                  <div style={styles.card}>
                    <p style={{ margin: 0, color: "#666660", fontSize: "14px" }}>
                      No expenses yet. Add the first one above.
                    </p>
                  </div>
                ) : (
                  <div style={styles.list}>
                    {ledger.expenses.map((exp) => (
                      <div key={exp._id} style={styles.expenseRow}>
                        <div>
                          <div style={styles.expDesc}>{exp.description}</div>
                          <div style={styles.expMeta}>
                            Paid by {exp.paidBy?.name || getName(exp.paidBy)}
                          </div>
                        </div>
                        <div style={styles.expAmount}>
                          {formatPaise(exp.amountPaise)}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {tab === "balances" && (
              <div style={styles.list}>
                {balanceEntries.length === 0 ? (
                  <div style={styles.card}>No balances yet.</div>
                ) : (
                  balanceEntries.map(([userId, paise]) => {
                    const isPositive = paise > 0;
                    const isNegative = paise < 0;
                    return (
                      <div key={userId} style={styles.expenseRow}>
                        <div style={styles.expDesc}>{getName(userId)}</div>
                        <div
                          style={{
                            fontWeight: 600,
                            fontSize: "15px",
                            color: isPositive
                              ? "#1f6f4a"
                              : isNegative
                              ? "#c0392b"
                              : "#666660",
                          }}
                        >
                          {isPositive
                            ? `gets ${formatPaise(paise)}`
                            : isNegative
                            ? `owes ${formatPaise(paise)}`
                            : "settled"}
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            )}

            {tab === "settle" && (
              <div style={styles.list}>
                {ledger.suggestedSettlements.length === 0 ? (
                  <div style={styles.card}>
                    <p style={{ margin: 0, color: "#1f6f4a", fontWeight: 500 }}>
                      All settled up! Nobody owes anything.
                    </p>
                  </div>
                ) : (
                  ledger.suggestedSettlements.map((s, idx) => {
                    const key = `${s.from}-${s.to}-${idx}`;
                    return (
                      <div key={key} style={styles.expenseRow}>
                        <div>
                          <div style={styles.expDesc}>
                            {getName(s.from)} pays {getName(s.to)}
                          </div>
                          <div style={styles.expMeta}>
                            {formatPaise(s.amountPaise)}
                          </div>
                        </div>
                        <button
                          onClick={() => handleMarkPaid(s, key)}
                          disabled={settlingKey === key}
                          style={styles.settleBtn}
                        >
                          {settlingKey === key ? "Saving..." : "Mark Paid"}
                        </button>
                      </div>
                    );
                  })
                )}
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}

const styles = {
  page: {
    minHeight: "100vh",
    backgroundColor: "#f7f7f5",
    padding: "16px",
    fontFamily: "system-ui, -apple-system, sans-serif",
  },
  container: { maxWidth: "560px", margin: "0 auto" },
  header: {
    display: "flex",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: "16px",
  },
  backBtn: {
    background: "none",
    border: "none",
    padding: 0,
    fontSize: "14px",
    color: "#1f4e3d",
    fontWeight: 600,
    cursor: "pointer",
  },
  title: { margin: 0, fontSize: "19px", color: "#1c1c1a" },
  tabs: {
    display: "flex",
    gap: "6px",
    backgroundColor: "#e9e9e3",
    padding: "4px",
    borderRadius: "10px",
    marginBottom: "16px",
  },
  tab: {
    flex: 1,
    border: "none",
    background: "transparent",
    padding: "8px 6px",
    fontSize: "13px",
    fontWeight: 500,
    color: "#555550",
    borderRadius: "7px",
    cursor: "pointer",
  },
  activeTab: {
    backgroundColor: "#fff",
    color: "#1c1c1a",
    fontWeight: 600,
  },
  addForm: {
    display: "flex",
    flexDirection: "column",
    gap: "8px",
    marginBottom: "16px",
  },
  amountRow: { display: "flex", gap: "8px" },
  input: {
    padding: "10px 12px",
    fontSize: "14px",
    borderRadius: "8px",
    border: "1px solid #d4d4ce",
    backgroundColor: "#fff",
    outline: "none",
  },
  select: {
    padding: "10px 8px",
    fontSize: "14px",
    borderRadius: "8px",
    border: "1px solid #d4d4ce",
    backgroundColor: "#fff",
    outline: "none",
    cursor: "pointer",
  },
  customBox: {
    backgroundColor: "#fff",
    border: "1px solid #e6e6e1",
    borderRadius: "8px",
    padding: "12px",
    display: "flex",
    flexDirection: "column",
    gap: "8px",
  },
  customHint: {
    fontSize: "12px",
    color: "#666660",
    fontWeight: 500,
  },
  customRow: {
    display: "flex",
    alignItems: "center",
    justifyContent: "space-between",
    gap: "12px",
  },
  customName: {
    fontSize: "14px",
    color: "#1c1c1a",
    fontWeight: 500,
  },
  customInput: {
    width: "110px",
    padding: "6px 10px",
    fontSize: "14px",
    borderRadius: "6px",
    border: "1px solid #d4d4ce",
    textAlign: "right",
  },
  primaryBtn: {
    padding: "10px 16px",
    fontSize: "14px",
    fontWeight: 600,
    color: "#fff",
    backgroundColor: "#1f4e3d",
    border: "none",
    borderRadius: "8px",
    cursor: "pointer",
  },
  error: {
    margin: "0 0 12px",
    fontSize: "13px",
    color: "#c0392b",
    backgroundColor: "#fdf2f2",
    padding: "8px 10px",
    borderRadius: "6px",
  },
  muted: { fontSize: "14px", color: "#666660" },
  card: {
    backgroundColor: "#fff",
    border: "1px solid #e6e6e1",
    borderRadius: "12px",
    padding: "20px",
    textAlign: "center",
  },
  list: { display: "flex", flexDirection: "column", gap: "8px" },
  expenseRow: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    backgroundColor: "#fff",
    border: "1px solid #e6e6e1",
    borderRadius: "10px",
    padding: "14px 16px",
  },
  expDesc: { fontSize: "15px", fontWeight: 500, color: "#1c1c1a" },
  expMeta: { fontSize: "13px", color: "#666660", marginTop: "2px" },
  expAmount: { fontSize: "15px", fontWeight: 600, color: "#1c1c1a" },
  settleBtn: {
    padding: "7px 12px",
    fontSize: "13px",
    fontWeight: 600,
    color: "#1f4e3d",
    backgroundColor: "#e8f2ee",
    border: "1px solid #b9d7ca",
    borderRadius: "7px",
    cursor: "pointer",
  },
};