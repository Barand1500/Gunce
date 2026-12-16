"use client";

import { Antalya } from "./antalya";
import { Istanbul } from "./istanbul";
import { Nevsehir } from "./nevsehir";
import { NewYork } from "./new-york";
import { Paris } from "./paris";
import { Tokyo } from "./tokyo";
import type { SceneId, SceneProps } from "./types";
import { useScene } from "./use-scene";

export type { SceneId, SceneProps } from "./types";
export { DEFAULT_SCENE, SCENE_IDS, setScene, useScene } from "./use-scene";

/** Seçilebilir manzaralar: giriş ekranı, karşılama, davet ve kilit ekranında görünür */
export const SCENES: { id: SceneId; name: string; line: string; Component: (p: SceneProps) => React.ReactNode }[] = [
  { id: "nevsehir", name: "Nevşehir", line: "Peribacaları, balonlar", Component: Nevsehir },
  { id: "antalya", name: "Antalya", line: "Kaleiçi, gületler", Component: Antalya },
  { id: "istanbul", name: "İstanbul", line: "Vapur, martı, Galata", Component: Istanbul },
  { id: "new-york", name: "New York", line: "Manhattan'da akşam", Component: NewYork },
  { id: "paris", name: "Paris", line: "Seine kıyısı, Eyfel", Component: Paris },
  { id: "tokyo", name: "Tokyo", line: "Fuji, pagoda, sakura", Component: Tokyo },
];

export const sceneById = (id: SceneId) => SCENES.find((s) => s.id === id) ?? SCENES[0];

/** Belirli bir manzara */
export function Scene({ id, ...props }: SceneProps & { id: SceneId }) {
  const { Component } = sceneById(id);
  return <Component {...props} />;
}

/** Bu tarayıcıda seçilmiş manzara */
export function MyScene(props: SceneProps) {
  const id = useScene();
  // Manzara değişince giriş animasyonu baştan oynasın
  return <Scene key={id} id={id} {...props} />;
}
