// Liten adapter så att exakt samma app-kod som ligger på Canvas-sidan kan köras fristående.
import { useState, useEffect, useRef, useReducer, useCallback } from "react";
import type { CSSProperties, ChangeEvent, MouseEvent, SyntheticEvent, ReactNode } from "react";

export { useState, useEffect, useRef, useReducer, useCallback };
export type { CSSProperties, ChangeEvent, MouseEvent, SyntheticEvent, ReactNode };

const ASSETS: Record<string, string> = {
  "asset:rv-v2-emblem.png": "logos/radioverket-v2-emblem-transparent.png",
  "asset:rv-v2-horiz-dark.png": "logos/radioverket-v2-horiz-dark.png",
};

export function Image(p: { src: string; alt: string; width?: number | string; ratio?: number | string; height?: number }) {
  const ratio = typeof p.ratio === "string" ? p.ratio.replace("/", " / ") : p.ratio;
  return <img src={ASSETS[p.src] ?? p.src} alt={p.alt} draggable={false} style={{ display: "block", width: p.width ?? "100%", maxWidth: "100%", aspectRatio: ratio, height: p.height ?? "auto" }} />;
}

export function useGrokTheme() {
  return { font: { family: "system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif" } };
}
