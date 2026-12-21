import { AuthPageShell } from "ente-accounts/components/auth/AuthPageShell";
import type { AuthPresentationConfig } from "ente-accounts/components/auth/styles";
import { t } from "i18next";
import type React from "react";

interface AuthShellProps extends React.PropsWithChildren {
    contentWidth?: 400 | 420;
    viewportHeight?: string;
}

const authenticatorAuthTheme: AuthPresentationConfig = {
    // ORION PATCH: Orion accent palette (upstream: purple #9610d6).
    primary: "#3F6BE0",
    primaryHover: "#3459C0",
    primaryActive: "#2A479A",
    focus: "#5B8CFF",
    focusDark: "#7CE0D3",
    link: "#000",
    linkDark: "#fff",
    termsLink: "#000",
    termsLinkDark: "#fff",
    passwordMessage: "#666",
    passwordMessageDark: "#999",
    textDisabledDark: "#808080",
    mobileBrandHeight: 196,
    illustrationHeights: { desktop: 245, tablet: 185, mobile: 137, wide: 278 },
};

export function AuthShell({
    children,
    contentWidth,
    viewportHeight,
}: AuthShellProps): React.JSX.Element {
    return (
        <AuthPageShell
            brand={{
                headline: t("authenticator_auth_headline"),
                subtitle: t("photos_auth_subtitle"),
                bullets: [
                    t("authenticator_auth_free"),
                    t("photos_auth_no_ads_no_spying"),
                    t("auth_independently_audited"),
                ],
            }}
            presentationConfig={authenticatorAuthTheme}
            contentWidth={contentWidth}
            viewportHeight={viewportHeight}
        >
            {children}
        </AuthPageShell>
    );
}
