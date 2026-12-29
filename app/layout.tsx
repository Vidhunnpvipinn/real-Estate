import type { Metadata } from "next";
import "./globals.css";
export const metadata: Metadata = {
  title:"Estate & Co. — Find your extraordinary",
  description:"Discover distinctive homes and exceptional spaces in Kerala.",
  icons:{icon:"/favicon.svg"},
};
export default function RootLayout({children}:Readonly<{children:React.ReactNode}>) {
 return <html lang="en"><body>{children}</body></html>;
}
