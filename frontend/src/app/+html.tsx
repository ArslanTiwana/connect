import type { PropsWithChildren } from "react";
import {
  ScrollViewStyleReset,
  useServerDocumentContext,
} from "expo-router/html";
import tokens from "../../../design-tokens.json";
export default function Root({ children }: PropsWithChildren) {
  const { bodyAttributes, bodyNodes, htmlAttributes, headNodes } =
    useServerDocumentContext();
  return (
    <html lang="en" {...htmlAttributes}>
      <head>
        <meta charSet="utf-8" />
        <meta
          name="viewport"
          content="width=device-width, initial-scale=1, viewport-fit=cover"
        />
        <title>TiwanaConnect</title>
        <meta
          name="description"
          content="Sign in to explore your family tree and manage your TiwanaConnect profile."
        />
        <meta name="robots" content="noindex,nofollow" />
        <ScrollViewStyleReset />
        <style>{`/* Hallmark · Coral Bloom · member screens */
/* Critique: keep the family tree central and make keyboard focus visible on both surfaces. */
:root{--focus-light:${tokens.colors.light.coral};--focus-dark:${tokens.colors.dark.coral}}
html,body{overflow-x:clip!important}
:is(button,input,textarea,select,[role=button],[role=tab]):focus-visible{outline:2px solid var(--focus-light)!important;outline-offset:2px;box-shadow:0 0 0 2px var(--focus-dark)}
@media (prefers-reduced-motion:reduce){*,*::before,*::after{animation:none!important;transition:none!important}}
`}</style>
        {headNodes}
      </head>
      <body {...bodyAttributes}>
        {children}
        {bodyNodes}
      </body>
    </html>
  );
}
