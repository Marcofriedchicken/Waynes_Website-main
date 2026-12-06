// "Our Work" videos shown on the homepage, in this order (newest first).
// To add one: copy an entry, set platform to "instagram" or "tiktok",
// and paste the ID from the link:
//   instagram.com/reel/<ID>/            -> id: "<ID>"
//   tiktok.com/@waynes.detailing/video/<ID> -> id: "<ID>"

export type WorkVideo = {
  platform: "instagram" | "tiktok"
  id: string
}

export const workVideos: WorkVideo[] = [
  { platform: "instagram", id: "Dgl6krJh3dL" },
  { platform: "instagram", id: "DgloLSXOIkS" },
  { platform: "instagram", id: "DgkLaSopKt5" },
  { platform: "instagram", id: "DgjQ4osBewy" },
  { platform: "instagram", id: "DgjDh-UiWG9" },
  { platform: "instagram", id: "DghmpzDhUrb" },
  { platform: "instagram", id: "Dghi3oHRlzb" },
  { platform: "instagram", id: "DggyMR-MBBX" },
  { platform: "instagram", id: "DggelCShq2i" },
  { platform: "instagram", id: "DgfB5TLB_Z6" },
  { platform: "instagram", id: "DgeIzNjhHkI" },
  { platform: "instagram", id: "Dgd5oKtxvhr" },
  { platform: "instagram", id: "DgcdEbwhoCu" },
  { platform: "instagram", id: "DgbfMm-uIx4" },
  { platform: "instagram", id: "DgZ4NzSSChV" },
  { platform: "instagram", id: "DgZ0vW2p4ek" },
  { platform: "instagram", id: "DgYzAjCuqJb" },
  { platform: "instagram", id: "DgXTUDpTrRx" },
  { platform: "instagram", id: "DgXP2ZkuIli" },
  { platform: "instagram", id: "DgUx5mjAXD5" },
  { platform: "instagram", id: "DgTsrv8BEjo" },
  { platform: "instagram", id: "DgRFgUxJ10c" },
  { platform: "instagram", id: "DgOhQy2yC6h" },
  { platform: "instagram", id: "DgLz--rJYxH" },
  { platform: "instagram", id: "DgJVt2yhJ6D" },
  { platform: "instagram", id: "DgGxEfsBmWG" },
  { platform: "instagram", id: "DgEHwn7hVXW" },
  { platform: "instagram", id: "DgAJXkgPSWo" },
  { platform: "instagram", id: "DgCCnJ6heI7" },
]

export function embedUrl(video: WorkVideo) {
  return video.platform === "instagram"
    ? `https://www.instagram.com/reel/${video.id}/embed/`
    : `https://www.tiktok.com/player/v1/${video.id}?description=0&music_info=0&rel=0`
}

export function postUrl(video: WorkVideo) {
  return video.platform === "instagram"
    ? `https://www.instagram.com/reel/${video.id}/`
    : `https://www.tiktok.com/@waynes.detailing/video/${video.id}`
}
