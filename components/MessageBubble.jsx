"use client";

import { useState } from "react";
import ResultTable from "./ResultTable";
import FeedbackButtons from "./FeedbackButtons";

export default function MessageBubble({ message }) {
  const [showSql, setShowSql] = useState(false);
  const isUser = message.role === "user";

  if (message.role === "system") {
    return (
      <div className="flex justify-center">
        <div className="rounded-full border border-border bg-surface-2 px-4 py-1.5 text-xs text-muted">
          {message.content}
        </div>
      </div>
    );
  }

  if (isUser) {
    return (
      <div className="flex justify-end">
        <div className="max-w-[80%] rounded-2xl rounded-br-sm bg-accent px-4 py-2.5 text-accent-foreground">
          <p className="whitespace-pre-wrap text-sm">{message.content}</p>
        </div>
      </div>
    );
  }

  // Feedback only makes sense for a real, successfully-answered question —
  // not for OUT_OF_SCOPE replies or hard errors.
  const eligibleForFeedback = !message.error && !!message.natural_answer;

  return (
    <div className="flex justify-start">
      <div className="max-w-[80%] rounded-2xl rounded-bl-sm border border-border bg-surface px-4 py-2.5">
        {message.error && message.error !== "OUT_OF_SCOPE" ? (
          <p className="whitespace-pre-wrap text-sm text-danger">{message.error}</p>
        ) : (
          <>
            {message.natural_answer && (
              <p className="whitespace-pre-wrap text-sm text-foreground">
                {message.natural_answer}
              </p>
            )}
            <ResultTable data={message.data} />
          </>
        )}

        {eligibleForFeedback && (
          <FeedbackButtons chatLogId={message.id} initialFeedback={message.feedback || null} />
        )}

        {message.sql && (
          <div className="mt-2 border-t border-border pt-2">
            <button
              onClick={() => setShowSql((v) => !v)}
              className="text-xs text-muted hover:text-foreground"
            >
              {showSql ? "▾ ซ่อน SQL" : "▸ SQL ที่ใช้"}
            </button>
            {showSql && (
              <pre className="mt-2 overflow-x-auto rounded-lg bg-surface-2 p-3 text-xs text-foreground">
                <code>{message.sql}</code>
              </pre>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
