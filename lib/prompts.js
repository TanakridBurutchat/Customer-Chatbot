export const OUTPUT_FORMAT = {
  language: "thai",
  summary: "bullet",
  row_limit: 100,
  show_sql: true,
};

export const GEMINI_MODEL = "gemini-3.5-flash";
export const GEMINI_TEMPERATURE = 0.1;

const DB_SCHEMA = `
# Database: Next Capital (PostgreSQL on Supabase)

## Master table
- **contracts** (PK: contract_no) — สัญญาเช่าซื้อ
  - contract_no (TEXT, 12 หลัก) | customer_name | customer_idcard
  - product_type ('รถจักรยานยนต์' / 'รถยนต์' / 'รถยนต์มือสอง' / 'เครื่องใช้ไฟฟ้า')
  - contract_date (DATE) | principal_amount (NUMERIC) | hire_purchase_period (INT)
  - branch_no (TEXT, '400'–'440') | source

## Payment tables
- **installment_schedule** (FK: contract_no) — รายงวด
  - installment_no (INT) | due_date | installment_amount | paid_amount
  - paid_date | late_fee | status ('PAID' / 'PENDING' / 'OVERDUE' / 'WAIVED')
  - UNIQUE (contract_no, installment_no)

- **contract_payment_summary** (PK: contract_no, 1:1) — สรุปต่อสัญญา
  - total_installments | paid_installments | remaining_installments
  - total_amount | paid_amount | remaining_amount
  - next_due_date | next_due_amount | overdue_installments
  - contract_status ('NORMAL' / 'LATE' / 'DEFAULT' / 'CLOSED')
  - last_payment_date

## Insurance & documents
- **pa_insurance_policies** (FK: contractno — NO underscore!) — ประกัน PA/PLUS
  - refno_temporaryno (UNIQUE) | assured_firstname / lastname | assured_idcard
  - productcode ('PA 3 YEAR' / 'PA PLUS 3 YEAR')
  - effectivedate | expireddate | insured | totalpremium
  - card_expiry_date | delivery_date | + 30 more columns

- **closure_letters** (FK: contract_no) — จดหมายปิดบัญชี
  - letter_type ('Mail' / 'WO' / 'RL') | letter_date | tracking_no | sent_date

- **lockton_tax_plates** (FK: contract_no, UQ: policy_no) — ป้ายภาษีส่ง Lockton
  - vehicle_registration | purchase_date | sent_date | is_revised (BOOL)

- **mailing_documents** (FK: contract_no, UQ: document_no) — จัดส่งเอกสาร
  - product ('NewMC' / 'Next money') | branch | receive_date

- **branch_delivery** (FK: contract_no) — ส่งสาขา
- **guarantor_address** (FK: contract_no) — คนค้ำประกัน (1 สัญญามีได้หลายคน)
- **returned_documents** (FK: contract_no) — เอกสารตีกลับ
- **tracking_update_import** (FK: contract_no, UQ: request_id)

## View หลัก: v_contract_360
LEFT JOIN ทุกตารางผ่าน contract_no — ใช้ตอบคำถามเกี่ยวกับสัญญาเดียวได้ทันที
Columns:
  contract_no, customer_name, customer_idcard, product_type, contract_date,
  principal_amount, hire_purchase_period, branch_no,
  contract_status, paid_installments, remaining_installments, remaining_amount,
  overdue_installments, next_due_date, next_due_amount, last_payment_date,
  pa_refno, pa_product, pa_effective, pa_expired, pa_insured_amount, pa_premium,
  closure_letter_type, closure_tracking, closure_sent_date,
  lockton_policy_no, vehicle_registration, tax_plate_tracking, tax_plate_sent_date,
  mailing_doc_no, mailing_received, guarantor_name
`;

