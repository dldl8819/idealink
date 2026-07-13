import type { Metadata } from "next";
import { headers } from "next/headers";
import "./globals.css";

const title = "IdeaLink — 취향으로 이어지는 우리";
const description =
  "생활 방식과 가치관, 원하는 관계를 바탕으로 서로에게 맞는 사람을 연결하는 소개팅 앱";

export async function generateMetadata(): Promise<Metadata> {
  const requestHeaders = await headers();
  const rawHost = (
    requestHeaders.get("x-forwarded-host") ?? requestHeaders.get("host")
  )
    ?.split(",")[0]
    .trim();
  const host = rawHost && /^[a-z0-9.:[\]-]+$/i.test(rawHost) ? rawHost : null;
  const forwardedProtocol = requestHeaders
    .get("x-forwarded-proto")
    ?.split(",")[0]
    .trim();
  const protocol = forwardedProtocol === "http" ? "http" : "https";
  const metadataBase = host ? new URL(`${protocol}://${host}`) : undefined;
  const socialImage = metadataBase
    ? new URL("/og.png", metadataBase).toString()
    : undefined;

  return {
    title,
    description,
    metadataBase,
    openGraph: {
      title,
      description,
      type: "website",
      images: socialImage
        ? [{ url: socialImage, width: 1734, height: 907, alt: title }]
        : undefined,
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
      images: socialImage ? [socialImage] : undefined,
    },
  };
}

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="ko">
      <body>{children}</body>
    </html>
  );
}
