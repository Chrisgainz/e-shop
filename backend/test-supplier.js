
import "dotenv/config";
import { getSupplierCatalog } from "./integrations/supplier-adapter.js";

async function testSupplier() {
  try {
    const products = await getSupplierCatalog("xml");

    console.log("Products received:", products.length);
    console.log("First product:", products[0]);

    const invalidPrice = products.filter(
      (product) => !Number.isFinite(product.price),
    );

    console.log("Products with invalid prices:", invalidPrice.length);
    console.log(
      "Products with invalid prices:",
      invalidPrice.map((product) => product.sku),
    );
  } catch (error) {
    console.error("Test failed:", error.message);
    console.error("Cause:", error.cause);
  }
}

testSupplier();
