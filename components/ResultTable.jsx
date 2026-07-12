"use client";

function isSingleValueResult(data) {
  return Array.isArray(data) && data.length === 1 && Object.keys(data[0] || {}).length === 1;
}

function formatCell(value) {
  if (value === null || value === undefined) return "-";
  if (typeof value === "object") return JSON.stringify(value);
  return String(value);
}

export default function ResultTable({ data }) {
  if (!Array.isArray(data) || data.length === 0) return null;

  // A single-value result (e.g. COUNT(*)) is already spoken in the
  // natural-language answer — a table would be redundant clutter.
  if (isSingleValueResult(data)) return null;

  const columns = Object.keys(data[0]);

  return (
    <div className="mt-3 overflow-x-auto rounded-lg border border-border">
      <table className="w-full min-w-full text-left text-sm">
        <thead className="bg-surface-2">
          <tr>
            {columns.map((col) => (
              <th key={col} className="whitespace-nowrap px-3 py-2 font-medium text-muted">
                {col}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {data.map((row, i) => (
            <tr key={i} className="border-t border-border">
              {columns.map((col) => (
                <td key={col} className="whitespace-nowrap px-3 py-2 text-foreground">
                  {formatCell(row[col])}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
