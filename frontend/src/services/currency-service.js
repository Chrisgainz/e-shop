import api from "../api/axios.js";

export async function getRates(base = "USD") {
  const response = await api.get("/currency/rates", {
    params: {
      base,
    },
  });

  return response.data;
}
