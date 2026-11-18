function escapeHtml(value) {
  return String(value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");
}

function cleanText(value) {
  return String(value).replace(/[\r\n]+/g, " ");
}

export function orderConfirmation(order) {
  const items = order.items.map((item) => ({
    title: String(item.title),
    quantity: Number(item.quantity),
    price: Number(item.price),
  }));

  const shippingCost = Number(order.shippingCost);

  const itemsTotal = items.reduce(
    (sum, item) => sum + item.quantity * item.price,
    0,
  );

  const total = itemsTotal + shippingCost;

  const productRows = items
    .map(
      (item) => `
      <tr>
        <td>${escapeHtml(item.title)}</td>
        <td>${item.quantity}</td>
        <td>${item.price.toFixed(2)} kr</td>
      </tr>
    `,
    )
    .join("");

  const html = `
    <h1>Tack för din beställning!</h1>
    <p>Hej ${escapeHtml(order.name)}!</p>

    <table>
      <thead>
        <tr>
          <th>Produkt</th>
          <th>Antal</th>
          <th>Pris</th>
        </tr>
      </thead>
      <tbody>
        ${productRows}
      </tbody>
    </table>

    <p>Frakt: ${shippingCost.toFixed(2)} kr</p>
    <h2>Totalt: ${total.toFixed(2)} kr</h2>
  `;

  const text = `
Tack för din beställning!

Hej ${cleanText(order.name)}!

${items
  .map(
    (item) =>
      `${cleanText(item.title)} - ${item.quantity} st - ${item.price.toFixed(2)} kr`,
  )
  .join("\n")}

Frakt: ${shippingCost.toFixed(2)} kr
Totalt: ${total.toFixed(2)} kr
`;

  const subject = `Orderbekräftelse #${order.id}`;

  return {
    to: order.email,
    subject,
    html,
    text,
  };
}
