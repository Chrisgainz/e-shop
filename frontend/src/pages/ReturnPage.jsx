import { useEffect, useState, useContext } from "react";
import { useSearchParams, Link } from "react-router-dom";
import api from "../api/axios";
import { CartContext } from "../context/CartContext";
import styles from "./ReturnPage.module.css";

const ReturnPage = () => {
  const { clearCart } = useContext(CartContext);
  const [searchParams] = useSearchParams();
  const [status, setStatus] = useState("checking");
  const [errorMessage, setErrorMessage] = useState("");

  useEffect(() => {
    const sessionId = searchParams.get("session_id");

    if (!sessionId) {
      setStatus("missing");
      return;
    }

    const checkOrder = async () => {
      try {
        const response = await api.get("/orders/status", {
          params: { session_id: sessionId },
        });

        setStatus(response.data.status);

        if (response.data.status === "paid") {
          clearCart();
        }
      } catch (error) {
        console.error("Could not check order status:", error);
        setErrorMessage("Kunde inte kontrollera betalstatusen.");
        setStatus("error");
      }
    };

    checkOrder();
  }, [searchParams, clearCart]);

  return (
    <main className={styles.page}>
      

      {status === "checking" && <p>Kontrollerar din betalning...</p>}
      {status === "pending" && (
        <p>
          Din betalning behandlas fortfarande. Vänligen kontrollera igen om en
          stund.
        </p>
      )}
      {status === "paid" && (
        <>
          <p>Tack! Din betalning har bekräftats.</p>
          <Link to="/">Fortsätt handla</Link>
        </>
      )}
      {status === "cancelled" && (
        <p>Denna kassa-session har gått ut eller avbrutits.</p>
      )}
      {status === "missing" && <p>Ingen kassa-session angavs.</p>}
      {status === "error" && <p role="alert">{errorMessage}</p>}
    </main>
  );
};

export default ReturnPage;
