import { Stack, Typography } from "@mui/material";
import { t } from "i18next";
import React from "react";

// ORION PATCH: text only. Upstream renders a button that opens ente.com.
export const GetAppPrompt: React.FC = () => (
    <Stack sx={{ gap: 1.5, alignItems: "center", textAlign: "center" }}>
        <Typography sx={{ fontSize: 13, fontWeight: 500, color: "text.muted" }}>
            {t("auth_edit_in_mobile_app")}
        </Typography>
    </Stack>
);
