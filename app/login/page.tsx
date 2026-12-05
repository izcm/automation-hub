"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

import { cn } from "@a2zb/react";

import { HubbenLogo } from "@/components/atoms";
import { LoginForm, type OIDCProvider } from "@/components/organisms";
import { MicrosoftIcon } from "@/components/icons";

import { AppModal } from "@/features/core/ui/AppModal";
import {
  loginWithDemoCredentials,
  setEmailStorage,
} from "@/features/core/server-actions";

const SUCCESS_REDIRECT_PATH = "/";

export default function LoginPage() {
  const router = useRouter();
  // TODO demo-only GDPR consent gate — remove once a real consent flow exists
  const [showGdprConsent, setShowGdprConsent] = useState(false);

  const oidcProviders: OIDCProvider[] = [
    {
      label: "Microsoft Entra ID",
      icon: <MicrosoftIcon className="h-4 w-4" />,
      buttonProps: {
        tabIndex: 0,
        onClick: (e) => {
          e.preventDefault();
          setShowGdprConsent(true);
        },
      },
    },
  ];

  return (
    <>
      <main className="h-full w-full bg-ground">
        <div className="grid h-full place-items-center p-4">
          <div
            className={cn(
              "grid w-full max-w-5xl md:grid-cols-2 min-h-160",
              "overflow-hidden rounded-2xl border border-line bg-lowered",
              "shadow-[0_8px_32px_rgba(0,0,0,0.25)]",
            )}
          >
            {/* left — brand pane, desktop only */}
            <div className="landing-bg relative hidden bg-cover bg-center md:block">
              <div className="absolute inset-0 bg-black/30" />
              <HubbenLogo className="relative p-10 text-white" />
            </div>

            {/* right — form */}
            <div className="flex flex-col justify-center p-6 md:border-l md:border-line/20 md:p-10">
              <div className="mx-auto flex w-full max-w-sm flex-col gap-6">
                <HubbenLogo className="md:hidden" />

                <LoginForm
                  oidcProviders={oidcProviders}
                  onCredentialsSubmit={async (formData) => {
                    await loginWithDemoCredentials(formData);
                    router.push(SUCCESS_REDIRECT_PATH);
                  }}
                />

                <div className="flex flex-col gap-2 rounded-lg border border-line bg-raised p-4">
                  <span className="text-sm font-semibold">Demo account</span>
                  <div className="flex flex-col gap-1 text-sm">
                    <div className="flex items-center gap-2">
                      <span className="w-16 text-subtle">Username</span>
                      <code className="rounded bg-raised px-2 py-0.5 text-xs">
                        demo
                      </code>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="w-16 text-subtle">Password</span>
                      <code className="rounded bg-raised px-2 py-0.5 text-xs">
                        demo
                      </code>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </main>

      {showGdprConsent && (
        <AppModal
          isOpen={showGdprConsent}
          onClose={() => setShowGdprConsent(false)}
          className="w-md"
          title="Notification feature"
        >
          <div className="flex flex-col gap-3 text-sm text-subtle">
            <p>
              The demo has a notification feature, you can test it using your
              own inbox.
            </p>
            <p>
              Would you like{" "}
              <strong className="font-semibold text-fg">IZBLOCKS</strong> to
              store your Microsoft email so you don’t have to enter it manually
              later?
            </p>
            <p className="font-semibold text-fg">
              It’s never shown to other users. Deleted within 24h, or when you
              log out.
            </p>
            <p>
              Prefer not? You can still test the notification flow in the app —
              you just won’t receive the email yourself.
            </p>
          </div>

          <form
            action={setEmailStorage}
            className="flex justify-end gap-2 h-8 mt-6"
          >
            <button name="storeEmail" value="false" className="btn btn-neutral">
              Don’t store
            </button>
            <button
              name="storeEmail"
              value="true"
              className="btn btn-secondary"
              id="modal-focus-element"
            >
              Store email
            </button>
          </form>
        </AppModal>
      )}
    </>
  );
}
