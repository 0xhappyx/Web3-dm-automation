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
  } catch (err) {
    if (axios.isAxiosError(err)) {
      throw new Error("Could not retrieve Instagram business ID");
    }

    throw err;
  }
}

// defined the insta acc type ?
// defined the API res. type ?
// defined the asynchronous function ?
// validated the access token ?
// map for unique accounts ?
// set to track cursors ?
// set timeout for the entire operation ?
// created the pagination cursor variable ?
// started pagination loop ?
// req. the assigned Insta acc ?
// validated the response array ?
// iterate through the accounts ?
// validated each acc ?
// stored the validated acc ?
// retrieve the next pagination cursor ?
// validated the cursor ?
// remember the cursor ?
// return the acc as an array ?
// handled the errors ?

type InstagramAccounts = {
  id: string;
  username: string;
};

type InstagramAccountsResponse = {
  data?: InstagramAccounts[];
  paging?: {
    next?: string;
    cursors?: {
      after?: string;
    };
  };
};

export async function getInstagramAccounts(
  accessToken: string,
): Promise<InstagramAccounts[]> {
  if (!accessToken.trim()) {
    throw new Error("Instagram access token is required");
  }

  const accounts = new Map<string, InstagramAccounts>();
  const visitedCursors = new Set<string>();
  const signal = AbortSignal.timeout(12_000);

  let after: string | undefined;

  try {
    do {
      const { data } = await axios.get<InstagramAccountsResponse>(
        `${GRAPH_API_BASE_URL}/me/assigned_instagram_accounts`,
        {
          params: {
            fields: "id,username",
            limit: 100,
            after,
          },
          headers: {
            Authorization: `Bearer ${accessToken}`,
          },
          signal,
          maxRedirects: 0,
        },
      );

      if (!Array.isArray(data?.data)) {
        throw new Error("Invalid Instagram accounts response");
      }

      for (const account of data.data) {
        if (
          account &&
          typeof account.id === "string" &&
          /^\d+$/.test(account.id) &&
          typeof account.username === "string" &&
          account.username.trim()
        ) {
          accounts.set(account.id, {
            id: account.id,
            username: account.username,
          });
        }
      }

      after = data.paging?.next ? data.paging.cursors?.after : undefined;

      if (
        data.paging?.next &&
        (typeof after !== "string" || !after || visitedCursors.has(after))
      ) {
        throw new Error("Invalid Instagram accounts pagination");
      }

      if (after) visitedCursors.add(after);
    } while (after);
    return [...accounts.values()];
  } catch (err) {
    if (axios.isAxiosError(err)) {
      throw new Error("Could not retrieve Instagram accounts");
    }

    throw err;
  }
}
