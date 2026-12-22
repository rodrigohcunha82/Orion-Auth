import { stashRedirect } from "ente-accounts/services/redirect";

/** Apaga a chave mestra da aba e exige a senha para voltar. */
export const lockVault = () => {
    stashRedirect("/auth");
    sessionStorage.removeItem("encryptionKey");
    window.location.assign("/credentials");
};
