import jsQR from "jsqr";

/** Decodifica um QR Code localmente; nenhum pixel sai do navegador. */
export const decodeQR = (source: CanvasImageSource, width: number, height: number) => {
    const scale = Math.min(1, 1600 / Math.max(width, height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(width * scale);
    canvas.height = Math.round(height * scale);
    const ctx = canvas.getContext("2d", { willReadFrequently: true })!;
    ctx.drawImage(source, 0, 0, canvas.width, canvas.height);
    const { data } = ctx.getImageData(0, 0, canvas.width, canvas.height);
    return jsQR(data, canvas.width, canvas.height)?.data;
};

export const decodeQRFile = async (file: Blob) => {
    const bitmap = await createImageBitmap(file);
    try {
        return decodeQR(bitmap, bitmap.width, bitmap.height);
    } finally {
        bitmap.close();
    }
};
