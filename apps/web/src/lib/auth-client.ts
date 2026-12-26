import { passkeyClient } from "@better-auth/passkey/client";
import { createAuthClient } from "better-auth/react";
import { getPublicApiUrl } from "./api";

export const authClient = createAuthClient({
  baseURL: getPublicApiUrl(),
  fetchOptions: {
    credentials: "include",
  },
  plugins: [passkeyClient()],
});
