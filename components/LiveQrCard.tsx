"use client";

import { useEffect, useState } from "react";
import QRCode from "qrcode";
import { Download, QrCode } from "lucide-react";

export function LiveQrCard({
  path,
  title,
  subtitle,
  size = 128,
  dark = false,
  filename = "tablesheet-qr.png",
  showUrl = false,
}: {
  path: string;
  title: string;
  subtitle?: string;
  size?: number;
  dark?: boolean;
  filename?: string;
  showUrl?: boolean;
}) {
  const [dataUrl, setDataUrl] = useState<string | null>(null);
  const [fullUrl, setFullUrl] = useState(path);

  useEffect(() => {
    const resolved =
      typeof window !== "undefined" ? `${window.location.origin}${path}` : path;
    setFullUrl(resolved);

    let active = true;
    QRCode.toDataURL(resolved, {
      width: size * 2,
      margin: 1,
      errorCorrectionLevel: "M",
      color: {
        dark: "#141413",
        light: "#FFFFFF",
      },
    })
      .then((url) => {
        if (active) setDataUrl(url);
      })
      .catch(() => {
        if (active) setDataUrl(null);
      });

    return () => {
      active = false;
    };
  }, [path, size]);

  function handleDownload() {
    if (!dataUrl) return;
    const a = document.createElement("a");
    a.href = dataUrl;
    a.download = filename;
    a.click();
  }

  return (
    <div
      className={`print-break-inside-avoid flex flex-col items-center rounded-xl border p-3 text-center ${
        dark
          ? "border-white/[0.12] bg-white/10 text-white"
          : "border-black/[0.08] bg-[#FAF9F7] text-[#141413]"
      }`}
    >
      <div
        className="flex items-center justify-center overflow-hidden rounded-lg bg-white p-1.5 shadow-xs"
        style={{ width: size, height: size }}
      >
        {dataUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={dataUrl}
            alt={title}
            width={size - 12}
            height={size - 12}
            className="h-full w-full object-contain"
          />
        ) : (
          <QrCode className="h-8 w-8 text-stone-300" />
        )}
      </div>

      <p
        className={`mt-2 text-[11px] font-semibold tracking-wide uppercase ${
          dark ? "text-white" : "text-[#141413]"
        }`}
      >
        {title}
      </p>
      {subtitle && (
        <p
          className={`mt-0.5 max-w-[160px] text-[10px] leading-snug ${
            dark ? "text-stone-300" : "text-stone-500"
          }`}
        >
          {subtitle}
        </p>
      )}
      {showUrl && (
        <p
          className={`mt-1 max-w-full truncate font-mono text-[10px] ${
            dark ? "text-stone-400" : "text-stone-400"
          }`}
        >
          {fullUrl}
        </p>
      )}

      {dataUrl && (
        <button
          type="button"
          onClick={handleDownload}
          className={`no-print mt-2 inline-flex items-center gap-1 whitespace-nowrap rounded-md px-2.5 py-1 text-[10px] font-medium transition ${
            dark
              ? "bg-white/15 text-white hover:bg-white/25"
              : "border border-black/[0.08] bg-white text-stone-700 hover:bg-stone-50"
          }`}
        >
          <Download className="h-3 w-3" />
          Download PNG
        </button>
      )}
    </div>
  );
}
