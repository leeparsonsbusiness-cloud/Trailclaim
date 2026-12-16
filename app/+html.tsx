import type { PropsWithChildren } from "react";
import {
  ScrollViewStyleReset,
  useServerDocumentContext,
} from "expo-router/html";
export default function Html({ children }: PropsWithChildren) {
  const { htmlAttributes, bodyAttributes, headNodes, bodyNodes } =
    useServerDocumentContext();
  return (
    <html {...htmlAttributes} lang="en">
      <head>
        <meta charSet="utf-8" />
        <meta
          name="viewport"
          content="width=device-width, initial-scale=1, viewport-fit=cover"
        />
        <title>Trailclaim</title>
        <link
          rel="icon"
          type="image/png"
          sizes="48x48"
          href="/icons/trailclaim-48.png"
        />
        <link
          rel="apple-touch-icon"
          sizes="180x180"
          href="/icons/trailclaim-180.png"
        />
        <link rel="manifest" href="/manifest.webmanifest" />
        <meta name="apple-mobile-web-app-title" content="Trailclaim" />
        <meta name="apple-mobile-web-app-capable" content="yes" />
        <meta name="mobile-web-app-capable" content="yes" />
        <meta name="theme-color" content="#1A3326" />
        {headNodes}
        <ScrollViewStyleReset />
        <style>
          {"body{background:#F5F0E6} #root{height:100dvh;overflow:hidden}"}
        </style>
      </head>
      <body {...bodyAttributes}>
        {children}
        {bodyNodes}
      </body>
    </html>
  );
}
