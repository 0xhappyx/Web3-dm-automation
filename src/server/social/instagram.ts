import axios from "axios";

const GRAPH_API_BASE_URL = "https://graph.facebook.com/v27.0";

// defined the asynchronous function ?
// validated the access token ?
// try and catch block ?
// GET req. ?
// req. the specific field ?
// authenticated the req. ?
// prevented excessively long req. ?
// extracted the return ID ?
// validated the business ID ?
// returned the ID ?
// handled req. failures ?

export async function getInstagramBusinessId(
  accessToken: string,
): Promise<string> {
  if (!accessToken.trim()) {
    throw new Error("Instagram access token is required");
  }

  try {
    const { data } = await axios.get<{
      client_business_id?: unknown;
    }>(`${GRAPH_API_BASE_URL}/me`, {
      params: {
        fields: "client_business_id",
      },
      headers: {
        Authorization: `Bearer ${accessToken}`,
      },
      timeout: 8_000,
      maxRedirects: 0,
    });

    const businessId = data?.client_business_id;

    if (typeof businessId !== "string" || !/^\d+$/.test(businessId)) {
      throw new Error("Invalid Instagram business ID");
    }

    return businessId;
  } catch (error) {
    if (axios.isAxiosError(error)) {
      throw new Error("Could not retrieve Instagram business ID");
    }

    throw error;
  }
}
