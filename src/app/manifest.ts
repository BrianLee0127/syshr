import type { MetadataRoute } from "next";

/** Name and icons for a phone's home screen. It still opens in the browser, so printing and downloads work as before. */
export default function manifest(): MetadataRoute.Manifest {
  const icon = (size: number) => ({ src: `/icon-${size}.png`, sizes: `${size}x${size}`, type: "image/png" });
  return {
    name: "SYS payroll", short_name: "SYS payroll", start_url: "/", display: "browser",
    background_color: "#ffffff", theme_color: "#5b5fc7",
    icons: [icon(192), icon(512), { ...icon(512), purpose: "maskable" }],
  };
}
