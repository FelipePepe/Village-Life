"use client";

export const AUTH_REAUTH_REQUIRED_EVENT = "auth:reauth-required";

export type AuthReauthDetail = {
  message?: string;
};

export function dispatchReauthRequired(message?: string) {
  window.dispatchEvent(
    new CustomEvent<AuthReauthDetail>(AUTH_REAUTH_REQUIRED_EVENT, {
      detail: { message },
    })
  );
}
