import "./globals.css";

export const metadata = {
  title: "Next Capital — พอร์ทัลลูกค้า",
  description: "ผู้ช่วยส่วนตัวสำหรับลูกค้า Next Capital ตรวจสอบข้อมูลสัญญาของคุณ",
};

export default function RootLayout({ children }) {
  return (
    <html lang="th" className="h-full">
      <body className="min-h-full flex flex-col bg-background text-foreground antialiased">
        {children}
      </body>
    </html>
  );
}
