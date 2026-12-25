import { z } from "zod";
import { apiConfig } from "../config/env.ts";
import type { Point } from "./model.ts";

export function validTemplate(value: string) {
  if (!["{z}", "{x}", "{y}"].every((token) => value.includes(token)))
    return false;
  try {
    const url = new URL(value, apiConfig.baseUrl);
    return (
      url.protocol === "https:" &&
      !url.username &&
      !url.password &&
      !url.hash &&
      !/[{}]/.test(value.replace(/\{[xyz]\}/g, ""))
    );
  } catch {
    return false;
  }
}
const template = z.string().nullish();
export const configSchema = z
  .object({
    urlTemplate: template,
    localUrlTemplate: template,
    fallbackUrlTemplate: template,
    minZoom: z.number().int().min(0).max(22),
    maxZoom: z.number().int().min(0).max(22),
    attribution: z.string().min(1),
  })
  .transform((data) => ({
    ...data,
    templates: [
      data.urlTemplate,
      data.localUrlTemplate,
      data.fallbackUrlTemplate,
    ].filter((v): v is string => !!v && validTemplate(v)),
  }))
  .refine((d) => d.minZoom <= d.maxZoom && d.templates.length > 0);

export type Pin = Point & { label: string; self?: boolean };
const size = 256;
// Standard XYZ Web Mercator. Fit the complete set of supplied pins or decline to render.
export function layoutTiles(
  pins: Pin[],
  width: number,
  height: number,
  config: z.output<typeof configSchema>,
  template: string,
) {
  if (
    !pins.length ||
    width < 80 ||
    pins.some((p) => Math.abs(p.latitude) > 85.05112878)
  )
    return;
  const xy = pins.map((pin) => ({
    x: (pin.longitude + 180) / 360,
    y: (1 - Math.asinh(Math.tan((pin.latitude * Math.PI) / 180)) / Math.PI) / 2,
    pin,
  }));
  const x = xy.map((v) => v.x),
    y = xy.map((v) => v.y);
  const midX = (Math.min(...x) + Math.max(...x)) / 2,
    midY = (Math.min(...y) + Math.max(...y)) / 2;
  for (
    let z = Math.min(config.maxZoom, Math.max(config.minZoom, 16));
    z >= config.minZoom;
    z--
  ) {
    const count = 2 ** z,
      scale = count * size;
    const left = midX * scale - width / 2,
      top = midY * scale - height / 2;
    const markers = xy.map((v) => ({
      pin: v.pin,
      left: v.x * scale - left,
      top: v.y * scale - top,
    }));
    if (
      markers.some(
        (p) =>
          p.left < 22 ||
          p.left > width - 22 ||
          p.top < 28 ||
          p.top > height - 34,
      )
    )
      continue;
    const tiles = [];
    for (let i = Math.floor(left / size); i < (left + width) / size; i++) {
      for (
        let j = Math.max(0, Math.floor(top / size));
        j < Math.min(count, (top + height) / size);
        j++
      ) {
        const url = template
          .replaceAll("{z}", String(z))
          .replaceAll("{x}", String((i + count) % count))
          .replaceAll("{y}", String(j));
        tiles.push({
          key: [template, z, i, j].join("|"),
          uri: new URL(url, apiConfig.baseUrl).href,
          left: Math.round(i * size - left),
          top: Math.round(j * size - top),
        });
      }
    }
    return { tiles, markers };
  }
}
