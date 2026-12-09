"use client";
import { Canvas, useFrame } from "@react-three/fiber";
import { useRef } from "react";
import { Group } from "three";
import { Character, type Pose } from "../game/world/Actors";
import { chosen } from "../game/roster";
function Explorer() {
  const ref = useRef<Group>(null),
    pose = useRef<Pose>({
      x: 0,
      y: 0.8,
      z: 0,
      yaw: 0,
      speed: 0,
      light: true,
      hp: 100,
    });
  useFrame(({ clock }) => {
    ref.current!.rotation.y = Math.sin(clock.elapsedTime * 0.55) * 0.22 - 0.2;
  });
  return (
    <group ref={ref}>
      <Character pose={pose} appearance={chosen()} />
    </group>
  );
}
export default function Portrait({ compact = false }: { compact?: boolean }) {
  return (
    <div
      className={compact ? "portrait compact" : "portrait"}
      aria-label="Animated explorer preview"
    >
      <Canvas
        dpr={[1, 1.25]}
        camera={{
          position: [0, compact ? 1.22 : 1, compact ? 2.2 : 3.6],
          fov: 32,
        }}
        onCreated={({ camera }) => camera.lookAt(0, compact ? 1.2 : 0.95, 0)}
        fallback={<span className="mascot" />}
      >
        <hemisphereLight args={["#fff0e4", "#a698c5", 2.4]} />
        <directionalLight
          position={[-2, 3, 3]}
          intensity={2.5}
          color="#ffe8b7"
        />
        <Explorer />
      </Canvas>
    </div>
  );
}
