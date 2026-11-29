/**
 * Cross-platform file save & native Android Share helper.
 * On Capacitor mobile: writes to Cache via @capacitor/filesystem and opens the
 * native Android Share sheet (WhatsApp, Android Print, Drive, Gmail, etc.).
 * On Desktop/Browser: triggers a standard file download.
 */
import { Capacitor } from "@capacitor/core";
import { Filesystem, Directory, Encoding } from "@capacitor/filesystem";
import { Share } from "@capacitor/share";

function blobToBase64(blob) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      const result = String(reader.result || "");
      const idx = result.indexOf(",");
      resolve(idx >= 0 ? result.slice(idx + 1) : result);
    };
    reader.onerror = reject;
    reader.readAsDataURL(blob);
  });
}

export function isMobileNative() {
  return Capacitor.isNativePlatform();
}

export async function saveOrShareBlob(blob, fileName, title = "Share Report") {
  if (isMobileNative()) {
    const base64Data = await blobToBase64(blob);
    const saved = await Filesystem.writeFile({
      path: fileName,
      data: base64Data,
      directory: Directory.Cache,
    });

    await Share.share({
      title,
      text: `${title} — ${fileName}`,
      url: saved.uri,
      dialogTitle: title,
    });
    return { shared: true, uri: saved.uri };
  }

  // Desktop / Browser fallback
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = fileName;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
  return { shared: false };
}

export async function saveOrShareText(
  textContent,
  fileName,
  mimeType = "text/plain;charset=utf-8",
  title = "Share File"
) {
  if (isMobileNative()) {
    const saved = await Filesystem.writeFile({
      path: fileName,
      data: textContent,
      directory: Directory.Cache,
      encoding: Encoding.UTF8,
    });

    await Share.share({
      title,
      text: `${title} — ${fileName}`,
      url: saved.uri,
      dialogTitle: title,
    });
    return { shared: true, uri: saved.uri };
  }

  const blob = new Blob([textContent], { type: mimeType });
  return saveOrShareBlob(blob, fileName, title);
}
