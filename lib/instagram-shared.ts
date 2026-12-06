// Shared by the server feed (lib/instagram.ts) and the "See Our Work" carousel.

export type InstagramVideo = {
  id: string
  permalink: string
  thumbnail: string | null
  caption: string
  timestamp: string
}

/** The embeddable player for a post, e.g. https://www.instagram.com/reel/ABC/ → .../reel/ABC/embed/ */
export function instagramEmbedUrl(permalink: string) {
  const clean = permalink.split("?")[0].replace(/\/?$/, "/")
  return `${clean}embed/`
}
