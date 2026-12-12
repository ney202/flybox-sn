/** Validation des URL vidéo autorisées (YouTube, Vimeo, Cloudinary). */
export function parseVideoUrl(raw: string): { source: "YOUTUBE" | "VIMEO" | "UPLOAD"; id: string } | null {
  let u: URL;
  try {
    u = new URL(raw.trim());
  } catch {
    return null;
  }
  if (u.protocol !== "https:") return null;
  const host = u.hostname.replace(/^www\.|^m\./, "");
  if (host === "youtu.be") {
    const id = u.pathname.slice(1).split("/")[0];
    return /^[\w-]{11}$/.test(id) ? { source: "YOUTUBE", id } : null;
  }
  if (host === "youtube.com" || host === "youtube-nocookie.com") {
    const id = u.searchParams.get("v") || u.pathname.match(/\/(?:embed|shorts|live)\/([\w-]{11})/)?.[1] || "";
    return /^[\w-]{11}$/.test(id) ? { source: "YOUTUBE", id } : null;
  }
  if (host === "vimeo.com" || host === "player.vimeo.com") {
    const id = u.pathname.match(/(\d{6,12})/)?.[1];
    return id ? { source: "VIMEO", id } : null;
  }
  if (host === "res.cloudinary.com" && u.pathname.includes("/video/upload/")) {
    return { source: "UPLOAD", id: u.pathname };
  }
  return null;
}
