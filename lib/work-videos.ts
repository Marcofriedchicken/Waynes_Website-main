// "Our Work" videos shown on the homepage, in this order (most views first,
// view counts as of 12 Dec 2026).
// To add one: copy an entry, set platform to "instagram" or "tiktok",
// and paste the ID from the link:
//   instagram.com/reel/<ID>/            -> id: "<ID>"
//   tiktok.com/@waynes.detailing/video/<ID> -> id: "<ID>"

export type WorkVideo = {
  platform: "instagram" | "tiktok"
  id: string
}

export const workVideos: WorkVideo[] = [
  { platform: "instagram", id: "DgTsrv8BEjo" }, // 512 views
  { platform: "instagram", id: "DgJVt2yhJ6D" }, // 400 views
  { platform: "instagram", id: "DgOhQy2yC6h" }, // 283 views
  { platform: "instagram", id: "DgXP2ZkuIli" }, // 238 views
  { platform: "instagram", id: "DgGxEfsBmWG" }, // 231 views
  { platform: "instagram", id: "DgRFgUxJ10c" }, // 225 views
  { platform: "instagram", id: "DgYzAjCuqJb" }, // 216 views
  { platform: "instagram", id: "Dgl6krJh3dL" }, // 207 views
  { platform: "instagram", id: "DgoWQipB_Rs" }, // 203 views
  { platform: "instagram", id: "DgtgzbQA5bt" }, // 195 views
  { platform: "instagram", id: "DgZ0vW2p4ek" }, // 194 views
  { platform: "instagram", id: "DgCCnJ6heI7" }, // 192 views
  { platform: "instagram", id: "DgzkS1vhvmJ" }, // 189 views
  { platform: "instagram", id: "DgwFd9WBKwe" }, // 183 views
  { platform: "instagram", id: "DgjQ4osBewy" }, // 177 views
  { platform: "instagram", id: "DgbfMm-uIx4" }, // 176 views
  { platform: "instagram", id: "Dg1baWLNk9J" }, // 152 views
  { platform: "instagram", id: "Dgqx2yMt4jQ" }, // 147 views
  { platform: "instagram", id: "DgAJXkgPSWo" }, // 145 views
  { platform: "instagram", id: "DgEHwn7hVXW" }, // 140 views
  { platform: "instagram", id: "DgXTUDpTrRx" }, // 138 views
  { platform: "instagram", id: "DgLz--rJYxH" }, // 137 views
  { platform: "instagram", id: "DgtWx_ThYta" }, // 133 views
  { platform: "instagram", id: "DggyMR-MBBX" }, // 133 views
  { platform: "instagram", id: "Dghi3oHRlzb" }, // 129 views
  { platform: "instagram", id: "DgeIzNjhHkI" }, // 120 views
  { platform: "instagram", id: "DgUx5mjAXD5" }, // 109 views
  { platform: "instagram", id: "Dgr2LkNtV5w" }, // 106 views
  { platform: "instagram", id: "Dgd5oKtxvhr" }, // 80 views
  { platform: "instagram", id: "Dgq-rT7ydTV" }, // 77 views
  { platform: "instagram", id: "DgcdEbwhoCu" }, // 66 views
  { platform: "instagram", id: "DgmwLOWtb_3" }, // 65 views
  { platform: "instagram", id: "DgoM0RQThfT" }, // 63 views
  { platform: "instagram", id: "Dgv7eSmv6in" }, // 61 views
  { platform: "instagram", id: "DgfB5TLB_Z6" }, // 59 views
  { platform: "instagram", id: "DgloLSXOIkS" }, // 58 views
  { platform: "instagram", id: "DgkLaSopKt5" }, // 57 views
  { platform: "instagram", id: "Dg1FNvKOnGs" }, // 53 views
  { platform: "instagram", id: "DgxDdPxtWy-" }, // 53 views
  { platform: "instagram", id: "DgjDh-UiWG9" }, // 53 views
  { platform: "instagram", id: "DghmpzDhUrb" }, // 51 views
  { platform: "instagram", id: "DgpVAS3huOy" }, // 50 views
  { platform: "instagram", id: "DgsVbTLCQFq" }, // 48 views
  { platform: "instagram", id: "DgygfB6oHtk" }, // 44 views
  { platform: "instagram", id: "DggelCShq2i" }, // 43 views
  { platform: "instagram", id: "DgZ4NzSSChV" }, // 42 views
  { platform: "instagram", id: "DgzoPyJg7a0" }, // 41 views
  { platform: "instagram", id: "Dguej-jhMnK" }, // 39 views
  { platform: "instagram", id: "DgsVVTnBRQo" }, // 36 views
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
