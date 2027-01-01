import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import apiClient from "@/config/ApiConfig";

export default function DiagnosticImpactReport() {
  const [document, setDocument] = useState("");
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const request = new AbortController();
    apiClient.get<string>("/admin/reports/diagnostic-impact", {
      responseType: "text",
      signal: request.signal,
      timeout: 20000,
    }).then(({ data, headers }) => {
      if (request.signal.aborted) return;
      if (!String(headers["content-type"]).startsWith("text/plain") || !/^<!doctype html>/i.test(data)) {
        setFailed(true);
        return;
      }
      setDocument(data);
    }).catch(() => {
      if (!request.signal.aborted) setFailed(true);
    });

    return () => request.abort();
  }, [attempt]);

  return (
    <section aria-label="Diagnostic and intervention report" className="overflow-hidden rounded-2xl border bg-white shadow-sm">
      {document ? (
        <iframe
          title="Zayd Diagnostic and Intervention Platform"
          srcDoc={document}
          sandbox="allow-scripts allow-modals"
          allowFullScreen
          className="block h-[calc(100dvh-7rem)] min-h-[28rem] w-full border-0 xl:h-[calc(100dvh-9rem)]"
        />
      ) : (
        <div className="flex min-h-72 flex-col items-center justify-center gap-4 px-6 text-center text-sm text-muted-foreground">
          {failed ? (
            <>
              <p role="alert">The diagnostic report is unavailable right now.</p>
              <Button variant="outline" onClick={() => {
                setFailed(false);
                setAttempt((previous) => previous + 1);
              }}>Try again</Button>
            </>
          ) : <p role="status">Loading diagnostic report…</p>}
        </div>
      )}
    </section>
  );
}
