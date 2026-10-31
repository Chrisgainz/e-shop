import React from "react";
import { useState, useContext } from "react";
import { CartContext } from "../context/CartContext";
import { useCallback } from "react";
import { loadStripe } from "@stripe/stripe-js";
import {
  EmbeddedCheckout,
  EmbeddedCheckoutProvider,
} from "@stripe/react-stripe-js";
import api from "../api/axios";
import styles from "./CheckoutPage.module.css";

const stripePromise = loadStripe(import.meta.env.VITE_STRIPE_PUBLISHABLE_KEY);

const POINT_METHODS = ["service_point", "parcel_locker"];

const POINT_HEADINGS = {
  service_point: "Service points",
  parcel_locker: "Parcel lockers",
};

const formatDate = (isoDate) => {
  const [year, month, day] = isoDate.split("-").map(Number);

  return new Date(year, month - 1, day).toLocaleDateString("sv-SE", {
    weekday: "long",
    day: "numeric",
    month: "long",
  });
};

const formatPrice = (price) => (price === 0 ? "Free" : `${price} SEK`);

const estimateKey = (method, servicePointId) =>
  method === "home_delivery" ? method : `${method}:${servicePointId}`;

const CheckoutPage = () => {
  const { cart } = useContext(CartContext);

  const [customer, setCustomer] = useState({
    name: "",
    email: "",
    street: "",
    streetNumber: "",
    postalCode: "",
    city: "",
  });

  const [step, setStep] = useState("address");
  const [loading, setLoading] = useState(false);
  const [options, setOptions] = useState(null);
  const [points, setPoints] = useState({});
  const [estimates, setEstimates] = useState({});
  const [selection, setSelection] = useState({
    method: "home_delivery",
    servicePointId: null,
  });
  const [errorMessage, setErrorMessage] = useState("");

  const handleChange = (e) => {
    setCustomer({
      ...customer,
      [e.target.name]: e.target.value,
    });
  };

  const cartItems = () =>
    cart.map((item) => ({
      sku: item.sku,
      quantity: item.quantity ?? 1,
    }));

  const addressParams = () => ({
    postalCode: customer.postalCode,
    streetName: customer.street,
    streetNumber: customer.streetNumber,
  });

  const fetchEstimate = async (method, servicePointId) => {
    const key = estimateKey(method, servicePointId);

    try {
      const response = await api.get("/shipping/estimate", {
        params: { method, servicePointId, ...addressParams() },
      });

      setEstimates((prev) => ({
        ...prev,
        [key]: response.data.estimatedDelivery,
      }));
    } catch {
      setEstimates((prev) => ({ ...prev, [key]: null }));
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErrorMessage("");
    setLoading(true);

    const [optionsResult, serviceResult, lockerResult, homeEstimate] =
      await Promise.allSettled([
        api.post("/shipping/options", { items: cartItems() }),
        api.get("/shipping/service-points", {
          params: { method: "service_point", ...addressParams() },
        }),
        api.get("/shipping/service-points", {
          params: { method: "parcel_locker", ...addressParams() },
        }),
        api.get("/shipping/estimate", {
          params: { method: "home_delivery", ...addressParams() },
        }),
      ]);

    setLoading(false);

    if (optionsResult.status === "rejected") {
      setErrorMessage(
        optionsResult.reason.response?.data?.error ||
          "Could not load delivery options. Please try again.",
      );
      return;
    }

    setOptions(optionsResult.value.data);

    setPoints({
      service_point:
        serviceResult.status === "fulfilled"
          ? serviceResult.value.data.servicePoints
          : null,
      parcel_locker:
        lockerResult.status === "fulfilled"
          ? lockerResult.value.data.servicePoints
          : null,
    });

    setEstimates({
      home_delivery:
        homeEstimate.status === "fulfilled"
          ? homeEstimate.value.data.estimatedDelivery
          : null,
    });

    setSelection({ method: "home_delivery", servicePointId: null });
    setStep("shipping");
  };

  const selectMethod = (method) => {
    setSelection({ method, servicePointId: null });
  };

  const selectPoint = (method, servicePointId) => {
    setSelection({ method, servicePointId });

    if (!(estimateKey(method, servicePointId) in estimates)) {
      fetchEstimate(method, servicePointId);
    }
  };

  const selectedMethod = options?.methods.find(
    (method) => method.method === selection.method,
  );

  const selectionValid =
    selection.method === "home_delivery" || Boolean(selection.servicePointId);

  const handleContinue = () => {
    setErrorMessage("");
    setStep("payment");
  };

  const fetchClientSecret = useCallback(async () => {
    try {
      const items = cart.map((item) => ({
        sku: item.sku,
        quantity: item.quantity ?? 1,
      }));

      const response = await api.post("/checkout/embedded", {
        items,
        customer,
        shipping:
          selection.method === "home_delivery"
            ? { method: selection.method }
            : {
                method: selection.method,
                servicePointId: selection.servicePointId,
              },
      });

      return response.data.clientSecret;
    } catch (error) {
      setErrorMessage(
        error.response?.data?.error ||
          "Could not start payment. Please try again.",
      );

      throw error;
    }
  }, [cart, customer, selection]);

  const renderEstimate = (key) =>
    estimates[key] ? (
      <span className={styles.estimate}>
        Estimated delivery: {formatDate(estimates[key])}
      </span>
    ) : null;

  const field = (name, label, type = "text", extra = {}) => (
    <div className={styles.inputGroup}>
      <label htmlFor={name}>{label}</label>
      <input
        type={type}
        id={name}
        name={name}
        value={customer[name]}
        onChange={handleChange}
        required
        {...extra}
      />
    </div>
  );

  return (
    <main className={styles.checkoutPage}>
      <h1>Checkout</h1>

      {step === "address" && (
        <form className={styles.checkoutForm} onSubmit={handleSubmit}>
          {field("name", "Name:")}
          {field("email", "Email:", "email")}
          {field("street", "Street:")}
          {field("streetNumber", "Street number:")}
          {field("postalCode", "Postal code:", "text", {
            pattern: "\\d{3}\\s?\\d{2}",
            inputMode: "numeric",
            title: "Five digits, for example 603 82",
          })}
          {field("city", "City:")}

          {errorMessage && <p role="alert">{errorMessage}</p>}

          <button type="submit" disabled={loading}>
            {loading ? "Loading..." : "Continue"}
          </button>
        </form>
      )}

      {step === "shipping" && options && (
        <div className={styles.shippingStep}>
          <h2>Delivery</h2>

          {options.methods.map(({ method, label, price }) => (
            <div key={method} className={styles.methodBlock}>
              <label className={styles.methodOption}>
                <input
                  type="radio"
                  name="shippingMethod"
                  checked={selection.method === method}
                  onChange={() => selectMethod(method)}
                />
                <span>{label}</span>
                <span className={styles.price}>{formatPrice(price)}</span>
              </label>

              {method === "home_delivery" && renderEstimate("home_delivery")}

              {POINT_METHODS.includes(method) && selection.method === method && (
                <div className={styles.pointList}>
                  <h3>{POINT_HEADINGS[method]}</h3>

                  {points[method] === null && (
                    <p className={styles.note}>
                      Pickup locations are not available right now. Choose home
                      delivery or try again later.
                    </p>
                  )}

                  {points[method]?.length === 0 && (
                    <p className={styles.note}>
                      No locations found near your address.
                    </p>
                  )}

                  {points[method]?.map((point) => (
                    <label key={point.id} className={styles.pointOption}>
                      <input
                        type="radio"
                        name="servicePoint"
                        checked={selection.servicePointId === point.id}
                        onChange={() => selectPoint(method, point.id)}
                      />
                      <span>
                        <strong>{point.name}</strong>
                        <br />
                        {point.address}
                        {point.distanceMeters !== null &&
                          ` (${point.distanceMeters} m)`}
                        <br />
                        {renderEstimate(estimateKey(method, point.id))}
                      </span>
                    </label>
                  ))}
                </div>
              )}
            </div>
          ))}

          <p className={styles.summary}>
            Items: {options.subtotal} SEK
            <br />
            Shipping: {selectedMethod ? formatPrice(selectedMethod.price) : "-"}
            <br />
            <strong>
              Total: {options.subtotal + (selectedMethod?.price ?? 0)} SEK
            </strong>
          </p>

          <div className={styles.actions}>
            <button
              type="button"
              className={styles.secondaryButton}
              onClick={() => setStep("address")}
            >
              Change address
            </button>

            <button
              type="button"
              className={styles.primaryButton}
              disabled={!selectionValid}
              onClick={handleContinue}
            >
              Continue to payment
            </button>
          </div>
        </div>
      )}

      {step === "payment" && (
        <div>
          <h2>Payment</h2>

          {errorMessage && <p role="alert">{errorMessage}</p>}

          <EmbeddedCheckoutProvider
            stripe={stripePromise}
            options={{ fetchClientSecret }}
          >
            <EmbeddedCheckout />
          </EmbeddedCheckoutProvider>
        </div>
      )}
    </main>
  );
};

export default CheckoutPage;
