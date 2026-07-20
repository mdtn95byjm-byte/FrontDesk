import { ClerkProvider } from "@clerk/clerk-react";
import {
  HeadContent,
  Outlet,
  Scripts,
  createRootRoute,
} from "@tanstack/react-router";
import type { ReactNode } from "react";

import appCss from "~/styles/app.css?url";

const clerkPubKey = process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY;
const clerkConfigured = !!clerkPubKey;

export const Route = createRootRoute({
  head: () => ({
    meta: [
      { charSet: "utf-8" },
      { name: "viewport", content: "width=device-width, initial-scale=1" },
      {
        name: "description",
        content:
          "FrontDesk Assistant — AI-powered receptionist for local businesses. Answers calls, replies to WhatsApp, and books appointments 24/7.",
      },
      { title: "FrontDesk Assistant — Your 24/7 AI Receptionist" },
    ],
    links: [{ rel: "stylesheet", href: appCss }],
  }),
  notFoundComponent: () => <div>Page not found</div>,
  component: RootComponent,
});

function RootComponent() {
  return (
    <ClerkProvider
      publishableKey={clerkPubKey || "pk_missing"}
      signInUrl={process.env.NEXT_PUBLIC_CLERK_SIGN_IN_URL}
      signUpUrl={process.env.NEXT_PUBLIC_CLERK_SIGN_UP_URL}
      afterSignInUrl={process.env.NEXT_PUBLIC_CLERK_AFTER_SIGN_IN_URL}
      afterSignUpUrl={process.env.NEXT_PUBLIC_CLERK_AFTER_SIGN_UP_URL}
      // When the publishable key isn't configured yet, silently bypass Clerk
      // initialisation so the rest of the app (including useAuth()) doesn't crash.
      __internal_bypassMissingPublishableKey={!clerkConfigured}
    >
      <RootDocument>
        {!clerkConfigured && <MissingClerkKeyBanner />}
        <Outlet />
      </RootDocument>
    </ClerkProvider>
  );
}

function RootDocument({ children }: { children: ReactNode }) {
  return (
    <html lang="en" className="scroll-smooth">
      <head>
        <HeadContent />
      </head>
      <body className="bg-white text-gray-900 antialiased">
        {children}
        <Scripts />
      </body>
    </html>
  );
}

/** Shown in dev when Clerk env vars haven't been connected yet. */
function MissingClerkKeyBanner() {
  return (
    <div className="sticky top-0 z-50 bg-amber-50 border-b border-amber-200 px-4 py-3 text-center text-sm text-amber-800">
      ⚠️ Clerk publishable key not set.{" "}
      <span className="opacity-70">
        Connect Clerk via the integration card to enable authentication. Until
        then, auth-gated pages (like /dashboard) will render without protection.
      </span>
    </div>
  );
}
