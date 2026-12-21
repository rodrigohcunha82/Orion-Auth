import React from "react";

interface EnteLogoProps {
    height?: number;
}

// ORION PATCH: replaces the Ente wordmark with the Orion Auth wordmark
// (text + shield). Kept under the same name to avoid touching every importer.
export const EnteLogo: React.FC<EnteLogoProps> = ({ height }) => (
    <span
        role="img"
        aria-label="Orion Auth"
        style={{
            display: "inline-flex",
            alignItems: "center",
            gap: "0.4em",
            fontSize: height ?? 18,
            lineHeight: 1,
            fontWeight: 700,
            letterSpacing: "0.02em",
        }}
    >
        <img
            src="/images/orion-auth.svg"
            alt=""
            draggable={false}
            style={{ height: "1.3em", width: "1.3em" }}
        />
        Orion Auth
    </span>
);
