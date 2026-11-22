import { useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import styles from "./LoginPage.module.css";

function LoginPage() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const googleError = searchParams.get("error");

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const googleErrorMessages = {
    google_cancelled: "Google-inloggningen avbröts.",
    google_failed: "Det gick inte att logga in med Google. Försök igen.",
    google_no_verified_email: "Din e-postadress hos Google är inte verifierad.",
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    setError("");
    setLoading(true);

    try {
      await login(email, password);
      navigate("/");
    } catch (error) {
      setError(error.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className={styles.loginPage}>
      <h1>Logga in</h1>

      <form className={styles.loginForm} onSubmit={handleSubmit}>
        <div className={styles.inputGroup}>
          <label htmlFor="email">E-post</label>
          <input
            id="email"
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
          />
        </div>

        <div className={styles.inputGroup}>
          <label htmlFor="password">Lösenord</label>
          <input
            id="password"
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
          />
        </div>

        {(error || googleErrorMessages[googleError]) && (
          <p role="alert">{error || googleErrorMessages[googleError]}</p>
        )}

        <button type="submit" disabled={loading}>
          {loading ? "Loggar in..." : "Logga in"}
        </button>
      </form>

      <div className={styles.extAuth}>
        <button
          type="button"
          onClick={() => {
            window.location.href = "/api/auth/google";
          }}
        >
          Logga in med Google
        </button>

        <p>
          Har du inget konto? <Link to="/register">Skapa konto</Link>
        </p>
      </div>
    </main>
  );
}

export default LoginPage;
