"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

import { LoginForm, LoginLayout, type OIDCProvider } from "@a2zb/react";

import { HubbenLogo } from "@/components/atoms";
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
          <LoginLayout
            logo={<HubbenLogo />}
            brandClassName="landing-bg"
            demoCredentials={{ username: "demo", password: "demo" }}
          >
            <LoginForm
              inputClassName="base-element"
              oidcProviders={oidcProviders}
              onCredentialsSubmit={async (formData) => {
                await loginWithDemoCredentials(formData);
                router.push(SUCCESS_REDIRECT_PATH);
              }}
            />
          </LoginLayout>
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