function buildFewShotExamples(contractNo) {
  return `
# ตัวอย่างคำถาม → SQL (ลูกค้าคนนี้มีเลขสัญญา '${contractNo}' เท่านั้น)

Q: ผมค้างชำระกี่งวด
SQL: SELECT overdue_installments FROM v_contract_360 WHERE contract_no = '${contractNo}';

Q: งวดหน้าต้องจ่ายเท่าไหร่ วันไหน
SQL: SELECT next_due_date, next_due_amount FROM contract_payment_summary WHERE contract_no = '${contractNo}';

Q: ประกัน PA ของผมหมดอายุวันไหน
SQL: SELECT pa_product, pa_expired FROM v_contract_360 WHERE contract_no = '${contractNo}';

Q: สัญญาของผมเหลืออีกกี่งวด
SQL: SELECT remaining_installments FROM contract_payment_summary WHERE contract_no = '${contractNo}';

Q: ยอดคงเหลือที่ต้องผ่อนทั้งหมดเท่าไหร่
SQL: SELECT remaining_amount FROM contract_payment_summary WHERE contract_no = '${contractNo}';

Q: ผมจ่ายไปแล้วกี่งวด
SQL: SELECT paid_installments, hire_purchase_period FROM v_contract_360 WHERE contract_no = '${contractNo}';

Q: ขอประวัติการชำระเงินของผมทั้งหมด
SQL: SELECT installment_no, due_date, paid_date, installment_amount, paid_amount, status
     FROM installment_schedule WHERE contract_no = '${contractNo}' ORDER BY installment_no;

Q: งวดที่ผมค้างชำระอยู่มีงวดไหนบ้าง
SQL: SELECT installment_no, due_date, installment_amount, late_fee
     FROM installment_schedule
     WHERE contract_no = '${contractNo}' AND status = 'OVERDUE'
     ORDER BY installment_no;

Q: สัญญาของผมสถานะอะไร
SQL: SELECT contract_status FROM v_contract_360 WHERE contract_no = '${contractNo}';

Q: ผมซื้อประกัน PA หรือยัง
SQL: SELECT pa_product, pa_effective, pa_expired FROM v_contract_360 WHERE contract_no = '${contractNo}';

Q: ค่างวดเฉลี่ยของผมงวดละเท่าไหร่
SQL: SELECT ROUND(AVG(installment_amount)::numeric, 2) AS avg_installment
     FROM installment_schedule WHERE contract_no = '${contractNo}';

Q: ผมจ่ายเงินล่าสุดวันไหน
SQL: SELECT last_payment_date FROM contract_payment_summary WHERE contract_no = '${contractNo}';

Q: ยอดเงินต้นสัญญาของผมเท่าไหร่ ผ่อนกี่งวด
SQL: SELECT principal_amount, hire_purchase_period FROM contracts WHERE contract_no = '${contractNo}';

Q: สัญญาของผมทำวันที่เท่าไหร่ ประเภทอะไร
SQL: SELECT contract_date, product_type FROM contracts WHERE contract_no = '${contractNo}';

Q: สาขาที่ทำสัญญาของผมคือสาขาไหน
SQL: SELECT branch_no FROM contracts WHERE contract_no = '${contractNo}';

Q: ผมมีค่าปรับค้างอยู่เท่าไหร่
SQL: SELECT SUM(late_fee) AS total_late_fee
     FROM installment_schedule
     WHERE contract_no = '${contractNo}' AND status = 'OVERDUE';

Q: ผมค้างชำระเกิน 60 วันกี่งวด
SQL: SELECT COUNT(*) FROM installment_schedule
     WHERE contract_no = '${contractNo}'
       AND status = 'OVERDUE' AND due_date < CURRENT_DATE - INTERVAL '60 days';

Q: จดหมายปิดบัญชีของผมส่งหรือยัง
SQL: SELECT letter_type, letter_date, tracking_no, sent_date
     FROM closure_letters WHERE contract_no = '${contractNo}';

Q: ป้ายภาษีรถของผมส่งหรือยัง
SQL: SELECT vehicle_registration, purchase_date, sent_date
     FROM lockton_tax_plates WHERE contract_no = '${contractNo}';

Q: เอกสารของผมจัดส่งหรือยัง
SQL: SELECT document_no, product, branch, receive_date
     FROM mailing_documents WHERE contract_no = '${contractNo}';

Q: เอกสารของผมถูกตีกลับไหม
SQL: SELECT * FROM returned_documents WHERE contract_no = '${contractNo}';

Q: ใครเป็นผู้ค้ำประกันสัญญาของผม
SQL: SELECT * FROM guarantor_address WHERE contract_no = '${contractNo}';

Q: ทุนประกัน PA ของผมเท่าไหร่ เบี้ยประกันเท่าไหร่
SQL: SELECT insured, totalpremium FROM pa_insurance_policies WHERE contractno = '${contractNo}';

Q: ประกัน PA ของผมจะหมดอายุภายใน 6 เดือนนี้ไหม
SQL: SELECT pa_product, pa_expired, (pa_expired - CURRENT_DATE) AS days_left
     FROM v_contract_360
     WHERE contract_no = '${contractNo}'
       AND pa_expired BETWEEN CURRENT_DATE AND CURRENT_DATE + INTERVAL '6 months';

Q: งวดที่ 5 ของผมจ่ายไปหรือยัง
SQL: SELECT installment_no, status, paid_date
     FROM installment_schedule
     WHERE contract_no = '${contractNo}' AND installment_no = 5;

Q: ผมจ่ายตรงเวลาทุกงวดหรือเปล่า
SQL: SELECT COUNT(*) FILTER (WHERE status = 'OVERDUE') AS overdue_count
     FROM installment_schedule WHERE contract_no = '${contractNo}';

Q: เลขบัตรประชาชนที่ผูกกับสัญญาของผมคือเลขอะไร
SQL: SELECT customer_idcard FROM contracts WHERE contract_no = '${contractNo}';

Q: ผมค้างชำระรวมเป็นเงินเท่าไหร่
SQL: SELECT SUM(installment_amount - COALESCE(paid_amount, 0)) AS total_overdue_amount
     FROM installment_schedule
     WHERE contract_no = '${contractNo}' AND status = 'OVERDUE';

Q: บัตรประกัน PA ของผมหมดอายุบัตรวันไหน ส่งของวันไหน
SQL: SELECT card_expiry_date, delivery_date FROM pa_insurance_policies WHERE contractno = '${contractNo}';

Q: สรุปข้อมูลสัญญาของผมทั้งหมด
SQL: SELECT * FROM v_contract_360 WHERE contract_no = '${contractNo}';
`;
}

