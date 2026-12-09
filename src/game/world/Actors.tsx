"use client";
import { useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { Group } from "three";
import { investigators, type InvestigatorId } from "../roster";
function Oval({
  p,
  s,
  c,
}: {
  p: [number, number, number];
  s: [number, number, number];
  c: string;
}) {
  return (
    <mesh position={p} scale={s} castShadow>
      <sphereGeometry args={[1, 16, 12]} />
      <meshStandardMaterial color={c} roughness={0.78} />
    </mesh>
  );
}
export type Pose = {
  x: number;
  y: number;
  z: number;
  yaw: number;
  speed: number;
  light: boolean;
  hp: number;
  investigator?: InvestigatorId;
  pickup?: number;
  celebrate?: boolean;
};
export function Character({
  pose,
  color = "#776e59",
  appearance = "tracker",
}: {
  pose: { current: Pose };
  color?: string;
  appearance?: InvestigatorId;
}) {
  const body = useRef<Group>(null),
    legs = useRef<Group>(null),
    right = useRef<Group>(null),
    root = useRef<Group>(null),
    lantern = useRef<Group>(null),
    last = useRef({ hp: 100, y: 0.8, kick: 0 });
  useFrame(({ clock }, dt) => {
    const p = pose.current,
      t = clock.elapsedTime;
    root.current!.rotation.y = p.yaw;
    body.current!.position.y = 0.025 * Math.sin(t * (p.speed > 0.1 ? 10 : 2));
    body.current!.rotation.z = p.hp <= 0 ? 1.35 : 0;
    const recoil = last.current;
    if (p.hp < recoil.hp || (p.y < 0.86 && recoil.y > 0.87)) recoil.kick = 1;
    recoil.kick = Math.max(0, recoil.kick - dt * 3);
    body.current!.scale.set(
      1 + recoil.kick * 0.08,
      1 - recoil.kick * 0.15,
      1 + recoil.kick * 0.08,
    );
    body.current!.rotation.x =
      (p.pickup || 0) * 0.35 + Math.min(0.18, p.speed * 0.025);
    body.current!.rotation.y = p.celebrate ? t * 2 : 0;
    body.current!.position.y += p.celebrate
      ? Math.abs(Math.sin(t * 5)) * 0.22
      : 0;
    lantern.current!.visible = p.light;
    recoil.hp = p.hp;
    recoil.y = p.y;
    const swing =
      p.y > 1.05
        ? 0.35
        : Math.sin(t * (p.speed > 3 ? 13 : 9)) * Math.min(0.65, p.speed * 0.14);
    legs.current!.rotation.x = swing;
    right.current!.rotation.x = -swing;
    root.current!.position.lerp(
      { x: p.x, y: p.y - 0.8, z: p.z },
      Math.min(1, dt * 24),
    );
  });
  return (
    <group ref={root}>
      <group ref={body}>
        <mesh position-y={0.97}>
          <cylinderGeometry args={[0.225, 0.28, 0.83, 9]} />
          <meshStandardMaterial
            color={investigators.find((i) => i.id === appearance)!.coat}
            roughness={0.92}
          />
        </mesh>
        <Oval p={[0, 1.37, 0]} s={[0.27, 0.13, 0.16]} c="#41433f" />
        <Oval
          p={[0, 1.6, 0.015]}
          s={[0.139, 0.19, 0.135]}
          c={appearance === "warden" ? "#7b7c72" : "#ac8972"}
        />
        <Oval p={[0, 1.61, 0.142]} s={[0.112, 0.027, 0.018]} c="#453d37" />
        {appearance === "tracker" ? (
          <>
            <mesh position-y={1.76}>
              <cylinderGeometry args={[0.138, 0.166, 0.15, 12]} />
              <meshStandardMaterial color="#413a31" />
            </mesh>
            <mesh position-y={1.7}>
              <cylinderGeometry args={[0.255, 0.26, 0.026, 18]} />
              <meshStandardMaterial color="#4f483e" />
            </mesh>
            <Oval p={[0, 1.49, 0.077]} s={[0.13, 0.084, 0.1]} c="#493c33" />
          </>
        ) : appearance === "warden" ? (
          <>
            <Oval p={[0, 1.62, -0.045]} s={[0.185, 0.228, 0.16]} c="#353832" />
            <Oval p={[0, 1.56, 0.134]} s={[0.105, 0.12, 0.04]} c="#74766e" />
          </>
        ) : (
          <>
            <Oval p={[0, 1.72, -0.025]} s={[0.145, 0.11, 0.144]} c="#302d2b" />
            <Oval p={[0, 1.62, -0.145]} s={[0.09, 0.095, 0.075]} c="#37332e" />
          </>
        )}
        <mesh position-y={0.92}>
          <cylinderGeometry args={[0.26, 0.26, 0.057, 9]} />
          <meshStandardMaterial color="#262925" />
        </mesh>
        <Oval p={[0, 1.17, -0.155]} s={[0.19, 0.23, 0.09]} c={color} />
        <Oval p={[-0.246, 1.1, 0]} s={[0.08, 0.26, 0.085]} c="#454742" />
        <Oval p={[0.244, 1.13, 0.045]} s={[0.08, 0.22, 0.1]} c="#444540" />
        <group ref={lantern}>
          <mesh position={[0.25, 0.87, 1.12]} rotation-x={-Math.PI / 2}>
            <coneGeometry args={[0.45, 1.85, 18, 1, true]} />
            <meshBasicMaterial
              transparent
              opacity={0.035}
              depthWrite={false}
              color="#ffdc95"
            />
          </mesh>
          <mesh position={[0.25, 0.87, 0.23]}>
            <cylinderGeometry args={[0.09, 0.1, 0.17, 8]} />
            <meshBasicMaterial color="#ffd393" />
          </mesh>
        </group>
        <group position={[-0.115, 0.66, 0]} ref={legs}>
          <Oval p={[0, -0.29, 0]} s={[0.1, 0.32, 0.105]} c="#2e3334" />
          <Oval p={[0, -0.56, 0.05]} s={[0.103, 0.1, 0.16]} c="#272a29" />
        </group>
        <group position={[0.115, 0.66, 0]} ref={right}>
          <Oval p={[0, -0.29, 0]} s={[0.1, 0.32, 0.105]} c="#2e3334" />
          <Oval p={[0, -0.56, 0.05]} s={[0.103, 0.1, 0.16]} c="#272a29" />
        </group>
      </group>
    </group>
  );
}
export function Shadow() {
  return (
    <group>
      <mesh position-y={1.3}>
        <coneGeometry args={[0.6, 2.35, 9]} />
        <meshStandardMaterial color="#20272a" flatShading />
      </mesh>
      <Oval p={[0, 2.05, 0]} s={[0.29, 0.42, 0.27]} c="#444942" />
      {[-1, 1].map((s) => (
        <group key={s}>
          <mesh
            position={[s * 0.092, 2.08, 0.255]}
            rotation-z={s * 0.23}
            scale={[0.052, 0.028, 0.024]}
          >
            <sphereGeometry />
            <meshBasicMaterial color="#ecd8ac" />
          </mesh>
          <Oval p={[s * 0.58, 1.1, 0.04]} s={[0.17, 0.71, 0.2]} c="#30243e" />
          <mesh position={[s * 0.58, 0.44, 0.12]} rotation-z={Math.PI}>
            <coneGeometry args={[0.14, 0.45, 6]} />
            <meshStandardMaterial color="#33253f" />
          </mesh>
        </group>
      ))}
      {[-0.32, 0, 0.32].map((x) => (
        <mesh key={x} position={[x, 0.43, 0]} rotation-z={Math.PI}>
          <coneGeometry args={[0.24, 0.8, 7]} />
          <meshStandardMaterial color="#30243e" />
        </mesh>
      ))}
    </group>
  );
}
