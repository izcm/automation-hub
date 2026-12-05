// storage
import { oidcStorageRepo } from "../db/postgres/auth/login-repo";

// auth – login + session
import {
  createOidcAuthRequest,
  handleOidcCallback,
  makeOidcLogin,
  makeSessionStore,
} from "@a2zb/node/auth";
import { generateId } from "@a2zb/node";

import { authSessionRepo } from "../db/postgres/auth/session-repo";

import { OIDC_REDIRECT_URI } from "../config/app";

export const oidcLogin = makeOidcLogin({
  storage: oidcStorageRepo,
  createAuthRequest: createOidcAuthRequest,
  handleCallback: handleOidcCallback,
  redirectUri: OIDC_REDIRECT_URI, // our app's callback route, static.
});

export const sessionStore = makeSessionStore({
  storage: authSessionRepo,
  generateId: generateId,
});
