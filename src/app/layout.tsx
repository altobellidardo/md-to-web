import type { Metadata } from "next";
import { Outfit } from "next/font/google";
import { Toaster } from "react-hot-toast";
import { AuthProvider } from "@/hooks/use-auth";
import "./globals.css";

const outfit = Outfit({ 
  subsets: ["latin"],
  variable: "--font-outfit",
  display: 'swap',
});

export const metadata: Metadata = {
  title: "md to web | Sophisticated Markdown Deployment Node",
  description: "Sophisticated markdown deployment node for premium late-night social experiences.",
  icons: {
    icon: [
      {
        url: "/favicon.svg",
        type: "image/svg+xml",
      },
    ],
  },
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" className={`dark ${outfit.variable}`}>
      <head>
        <link rel="icon" href="/favicon.svg" type="image/svg+xml" />
      </head>
      <body className="font-sans bg-background text-foreground antialiased min-h-screen">
        <AuthProvider>
          {children}
          <Toaster position="bottom-right" toastOptions={{
            style: {
              background: "#1c1b1b",
              color: "#e5e2e1",
              border: "1px solid rgba(255, 180, 167, 0.1)",
              borderRadius: "1rem",
              fontSize: "14px",
              fontWeight: "600",
            }
          }} />
        </AuthProvider>
      </body>
    </html>
  );
}
