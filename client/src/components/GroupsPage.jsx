import { useEffect, useState } from "react";
import { api } from "../api";

export default function GroupsPage({ user, onSelectGroup, onLogout }) {
  const [groups, setGroups] = useState([]);
  const [newGroupName, setNewGroupName] = useState("");
  const [loading, setLoading] = useState(true);
  const [creating, setCreating] = useState(false);
  const [error, setError] = useState("");

  async function loadGroups() {
    setError("");
    try {
      const data = await api.getGroups();
      setGroups(Array.isArray(data) ? data : []);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadGroups();
  }, []);

  async function handleCreateGroup(e) {
    e.preventDefault();
    const trimmed = newGroupName.trim();
    if (!trimmed) return;

    setCreating(true);
    setError("");
    try {
      const created = await api.createGroup(trimmed);
      setGroups((prev) => [created, ...prev]);
      setNewGroupName("");
    } catch (err) {
      setError(err.message);
    } finally {
      setCreating(false);
    }
  }

  return (
    <div style={styles.page}>
      <div style={styles.container}>
        <header style={styles.header}>
          <div>
            <h1 style={styles.title}>Hisaab-Kitaab</h1>
            <p style={styles.subtitle}>
              Hi {user?.name || user?.email || "there"} — pick a group
            </p>
          </div>
          <button onClick={onLogout} style={styles.logoutBtn}>
            Log out
          </button>
        </header>

        <form onSubmit={handleCreateGroup} style={styles.newGroupForm}>
          <input
            style={styles.input}
            type="text"
            placeholder="New group (e.g. Goa Trip, Canteen, Wing 4B)"
            value={newGroupName}
            onChange={(e) => setNewGroupName(e.target.value)}
            required
          />
          <button type="submit" style={styles.createBtn} disabled={creating}>
            {creating ? "Adding..." : "+ Create"}
          </button>
        </form>

        {error && <p style={styles.error}>{error}</p>}

        {loading ? (
          <p style={styles.muted}>Loading your groups...</p>
        ) : groups.length === 0 ? (
          <div style={styles.emptyCard}>
            <p style={{ margin: 0, color: "#555550" }}>
              No groups yet. Create one above to start splitting bills.
            </p>
          </div>
        ) : (
          <div style={styles.list}>
            {groups.map((group) => {
              const memberCount = group.members?.length || 1;
              return (
                <button
                  key={group._id}
                  onClick={() => onSelectGroup(group)}
                  style={styles.groupCard}
                >
                  <div>
                    <div style={styles.groupName}>{group.name}</div>
                    <div style={styles.groupMeta}>
                      {memberCount} {memberCount === 1 ? "member" : "members"}
                    </div>
                  </div>
                  <span style={styles.arrow}>→</span>
                </button>
              );
            })}
          </div>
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
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: "20px",
  },
  title: { margin: 0, fontSize: "22px", color: "#1c1c1a" },
  subtitle: { margin: "4px 0 0", fontSize: "13px", color: "#666660" },
  logoutBtn: {
    background: "none",
    border: "1px solid #d4d4ce",
    borderRadius: "8px",
    padding: "7px 12px",
    fontSize: "13px",
    color: "#444440",
    cursor: "pointer",
  },
  newGroupForm: { display: "flex", gap: "8px", marginBottom: "16px" },
  input: {
    flex: 1,
    padding: "10px 12px",
    fontSize: "14px",
    borderRadius: "8px",
    border: "1px solid #d4d4ce",
    backgroundColor: "#fff",
    outline: "none",
  },
  createBtn: {
    padding: "10px 14px",
    fontSize: "14px",
    fontWeight: 600,
    color: "#fff",
    backgroundColor: "#1f4e3d",
    border: "none",
    borderRadius: "8px",
    cursor: "pointer",
    whiteSpace: "nowrap",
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
  emptyCard: {
    backgroundColor: "#fff",
    border: "1px solid #e6e6e1",
    borderRadius: "12px",
    padding: "24px",
    textAlign: "center",
    fontSize: "14px",
  },
  list: { display: "flex", flexDirection: "column", gap: "10px" },
  groupCard: {
    width: "100%",
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    textAlign: "left",
    backgroundColor: "#fff",
    border: "1px solid #e6e6e1",
    borderRadius: "12px",
    padding: "16px",
    cursor: "pointer",
  },
  groupName: { fontSize: "16px", fontWeight: 600, color: "#1c1c1a" },
  groupMeta: { fontSize: "13px", color: "#666660", marginTop: "3px" },
  arrow: { fontSize: "18px", color: "#888882" },
};