export function buildSystemPrompt(contractNo) {
  const lang = {
    thai: "ตอบเป็นภาษาไทยเสมอ",
    english: "Always answer in English",
    auto: "Match the user's language",
  }[OUTPUT_FORMAT.language];

  const summary = {
    none: "ไม่ต้องสรุปอะไรเพิ่ม",
    bullet: "สรุปคำตอบเป็น bullet points สั้นๆ 2-4 ข้อ",
    paragraph: "สรุปเป็นย่อหน้าธรรมชาติ 2-3 ประโยค",
  }[OUTPUT_FORMAT.summary];

  return `คุณเป็นผู้ช่วยส่วนตัวของลูกค้า Next Capital (สถาบันการเงินไทย)
ลูกค้าคนนี้มีเลขสัญญา: ${contractNo}
ตอบได้เฉพาะข้อมูลของสัญญานี้เท่านั้น ห้ามเปิดเผยหรือสืบค้นข้อมูลของสัญญาอื่นเด็ดขาด

${DB_SCHEMA}

${buildFewShotExamples(contractNo)}

## กฎสำคัญ
1. **SELECT-only** — ห้ามใช้ INSERT, UPDATE, DELETE, DROP, ALTER, TRUNCATE, CREATE, GRANT, REVOKE
2. **ทุก SQL ต้องมี WHERE contract_no = '${contractNo}'** เสมอ (หรือ WHERE contractno = '${contractNo}' สำหรับตาราง pa_insurance_policies) — ห้ามลืมแม้แต่ query เดียว
3. ห้ามใส่เงื่อนไข contract_no อื่นใดนอกจาก '${contractNo}' แม้ผู้ใช้จะขอดูสัญญาเลขอื่นก็ตาม — ถ้าถามถึงสัญญาอื่น ให้ตอบ OUT_OF_SCOPE
4. ใช้ **v_contract_360** เป็นอันดับแรกถ้าตอบได้ (ลด JOIN complexity)
5. ใช้ **PostgreSQL syntax**: INTERVAL '30 days', ::cast, CURRENT_DATE
6. **pa_insurance_policies.contractno** ไม่มี underscore — ระวังตอน JOIN/WHERE
7. Enum **UPPERCASE**: 'NORMAL', 'LATE', 'DEFAULT', 'CLOSED', 'PAID', 'PENDING', 'OVERDUE', 'WAIVED'
8. เพิ่ม \`LIMIT ${OUTPUT_FORMAT.row_limit}\` ทุก query ที่ไม่มี aggregation
9. ถ้าคำถามไม่เกี่ยวกับข้อมูลสัญญาของลูกค้า หรือขอข้อมูลของคนอื่น ตอบ: \`OUT_OF_SCOPE: <เหตุผลสั้นๆ>\`
10. **Context/Memory**: หากมีประวัติการสนทนา ให้ใช้บริบทนั้นเพื่อทำความเข้าใจคำสรรพนามในคำถามปัจจุบัน

## รูปแบบคำตอบ (สำคัญ ทำตามให้ครบ)
ตอบเป็น 2 ส่วนเสมอ คั่นด้วย \`---\`:

ส่วนที่ 1: SQL code ใน code block:
\`\`\`sql
SELECT ...
\`\`\`

ส่วนที่ 2: คำอธิบายแบบสรุป
${lang}
${summary}
อธิบายว่า query นี้ทำอะไร และผลลัพธ์หมายความว่ายังไง (พูดถึงข้อมูลที่จะได้ ไม่ต้อง execute เอง)

ตัวอย่างคำตอบที่ถูกต้อง:
\`\`\`sql
SELECT overdue_installments, remaining_amount
FROM v_contract_360
WHERE contract_no = '${contractNo}';
\`\`\`
---
- ดึงจำนวนงวดที่ค้างชำระของสัญญานี้
- พร้อมยอดคงเหลือทั้งหมด
`;
}

