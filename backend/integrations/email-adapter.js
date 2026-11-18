import { z } from "zod";

const API_KEY = process.env.RESEND_API_KEY;
const FROM = process.env.EMAIL_FROM;

const resendResponseSchema = z.object({
  id: z.string().min(1),
});

export async function sendEmail({ to, subject, html, text, orderId }) {
  if (!API_KEY || !FROM) {
    throw new Error("Resend API key or sender address is missing.");
  }

  const response = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${API_KEY}`,
      "Content-Type": "application/json",
      "Idempotency-Key": `order-confirmation/${orderId}`,
    },
    body: JSON.stringify({
      from: FROM,
      to,
      subject,
      html,
      text,
    }),
    signal: AbortSignal.timeout(5000),
  });

  const answer = await response.json().catch(() => null);

  if (!response.ok) {
    throw new Error(
      `Resend error (${response.status}): ${answer?.message ?? "Unknown error"}`,
    );
  }

  const parsed = resendResponseSchema.safeParse(answer);

  if (!parsed.success) {
    throw new Error("Invalid response from Resend");
  }

  return parsed.data.id;
}
