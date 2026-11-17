import { useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { useAuth } from "../context/AuthContext";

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
    <main>
      <h1>Logga in</h1>

      <form onSubmit={handleSubmit}>
        <div>
          <label htmlFor="email">E-post</label>
          <input
            id="email"
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
          />
        </div>

        <div>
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

      <div>
        <p>eller</p>

        <button
          type="button"
          onClick={() => {
            window.location.href = "/api/auth/google";
          }}
        >
          Logga in med Google
        </button>
      </div>

      <p>
        Har du inget konto? <Link to="/register">Skapa konto</Link>
      </p>
    </main>
  );
}

export default LoginPage;
