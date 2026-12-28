"use client";

import axios from "axios";
import { useSearchParams } from "next/navigation";
import { useEffect, useState, type FormEvent } from "react";
import StatusIndicator from "@/components/status-indicator";

type PageOption = { id: string; name: string };
type PageList = { pages: PageOption[] } | { error: string };

const connectUrl = "/api/connect/facebook";
const pagesUrl = `${connectUrl}/pages`;

function getError(error: unknown, fallback: string) {
  if (axios.isAxiosError<{ error?: string }>(error)) {
    const message = error.response?.data?.error;
    if (typeof message === "string" && message) return message;
  }

  return fallback;
}

export default function ConnectFacebook({
  facebookPage,
}: {
  facebookPage: { name: string } | null;
}) {
  const searchParams = useSearchParams();
  const choosing = searchParams.get("facebook") === "select-page";

  const [pageList, setPageList] = useState<PageList | null>(null);
  const [pageId, setPageId] = useState<string>("");
  const [saving, setSaving] = useState<boolean>(false);
  const [saveError, setSaveError] = useState<string>("");
  const [disconnecting, setDisconnecting] = useState<boolean>(false);
  const [disconnectError, setDisconnectError] = useState<string>("");

  useEffect(() => {
    if (!choosing) return;

    const controller = new AbortController();

    async function loadPages() {
      try {
        const { data } = await axios.get<{ pages: PageOption[] }>(pagesUrl, {
          signal: controller.signal,
        });

        if (!controller.signal.aborted) {
          setPageList({ pages: data.pages });
        }
      } catch (error) {
        if (!controller.signal.aborted) {
          setPageList({
            error: getError(error, "Could not load Facebook Pages"),
          });
        }
      }
    }

    void loadPages();
    return () => controller.abort();
  }, [choosing]);

  async function savePage(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!pageId || saving) return;

    setSaving(true);
    setSaveError("");

    try {
      await axios.post(pagesUrl, { pageId });
      window.location.replace("/connect");
    } catch (error) {
      setSaveError(getError(error, "Could not save your Facebook Page"));
      setSaving(false);
    }
  }

  async function handleDisconnectFacebook() {
    if (!facebookPage || disconnecting) return;

    const confirmed = window.confirm(
      "Disconnect Facebook? Your Facebook automations will be paused and stored message receipts will be removed.",
    );

    if (!confirmed) return;

    setDisconnecting(true);
    setDisconnectError("");

    try {
      const { data } = await axios.delete<{
        success: boolean;
      }>(connectUrl);

      if (data?.success !== true) {
        throw new Error("Disconnection not confirmed");
      }

      window.location.replace("/connect");
    } catch (err) {
      setDisconnectError(getError(err, "Failed to disconnect Facebook"));

      setDisconnecting(false);
    }
  }

  return (
    <div className="rounded-xl border border-card-border bg-card-bg p-6">
      <p className="font-medium">Facebook Messenger</p>

      {facebookPage && !choosing ? (
        <div className="mt-3 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-sm text-muted">
              Connected · {facebookPage.name}
            </p>

            <div className="flex items-center gap-3">
              <StatusIndicator isActive={true} activeLabel="Connected" />
              <button
                type="button"
                disabled={disconnecting}
                onClick={() => window.location.assign(connectUrl)}
                className="rounded-lg border border-blue-500/30 px-4 py-2 text-sm font-medium text-blue-500 transition hover:bg-blue-500/10 disabled:opacity-50"
              >
                Reconnect
              </button>

              <button
                type="button"
                onClick={handleDisconnectFacebook}
                disabled={disconnecting}
                className="rounded-lg border border-red-500/30 px-4 py-2 text-sm font-medium text-red-500 transition hover:bg-red-500/10 disabled:opacity-50"
              >
                {disconnecting ? "Disconnecting..." : "Disconnect"}
              </button>
            </div>
          </div>

          {disconnectError && (
            <p role="alert" className="text-sm text-red-500">
              {disconnectError}
            </p>
          )}
        </div>
      ) : (
        <div className="mt-3 space-y-3">
          {choosing && !pageList && <p role="status">Loading Pages…</p>}

          {choosing && pageList && "error" in pageList && (
            <p role="alert" className="text-sm text-red-500">
              {pageList.error}
            </p>
          )}

          {choosing &&
            pageList &&
            "pages" in pageList &&
            (pageList.pages.length === 0 ? (
              <p>
                No Pages are available. Check which Pages you granted access to.
              </p>
            ) : (
              <form onSubmit={savePage} className="space-y-3">
                <label className="block text-sm">
                  Facebook Page
                  <select
                    value={pageId}
                    onChange={(event) => setPageId(event.target.value)}
                    disabled={saving}
                    required
                    className="mt-1 block w-full rounded-lg border border-card-border bg-card-bg p-2"
                  >
                    <option value="">Choose a Page</option>
                    {pageList.pages.map((page) => (
                      <option key={page.id} value={page.id}>
                        {page.name}
                      </option>
                    ))}
                  </select>
                </label>

                <button
                  type="submit"
                  disabled={!pageId || saving}
                  className="rounded-lg bg-blue-600 px-4 py-2 text-sm text-white disabled:opacity-50"
                >
                  {saving
                    ? "Saving…"
                    : facebookPage
                      ? "Reconnect Page"
                      : "Save Page"}
                </button>
                {saveError && (
                  <p role="alert" className="text-sm text-red-500">
                    {saveError}
                  </p>
                )}
              </form>
            ))}

          <button
            type="button"
            disabled={saving}
            onClick={() => window.location.assign(connectUrl)}
            className="rounded-lg border border-card-border px-4 py-2 text-sm disabled:opacity-50"
          >
            {choosing ? "Restart Facebook authorization" : "Connect Facebook"}
          </button>
        </div>
      )}
    </div>
  );
}
