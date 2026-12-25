import { useState } from "react";
import { api, setToken, setStoredUser } from "../api";

export default function AuthPage({ onAuthSuccess }) {
  const [mode, setMode] = useState("login"); // "login" | "register"
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e) {
    e.preventDefault();
    setError("");
    setLoading(true);

    try {
      const data =
        mode === "login"
          ? await api.login({ email: email.trim(), password })
          : await api.register({
              name: name.trim(),
              email: email.trim(),
              password,
            });

      setToken(data.token);
      setStoredUser(data.user || { email: email.trim(), name: name.trim() });
      onAuthSuccess(data.user || { email: email.trim(), name: name.trim() });
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div style={styles.page}>
      <div style={styles.card}>
        <div style={styles.header}>
          <h1 style={styles.title}>Hisaab-Kitaab</h1>
          <p style={styles.subtitle}>
            Hostel & trip expenses, split cleanly in paise.
          </p>
        </div>

        <form onSubmit={handleSubmit} style={styles.form}>
          {mode === "register" && (
            <label style={styles.label}>
              Name
              <input
                style={styles.input}
                type="text"
                placeholder="e.g. Anish"
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
              />
            </label>
          )}

          <label style={styles.label}>
            Email
            <input
              style={styles.input}
              type="email"
              placeholder="you@iitr.ac.in"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
            />
          </label>

          <label style={styles.label}>
            Password
            <input
              style={styles.input}
              type="password"
              placeholder="••••••••"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
              minLength={6}
            />
          </label>

          {error && <p style={styles.error}>{error}</p>}

          <button type="submit" style={styles.button} disabled={loading}>
            {loading
              ? "Please wait..."
              : mode === "login"
              ? "Log in"
              : "Create account"}
          </button>
        </form>

        <p style={styles.switchText}>
          {mode === "login" ? "New here?" : "Already have an account?"}{" "}
          <button
            type="button"
            style={styles.linkBtn}
            onClick={() => {
              setMode(mode === "login" ? "register" : "login");
              setError("");
            }}
          >
            {mode === "login" ? "Sign up" : "Log in"}
          </button>
        </p>
      </div>
    </div>
  );
}

const styles = {
  page: {
    minHeight: "100vh",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    padding: "16px",
    backgroundColor: "#f7f7f5",
    fontFamily: "system-ui, -apple-system, sans-serif",
  },
  card: {
    width: "100%",
    maxWidth: "380px",
    backgroundColor: "#ffffff",
    borderRadius: "14px",
    padding: "28px 24px",
    border: "1px solid #e6e6e1",
  },
  header: { marginBottom: "22px" },
  title: { margin: 0, fontSize: "24px", color: "#1c1c1a" },
  subtitle: { margin: "6px 0 0", fontSize: "14px", color: "#666660" },
  form: { display: "flex", flexDirection: "column", gap: "14px" },
  label: {
    display: "flex",
    flexDirection: "column",
    gap: "6px",
    fontSize: "13px",
    fontWeight: 500,
    color: "#333330",
  },
  input: {
    padding: "10px 12px",
    fontSize: "15px",
    borderRadius: "8px",
    border: "1px solid #d4d4ce",
    outline: "none",
  },
  error: {
    margin: 0,
    fontSize: "13px",
    color: "#c0392b",
    backgroundColor: "#fdf2f2",
    padding: "8px 10px",
    borderRadius: "6px",
  },
  button: {
    marginTop: "6px",
    padding: "11px",
    fontSize: "15px",
    fontWeight: 600,
    color: "#ffffff",
    backgroundColor: "#1f4e3d",
    border: "none",
    borderRadius: "8px",
    cursor: "pointer",
  },
  switchText: {
    marginTop: "18px",
    marginBottom: 0,
    fontSize: "13px",
    color: "#666660",
    textAlign: "center",
  },
  linkBtn: {
    background: "none",
    border: "none",
    padding: 0,
    color: "#1f4e3d",
    fontWeight: 600,
    cursor: "pointer",
  },
};