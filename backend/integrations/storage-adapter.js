import { randomUUID } from "node:crypto";
import { createClient } from "@supabase/supabase-js";

const SUPABASE_URL = process.env.SUPABASE_URL ?? "";
const SECRET_KEY = process.env.SUPABASE_SECRET_KEY ?? "";
const BUCKET = process.env.SUPABASE_BUCKET ?? "product-images";
const TIMEOUT_MS = 10_000;

if (!SUPABASE_URL || !SECRET_KEY) {
  throw new Error(
    "Supabase is not configured. Check SUPABASE_URL and SUPABASE_SECRET_KEY in your backend .env file.",
  );
}

const supabase = createClient(SUPABASE_URL, SECRET_KEY, {
  global: {
    fetch: (input, init) =>
      fetch(input, {
        ...init,
        signal: AbortSignal.timeout(TIMEOUT_MS),
      }),
  },
});

const EXTENSIONS = {
  "image/png": "png",
  "image/jpeg": "jpg",
};

export async function uploadProductImage(sku, image) {
  const extension = EXTENSIONS[image.mimeType];

  if (!extension) {
    throw new Error("Only JPEG and PNG images are supported.");
  }

  const path = `products/${sku}/${randomUUID()}.${extension}`;

  const { error } = await supabase.storage
    .from(BUCKET)
    .upload(path, image.buffer, {
      contentType: image.mimeType,
      upsert: false,
    });

  if (error) {
    throw new Error(`Could not upload image to Supabase: ${error.message}`);
  }

  const { data } = supabase.storage.from(BUCKET).getPublicUrl(path);

  return {
    path,
    url: data.publicUrl,
  };
}

export async function removeProductImage(path) {
  const { error } = await supabase.storage.from(BUCKET).remove([path]);

  if (error) {
    throw new Error(`Could not delete image from Supabase: ${error.message}`);
  }
}
