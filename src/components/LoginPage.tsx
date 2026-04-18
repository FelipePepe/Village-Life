"use client";

import { AuthButton } from "./AuthButton";

export function LoginPage() {
  return (
    <div className="h-full flex flex-col items-center justify-center bg-slate-950">
      <div className="max-w-md w-full mx-auto px-6 space-y-8 text-center">
        <div>
          <h1 className="text-3xl font-bold text-white mb-4">Village Life</h1>
          <p className="text-white/60 text-sm leading-relaxed">
            Sign in with GitHub to activate the generative agents. Requires an active GitHub Copilot
            subscription.
          </p>
        </div>

        <div className="flex justify-center">
          <AuthButton />
        </div>
      </div>
    </div>
  );
}