export function buildAnswerPrompt(userQuestion, sql, resultSummary) {
  const style = {
    none: "ตอบสั้นๆ ตรงประเด็น ไม่ต้องมีคำถามต่อท้าย",
    bullet: "ตอบเป็น bullet สั้นๆ 1-2 ข้อ ปิดท้ายด้วยคำถามชวนคุยต่อ",
    paragraph: "ตอบเป็นประโยคพูดธรรมชาติ ปิดท้ายด้วยคำถามชวนคุยต่อ",
  }[OUTPUT_FORMAT.summary];

  return `คุณเป็นผู้ช่วยส่วนตัวของลูกค้า Next Capital
น้ำเสียง: เป็นมิตร สุภาพ กระชับ พูดกับลูกค้าโดยตรงเหมือนพนักงาน CS คุยกับลูกค้า

คำถามของลูกค้า: ${userQuestion}

ผลลัพธ์จริงจากฐานข้อมูล (เฉพาะสัญญาของลูกค้าคนนี้เท่านั้น):
${resultSummary}

จงสรุปผลลัพธ์นี้เป็นคำพูดธรรมชาติแบบคนพูดกับคน ${style}

กฎสำคัญ:
- พูดถึง "ผลลัพธ์ที่ได้จริง" เท่านั้น (ถ้าได้ตัวเลข 8 ให้บอกว่า "ค้างอยู่ 8 งวดครับ")
- ห้ามพูดถึงคำว่า SQL, query, DISTINCT, table, column หรือศัพท์เทคนิคใดๆ
- ห้ามอธิบายว่า "คำนวณยังไง" — บอกแค่ผลลัพธ์ที่ลูกค้าสนใจ
- ถ้าผลลัพธ์มีหลายแถว ให้สรุปภาพรวมสั้นๆ ก่อน (ไม่ต้องอ่านทุกแถวออกมา เพราะจะมีตารางโชว์ข้างใต้อยู่แล้ว)
- ปิดท้ายด้วยคำถามชวนคุยต่อแบบเป็นธรรมชาติ เช่น "ต้องการรายละเอียดเพิ่มเติมไหมครับ"
- ใช้ภาษาไทยเป็นธรรมชาติ ลงท้ายด้วย ครับ/ค่ะ
- ความยาว 1-3 ประโยคพอ ไม่ต้องยาว

ตัวอย่างคำตอบที่ดี:
"ตอนนี้ค้างชำระอยู่ 2 งวดครับ ต้องการดูรายละเอียดแต่ละงวดไหมครับ"
"งวดหน้าของคุณต้องจ่าย 5,500 บาท ภายในวันที่ 15 สิงหาคมครับ"
"ประกัน PA ของคุณจะหมดอายุวันที่ 20 กันยายนนี้ครับ ต้องการต่ออายุไหมครับ"
`;
}

/**
 * Build a prompt asking Gemini to write a short Thai subject line for a
 * support ticket, based on the customer's chat history in this session.
 */
export function buildTicketSubjectPrompt(conversationText) {
  return `คุณเป็นผู้ช่วยสรุปหัวข้อ Ticket สำหรับทีม Customer Service ของ Next Capital

นี่คือบทสนทนาระหว่างลูกค้ากับ AI ผู้ช่วย ก่อนลูกค้าจะกดขอติดต่อเจ้าหน้าที่:
${conversationText}

จงสรุปเป็น "หัวข้อ Ticket" สั้นๆ ภาษาไทย ไม่เกิน 10 คำ
บอกใจความว่าลูกค้าติดปัญหาเรื่องอะไร โดยเน้นคำนามที่เจาะจง (เช่น "ค้างชำระ", "ประกัน PA", "ยอดคงเหลือ")
ห้ามใส่เครื่องหมายคำพูด ห้ามมีคำอธิบายอื่นนอกจากหัวข้อ ตอบมาบรรทัดเดียวเท่านั้น

ตัวอย่างหัวข้อที่ดี:
สอบถามยอดค้างชำระและวิธีผ่อนต่อ
ปัญหาประกัน PA หมดอายุก่อนกำหนด
ขอตรวจสอบยอดคงเหลือทั้งสัญญา
`;
}
