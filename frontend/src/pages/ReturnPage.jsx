import { useEffect, useState, useContext } from "react";
import { useSearchParams, Link } from "react-router-dom";
import api from "../api/axios";
import { CartContext } from "../context/CartContext";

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
        setErrorMessage("We could not check your payment status right now.");
        setStatus("error");
      }
    };

    checkOrder();
  }, [searchParams, clearCart]);

  return (
    <main>
      <h1>Order status</h1>

      {status === "checking" && <p>Checking your payment...</p>}
      {status === "pending" && (
        <p>
          Your payment is still being processed. Please check again shortly.
        </p>
      )}
      {status === "paid" && (
        <>
          <p>Thank you! Your payment has been confirmed.</p>
          <Link to="/">Continue shopping</Link>
        </>
      )}
      {status === "cancelled" && (
        <p>This checkout session has expired or been cancelled.</p>
      )}
      {status === "missing" && <p>No checkout session was provided.</p>}
      {status === "error" && <p role="alert">{errorMessage}</p>}
    </main>
  );
};

export default ReturnPage;
