import type { Metadata } from "next";
import "./globals.css";
import Providers from "@/providers/Providers";
import { Toaster } from "@/components/ui/sonner"

export const metadata: Metadata = {
    title: "Trisonet - Leading Digital Asset Community",
    description: "Trisonet is a global social connection in a 3D virtual world, empowering partners with digital ownership and innovative virtual experiences.",
    icons: {
        icon: "/assets/img/logo/icon.png",
    },
};

export default function RootLayout({
    children,
}: Readonly<{
    children: React.ReactNode;
}>) {
    return (
        <html lang="en" suppressHydrationWarning>
            <head>
                <link rel="preconnect" href="https://fonts.googleapis.com" />
                <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
                <link href="https://fonts.googleapis.com/css2?family=Roboto:ital,wght@0,100..900;1,100..900&display=swap" rel="stylesheet" />
            </head>
            <body className="antialiased" style={{ fontFamily: "'Roboto', sans-serif" }} suppressHydrationWarning>
                <Providers>
                    {children}
                </Providers>
                {/* 8s (sonner's default is 4s, too fast to read on a phone); hovering pauses it, the close button dismisses early */}
                <Toaster position="top-center" richColors closeButton duration={8000} />
            </body>
        </html>
    );
}
