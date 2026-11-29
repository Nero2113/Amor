import sharp from "sharp";

/**
 * A made-up "sunset" photo for upload tests: a gradient, never a real person. It carries
 * fake camera and GPS data so tests can prove the stored copy has had it all removed.
 */
export async function sceneryJpeg(width = 1600, height = 1200, hue = 0): Promise<Buffer> {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}">
    <defs><linearGradient id="g" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="hsl(${20 + hue},100%,70%)"/>
      <stop offset="0.6" stop-color="hsl(${5 + hue},80%,50%)"/>
      <stop offset="1" stop-color="hsl(${340 + hue},60%,20%)"/>
    </linearGradient></defs>
    <rect width="100%" height="100%" fill="url(#g)"/>
    <circle cx="${width / 2}" cy="${height * 0.62}" r="${height / 6}" fill="#FFD27A"/>
  </svg>`;
  return sharp(Buffer.from(svg))
    .jpeg()
    .withExif({
      IFD0: { Make: "PhoneMaker", Model: "Phone 15" },
      IFD3: {
        GPSLatitudeRef: "N",
        GPSLatitude: "6/1 30/1 0/1",
        GPSLongitudeRef: "E",
        GPSLongitude: "3/1 22/1 0/1",
      },
    })
    .toBuffer();
}
