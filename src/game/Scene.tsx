/* eslint-disable react-hooks/immutability -- The frame loop and input handlers share a mutable simulation outside React. */
"use client";
import { Suspense, useEffect, useMemo, useRef } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import {
  Physics,
  RigidBody,
  CapsuleCollider,
  useRapier,
  type RapierRigidBody,
} from "@react-three/rapier";
import { SpotLight, Vector3 } from "three";
import { Character, type Pose } from "./world/Actors";
import { chosen } from "./roster";
import { blocks, patrols } from "./world/layout";

import { Archive } from "./world/Archive";
import { sound, type Settings } from "./audio";
import { balance, scarves } from "./config";
import { type Quest } from "./rules";
export type Runtime = {
  pose: Pose;
  colors: Record<string, string>;
  localColor: string;
  stamina: number;
  battery: number;
  pressed: Set<string>;
  yaw: number;
  pitch: number;
  zoom: number;
  paused: boolean;
  prompt: string;
  near: string;
  ghosts: { x: number; z: number; angle: number }[];
  remotes: Record<string, Pose>;
  host: boolean;
  nextHit: number;
  heal: number;
  supplies: number[];
  latency: number;
  online: boolean;
  rescues: number;
};
export const initRuntime = (): Runtime => ({
  pose: {
    x: 0,
    y: 0.82,
    z: 4.95,
    yaw: Math.PI / 2,
    speed: 0,
    light: true,
    hp: 100,
    investigator: chosen(),
  },
  colors: {},
  localColor: scarves[0],
  stamina: 100,
  battery: 100,
  pressed: new Set(),
  yaw: 0,
  pitch: 0.3,
  zoom: 13.6,
  paused: false,
  prompt: "",
  near: "",
  ghosts: patrols.map((route) => ({
    x: route[0][0],
    z: route[0][1],
    angle: 0,
  })),
  remotes: {},
  host: true,
  nextHit: 8,
  heal: 1,
  supplies: [],
  latency: 0,
  online: false,
  rescues: 0,
});
function Player({ rt, shake }: { rt: Runtime; shake: boolean }) {
  const body = useRef<RapierRigidBody>(null),
    lamp = useRef<SpotLight>(null);
  const { camera, gl } = useThree();
  const { world, rapier } = useRapier();
  const vectors = useMemo(
    () => ({ target: new Vector3(), eye: new Vector3(), dir: new Vector3() }),
    [],
  );
  const foot = useRef(0);
  useEffect(() => {
    const el = gl.domElement;
    let last: PointLike | null = null;
    function down(e: PointerEvent) {
      last = { x: e.clientX, y: e.clientY };
      el.setPointerCapture(e.pointerId);
    }
    function move(e: PointerEvent) {
      if (!last) return;
      rt.yaw = Math.max(
        -0.25,
        Math.min(0.25, rt.yaw - (e.clientX - last.x) * 0.002),
      );
      rt.pitch = Math.max(
        0.16,
        Math.min(0.54, rt.pitch + (e.clientY - last.y) * 0.005),
      );
      last = { x: e.clientX, y: e.clientY };
    }
    function up() {
      last = null;
    }
    function wheel(e: WheelEvent) {
      e.preventDefault();
      rt.zoom = Math.min(17, Math.max(9, rt.zoom + e.deltaY * 0.005));
    }
    el.addEventListener("pointerdown", down);
    el.addEventListener("pointermove", move);
    el.addEventListener("pointerup", up);
    el.addEventListener("pointercancel", up);
    el.addEventListener("wheel", wheel, { passive: false });
    return () => {
      el.removeEventListener("pointerdown", down);
      el.removeEventListener("pointermove", move);
      el.removeEventListener("pointerup", up);
      el.removeEventListener("pointercancel", up);
      el.removeEventListener("wheel", wheel);
    };
  }, [gl, rt]);
  useFrame((_, delta) => {
    const rb = body.current;
    if (!rb) return;
    const dt = Math.min(0.06, delta),
      p = rb.translation(),
      k = rt.pressed;
    const stop = rt.paused || rt.pose.hp <= 0;
    const x = stop ? 0 : Number(k.has("KeyD")) - Number(k.has("KeyA")),
      z = stop ? 0 : Number(k.has("KeyS")) - Number(k.has("KeyW")),
      len = Math.hypot(x, z) || 1;
    const sprint =
      (k.has("ShiftLeft") || k.has("ShiftRight")) &&
      rt.stamina > 2 &&
      !!(x || z);
    const speed = sprint ? balance.sprint : balance.walk,
      a = rt.yaw,
      v = rb.linvel();
    const dx = ((x * Math.cos(a) + z * Math.sin(a)) * speed) / len,
      dz = ((-x * Math.sin(a) + z * Math.cos(a)) * speed) / len;
    const blend = 1 - Math.exp(-14 * dt);
    const vx = v.x + (dx - v.x) * blend,
      vz = v.z + (dz - v.z) * blend;
    const ground = world.castRay(
      new rapier.Ray(p, { x: 0, y: -1, z: 0 }),
      0.86,
      true,
      undefined,
      undefined,
      undefined,
      rb,
    );
    const climb =
      !stop &&
      k.has("Space") &&
      rt.stamina > 1 &&
      blocks.some(
        (b) =>
          b.type === "books" &&
          Math.abs(p.x - b.x) < b.w * 0.5 + 0.28 &&
          Math.abs(p.z - (b.z + b.d / 2)) < 0.65 &&
          p.y < b.h + 0.88,
      );
    const jump = !stop && k.has("Space") && !!ground;
    rb.setLinvel({ x: vx, y: climb ? 1.9 : jump ? 4.8 : v.y, z: vz }, true);
    Object.assign(rt.pose, {
      x: p.x,
      y: p.y,
      z: p.z,
      speed: Math.hypot(vx, vz),
    });
    if (x || z)
      rt.pose.yaw +=
        Math.atan2(
          Math.sin(Math.atan2(dx, dz) - rt.pose.yaw),
          Math.cos(Math.atan2(dx, dz) - rt.pose.yaw),
        ) * blend;
    if (!stop) {
      rt.stamina = Math.max(
        0,
        Math.min(100, rt.stamina + dt * (sprint || climb ? -12 : 8)),
      );
      if (rt.pose.light) {
        rt.battery = Math.max(0, rt.battery - balance.batteryDrain * dt);
        if (!rt.battery) rt.pose.light = false;
      }
      if ((x || z) && ground && (foot.current -= dt) <= 0) {
        sound(65, 0.06);
        foot.current = sprint ? 0.28 : 0.44;
      }
    }
    const focus =
      rt.pose.hp <= 0
        ? Object.values(rt.remotes).find((p) => p.hp > 0) || rt.pose
        : rt.pose;
    const { target, dir, eye } = vectors;
    target.set(focus.x + 0.75, focus.y + 1.6, focus.z - 0.35);
    dir.set(
      Math.sin(a) * Math.cos(rt.pitch),
      Math.sin(rt.pitch),
      Math.cos(a) * Math.cos(rt.pitch),
    );
    // Scenery cuts away between the actor and camera so the wide shot survives tight aisles.
    eye.copy(target).addScaledVector(dir, rt.zoom);
    rt.pose.pickup = Math.max(0, (rt.pose.pickup || 0) - dt * 2);
    if (shake && rt.nextHit > 3.4 && rt.nextHit <= 4)
      eye.x += Math.sin(rt.nextHit * 46) * 0.035;
    camera.position.copy(eye);
    camera.lookAt(target);
    if (lamp.current) {
      lamp.current.visible = rt.pose.light;
      lamp.current.position.set(p.x + 0.15, p.y + 0.4, p.z);
      lamp.current.target.position.set(
        p.x + Math.sin(rt.pose.yaw) * 5,
        p.y - 0.85,
        p.z + Math.cos(rt.pose.yaw) * 5,
      );
      lamp.current.target.updateMatrixWorld();
    }
  });
  const pose = useMemo(() => ({ current: rt.pose }), [rt]);
  return (
    <>
      <RigidBody
        ref={body}
        position={[0, 0.85, 4.95]}
        colliders={false}
        ccd
        lockRotations
        canSleep={false}
      >
        <CapsuleCollider args={[0.46, 0.34]} friction={0} />
      </RigidBody>
      <Character
        pose={pose}
        appearance={rt.pose.investigator}
        color={rt.localColor}
      />
      <spotLight
        ref={lamp}
        angle={0.44}
        penumbra={0.66}
        intensity={145}
        distance={13}
        color="#fff0c9"
      />
    </>
  );
}
type PointLike = { x: number; y: number };
import { QuestObjects } from "./objects";
function Remote({ rt, id }: { rt: Runtime; id: string }) {
  const pose = useRef<Pose>({ ...rt.remotes[id] });
  useFrame((_, dt) => {
    const p = rt.remotes[id];
    if (!p) return;
    const f = Math.min(1, dt * 12),
      old = pose.current;
    pose.current = {
      ...p,
      x: old.x + (p.x - old.x) * f,
      y: old.y + (p.y - old.y) * f,
      z: old.z + (p.z - old.z) * f,
    };
  });
  return (
    <Character
      pose={pose}
      appearance={rt.remotes[id]?.investigator}
      color={rt.colors[id] || scarves[1]}
    />
  );
}
export default function Scene({
  rt,
  quest,
  settings,
  peers,
  onReady,
  onLost,
}: {
  rt: Runtime;
  quest: Quest;
  settings: Settings;
  peers: string[];
  onReady: () => void;
  onLost: () => void;
}) {
  const high = settings.quality === "High";
  return (
    <Canvas
      dpr={[1, high ? 1.75 : settings.quality === "Low" ? 1 : 1.35]}
      shadows={high}
      camera={{ fov: 42, position: [0, 3.4, 8] }}
      gl={{ antialias: true, powerPreference: "high-performance" }}
      onCreated={({ gl }) => {
        gl.domElement.addEventListener(
          "webglcontextlost",
          (e) => {
            e.preventDefault();
            onLost();
          },
          { once: true },
        );
      }}
      fallback={
        <div className="loading">WebGL is required to enter the library.</div>
      }
    >
      <color attach="background" args={["#0a1118"]} />
      <fog attach="fog" args={["#142330", 12, 46]} />
      <hemisphereLight args={["#b9ccda", "#242323", 0.68]} />
      <directionalLight
        position={[-4, 8, -5]}
        color="#abc7d4"
        intensity={0.68}
        castShadow={high}
      />
      <Suspense fallback={null}>
        <Physics gravity={[0, -14, 0]} timeStep={1 / 60}>
          <Archive rt={rt} />

          <Player rt={rt} shake={settings.shake} />
          <QuestObjects rt={rt} quest={quest} />
          {peers.map((id) => (
            <Remote key={id} rt={rt} id={id} />
          ))}
          <Ready callback={onReady} />
        </Physics>
      </Suspense>
    </Canvas>
  );
}
function Ready({ callback }: { callback: () => void }) {
  useEffect(() => callback(), [callback]);
  return <group />;
}
