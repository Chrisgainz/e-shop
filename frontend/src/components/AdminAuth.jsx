import { useState } from "react";

function AdminAuth({ children }) {
  const [authenticated, setAuthenticated] = useState(
    sessionStorage.getItem("adminAuthenticated") === "true" &&
      Boolean(sessionStorage.getItem("adminPassword")),
  );

  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const handleLogin = async (e) => {
    e.preventDefault();
    setError("");
    setLoading(true);

    try {
      const response = await fetch("/api/admin/auth", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ password }),
      });

      const data = await response.json();

      if (!response.ok || !data.authenticated) {
        throw new Error(data.error || "Felaktigt administratörslösenord.");
      }

      sessionStorage.setItem("adminAuthenticated", "true");
      sessionStorage.setItem("adminPassword", password);

      setAuthenticated(true);
      setPassword("");
    } catch (error) {
      setError(error.message);
    } finally {
      setLoading(false);
    }
  };

  if (authenticated) {
    return children;
  }

  return (
    <main>
      <h1>Admininloggning</h1>

      <form onSubmit={handleLogin}>
        <label htmlFor="admin-password">Administratörslösenord</label>

        <input
          id="admin-password"
          type="password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          required
        />

        <button type="submit" disabled={loading}>
          {loading ? "Loggar in..." : "Logga in"}
        </button>

        {error && <p role="alert">{error}</p>}
      </form>
    </main>
  );
}

export default AdminAuth;
