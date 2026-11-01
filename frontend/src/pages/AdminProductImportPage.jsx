import { useState } from "react";
import styles from "./AdminProductImportPage.module.css";

function AdminProductImportPage() {
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState(null);
  const [error, setError] = useState("");

  const importProducts = async (format) => {
    setLoading(true);
    setResult(null);
    setError("");

    try {
      const response = await fetch(
        `http://localhost:3000/api/admin/products/import/${format}`,
        {
          method: "POST",
        },
      );

      const responseText = await response.text();

      let data;

      try {
        data = JSON.parse(responseText);
      } catch {
        throw new Error(`Invalid server response. Status: ${response.status}`);
      }

      if (!response.ok) {
        throw new Error(data.error || "Import failed.");
      }

      setResult(data);
    } catch (error) {
      setError(
        error instanceof Error ? error.message : "Something went wrong.",
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className={styles.importPage}>
      <h1>Importera produkter från leverantör</h1>

      <p className={styles.description}>
        Importera produkter från leverantörens katalog med CSV eller XML.
        Befintliga produkter uppdateras baserat på deras SKU.
      </p>

      <section className={styles.importSection}>
        <h2>Import från leverantör</h2>

        <p>Välj det format du vill importera med.</p>

        <div className={styles.importButtons}>
          <button onClick={() => importProducts("csv")} disabled={loading}>
            Importera CSV
          </button>

          <button onClick={() => importProducts("xml")} disabled={loading}>
            Importera XML
          </button>
        </div>

        {loading && <p className={styles.loading}>Importerar produkter...</p>}

        {error && (
          <p className={styles.error} role="alert">
            {error}
          </p>
        )}
      </section>

      {result && (
        <section className={styles.result}>
          <h2>Import slutförd: {result.format.toUpperCase()}</h2>

          {result.warning && (
            <p className={styles.warning} role="alert">
              {result.warning}
            </p>
          )}

          <ul className={styles.resultList}>
            <li>
              <span>Mottagna produkter</span>
              <strong>{result.received}</strong>
            </li>

            <li>
              <span>Skapade</span>
              <strong>{result.created}</strong>
            </li>

            <li>
              <span>Uppdaterade</span>
              <strong>{result.updated}</strong>
            </li>

            <li>
              <span>Hoppade över</span>
              <strong>{result.skipped}</strong>
            </li>
          </ul>

          {result.skippedProducts.length > 0 && (
            <div className={styles.skipped}>
              <h3>Hoppade över produkter</h3>

              <ul>
                {result.skippedProducts.map((product, index) => (
                  <li key={`${product.sku}-${index}`}>
                    <strong>{product.sku ?? "Unknown SKU"}</strong>
                    {" — "}
                    {product.reasons.join(", ")}
                  </li>
                ))}
              </ul>
            </div>
          )}
        </section>
      )}
    </main>
  );
}

export default AdminProductImportPage;
