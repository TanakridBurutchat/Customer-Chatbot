import { GoogleGenerativeAI } from "@google/generative-ai";
import {
  GEMINI_MODEL,
  GEMINI_TEMPERATURE,
  buildSystemPrompt,
  buildAnswerPrompt,
  buildTicketSubjectPrompt,
} from "./prompts";

let genAI;

function getClient() {
  if (!genAI) {
    genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY);
  }
  return genAI;
}

/**
 * Split LLM output into { sql, explanation }.
 * Expected format:
 *   ```sql
 *   SELECT ...
 *   ```
 *   ---
 *   explanation text
 */
export function parseResponse(text) {
  const sqlMatch = text.match(/```sql\s*([\s\S]*?)```/i);
  if (!sqlMatch) {
    return { sql: null, explanation: text.trim() };
  }
  const sql = sqlMatch[1].trim();
  let remainder = text.slice(sqlMatch.index + sqlMatch[0].length).trim();
  remainder = remainder.replace(/^---\s*/, "").trim();
  return { sql, explanation: remainder };
}

/**
 * Pass 1: user question -> SQL (+ brief explanation).
 */
export async function generateSql(userQuestion, contractNo, history = []) {
  const model = getClient().getGenerativeModel({
    model: GEMINI_MODEL,
    systemInstruction: buildSystemPrompt(contractNo),
    generationConfig: {
      temperature: GEMINI_TEMPERATURE,
      maxOutputTokens: 2048,
    },
  });

  try {
    const chat = model.startChat({ history });
    const result = await chat.sendMessage(userQuestion);
    const text = result.response.text();
    return parseResponse(text);
  } catch (e) {
    return { sql: null, explanation: `Gemini error: ${String(e).slice(0, 300)}` };
  }
}

function rowsToSummaryText(rows, maxRows = 15) {
  if (!rows || rows.length === 0) {
    return "(ไม่มีข้อมูล — query คืนค่าว่าง)";
  }

  const nRows = rows.length;
  const cols = Object.keys(rows[0]);

  // Special case: single cell result (e.g. COUNT(*))
  if (nRows === 1 && cols.length === 1) {
    const col = cols[0];
    return `คอลัมน์ '${col}' มีค่า = ${rows[0][col]}`;
  }

  const preview = rows.slice(0, maxRows);
  const moreNote = nRows > maxRows ? `\n(...และอีก ${nRows - maxRows} แถว)` : "";
  return `จำนวนแถวทั้งหมด: ${nRows}\nตัวอย่างข้อมูล:\n${JSON.stringify(preview)}${moreNote}`;
}

/**
 * Pass 2: summarize the actual query result into natural Thai language.
 */
export async function generateNaturalAnswer(userQuestion, sql, rows, history = []) {
  const resultSummary = rowsToSummaryText(rows);
  const prompt = buildAnswerPrompt(userQuestion, sql, resultSummary);

  const model = getClient().getGenerativeModel({
    model: GEMINI_MODEL,
    generationConfig: {
      temperature: 0.4, // นิดหน่อยให้ดูเป็นธรรมชาติ ไม่แข็งทื่อ
      maxOutputTokens: 512,
    },
  });

  try {
    const chat = model.startChat({ history });
    const result = await chat.sendMessage(prompt);
    return result.response.text().trim();
  } catch (e) {
    return `(สรุปคำตอบไม่สำเร็จ: ${String(e).slice(0, 200)})`;
  }
}

/**
 * Given the plain-text transcript of a customer's session, ask Gemini for
 * a short Thai ticket subject line. Falls back to a generic subject if the
 * call fails, so ticket creation never blocks on this.
 */
export async function generateTicketSubject(conversationText) {
  const fallback = "สอบถามข้อมูลเพิ่มเติมจากเจ้าหน้าที่";
  if (!conversationText || !conversationText.trim()) return fallback;

  const model = getClient().getGenerativeModel({
    model: GEMINI_MODEL,
    generationConfig: { temperature: 0.2, maxOutputTokens: 64 },
  });

  try {
    const result = await model.generateContent(buildTicketSubjectPrompt(conversationText));
    const text = result.response.text().trim().split("\n")[0].replace(/^["'“”]|["'“”]$/g, "");
    return text || fallback;
  } catch {
    return fallback;
  }
}
