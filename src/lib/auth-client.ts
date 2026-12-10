"use client";

import { createAuthClient } from "better-auth/react";
import { adminClient, inferAdditionalFields } from "better-auth/client/plugins";

export const authClient = createAuthClient({
  plugins: [
    adminClient(),
    // The sign-up form sends the page's language (see user.additionalFields in lib/auth.ts).
    inferAdditionalFields({ user: { locale: { type: "string", required: false } } }),
  ],
});
