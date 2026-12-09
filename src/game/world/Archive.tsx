"use client";
import { useFrame } from "@react-three/fiber";
import { useTexture } from "@react-three/drei";
import { CuboidCollider, RigidBody } from "@react-three/rapier";
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import {
  CanvasTexture,
  Color,
  DoubleSide,
  Group,
  InstancedMesh,
  Object3D,
  RepeatWrapping,
  SRGBColorSpace,
  Vector3,
  type Texture,
} from "three";
import { blocks, type Block } from "./layout";
import type { Runtime } from "../Scene";
type Piece = [number, number, number, number, number, number, string, number?];
const covers = ["#424951", "#675040", "#48443d", "#494d48", "#50454a"];
function furniture(b: Block) {
  const p: Piece[] = [];
  const box = (...v: Piece) => p.push(v);
  if (b.type === "files") {
    box(0, b.h / 2, 0, b.w, b.h, b.d, "#3e4647");
    for (let i = 0; i < 6; i++) {
      const h = b.h / 6,
        y = h * (i + 0.5),
        z = b.d / 2 + (i === 2 ? 0.42 : 0);
      box(0, y, z, b.w - 0.08, h - 0.07, 0.15, "#535b59");
      box(0, y + 0.05, z + 0.1, 0.39, 0.06, 0.1, "#9a9582");
      box(0, y + 0.22, z + 0.083, 0.22, 0.09, 0.025, "#b2a78f");
      if (i === 2)
        box(0, y - h / 2 + 0.06, z - 0.21, b.w - 0.12, 0.09, 0.55, "#777765");
    }
  }
  if (b.type === "books") {
    for (let i = 0; i < 15; i++) {
      const h = b.h / 15,
        offset = Math.sin(i * 9) * 0.16,
        rot = Math.sin(i * 12) * 0.095;
      box(offset, i * h + h / 2, 0, b.w, h * 0.78, b.d, "#a79c86", rot);
      for (const dy of [0.05, 0.94])
        box(
          offset,
          i * h + h * dy,
          0,
          b.w + 0.1,
          h * 0.11,
          b.d + 0.1,
          covers[i % 5],
          rot,
        );
      box(
        offset,
        i * h + h / 2,
        -b.d * 0.49,
        b.w,
        h,
        b.d * 0.07,
        covers[i % 5],
        rot,
      );
    }
    for (const x of [-0.68, 0.7])
      box(x, b.h / 2, b.d * 0.55, 0.045, b.h, 0.05, "#756956");
  }
  if (b.type === "bench") {
    box(0, b.h - 0.12, 0, b.w, 0.24, b.d, "#5b5047");
    for (const s of [-1, 1])
      for (const t of [-1, 1])
        box(
          s * (b.w / 2 - 0.18),
          b.h / 2,
          t * (b.d / 2 - 0.18),
          0.2,
          b.h,
          0.2,
          "#46403d",
        );
    for (let i = 0; i < 6; i++)
      box(
        -0.52,
        b.h + 0.09 + i * 0.14,
        0.14,
        0.8,
        0.12,
        0.54,
        covers[i % 5],
        i * 0.06,
      );
  }
  return p;
}
function Boxes({ parts }: { parts: Piece[] }) {
  const ref = useRef<InstancedMesh>(null);
  useLayoutEffect(() => {
    const o = new Object3D(),
      c = new Color();
    parts.forEach(([x, y, z, w, h, d, t, ry = 0], i) => {
      o.position.set(x, y, z);
      o.rotation.set(0, ry, 0);
      o.scale.set(w, h, d);
      o.updateMatrix();
      ref.current!.setMatrixAt(i, o.matrix);
      ref.current!.setColorAt(i, c.set(t));
    });
    ref.current!.computeBoundingSphere();
  }, [parts]);
  return (
    <instancedMesh
      args={[undefined, undefined, parts.length]}
      ref={ref}
      castShadow
      receiveShadow
    >
      <boxGeometry />
      <meshStandardMaterial roughness={0.82} />
    </instancedMesh>
  );
}
function wood() {
  const c = document.createElement("canvas");
  c.width = 1024;
  c.height = 512;
  const ctx = c.getContext("2d")!,
    img = ctx.createImageData(1024, 512);
  let seed = 17;
  function rand() {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  }
  for (let y = 0; y < 512; y++)
    for (let x = 0; x < 1024; x++) {
      const board = Math.floor(y / 64),
        uy = y % 64,
        u = (x + board * 317) % 1024,
        grain = Math.sin(
          uy * 1.45 +
            2 * Math.sin(x / 72 + board) +
            1.8 * Math.sin(x / 131 + uy / 19),
        ),
        edge = Math.min(uy, 63 - uy, u, 1024 - u),
        v =
          edge < 1
            ? 23
            : edge < 2
              ? 47
              : 100 + Math.sin(board * 7) * 10 + grain * 5 + rand() * 9;
      img.data.set([v * 0.89, v * 0.84, v * 0.74, 255], (y * 1024 + x) * 4);
    }
  ctx.putImageData(img, 0, 0);
  for (let i = 0; i < 900; i++) {
    const x = rand() * 1024,
      y = rand() * 512;
    ctx.strokeStyle = i % 3 ? "rgba(40,35,30,.18)" : "rgba(194,185,162,.22)";
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + rand() * 100, y + rand() * 1.7);
    ctx.stroke();
  }
  const tex = new CanvasTexture(c);
  tex.colorSpace = SRGBColorSpace;
  tex.wrapS = tex.wrapT = RepeatWrapping;
  tex.repeat.set(7, 7);
  return tex;
}
function SetPiece({ b, map, rt }: { b: Block; map?: Texture; rt: Runtime }) {
  const ref = useRef<Group>(null),
    parts = useMemo(() => furniture(b), [b]);
  useFrame(() => {
    const focus =
      rt.pose.hp > 0
        ? rt.pose
        : Object.values(rt.remotes).find((p) => p.hp > 0) || rt.pose;
    ref.current!.visible =
      b.z <= focus.z + 0.8 || Math.abs(b.x - focus.x) > b.w / 2 + 3;
  });
  return (
    <group ref={ref} position={[b.x, 0, b.z]}>
      {map ? (
        <>
          <mesh position={[0, b.h / 2, 0]}>
            <boxGeometry args={[b.w, b.h, b.d]} />
            <meshStandardMaterial color="#30383b" />
          </mesh>
          <mesh position={[0, b.h / 2, b.d / 2 + 0.01]}>
            <planeGeometry args={[b.w, b.h]} />
            <meshBasicMaterial map={map} color="#e0e4e5" />
          </mesh>
        </>
      ) : (
        <Boxes parts={parts} />
      )}
    </group>
  );
}
const sceneMaps = ["records", "bindery", "workshop", "records"];
function motes() {
  return Float32Array.from({ length: 780 }, (_, i) => {
    const v = (Math.sin((i + 7) * 178.2) * 4847) % 1;
    return i % 3 === 1 ? Math.abs(v) * 7 : i % 3 === 0 ? v * 26 : v * 26 - 17;
  });
}
export function Archive({ rt }: { rt: Runtime }) {
  const [floor] = useState(wood),
    maps = useTexture([
      "/assets/records.jpg",
      "/assets/bindery.jpg",
      "/assets/workshop.jpg",
    ]);
  const dust = useMemo(() => motes(), []);
  const paper = useMemo(() => {
    const p: Piece[] = [];
    for (let i = 0; i < 100; i++) {
      const x = ((i * 33) % 50) - 25,
        z = ((i * 17) % 49) - 41;
      p.push([
        x,
        0.019 + (i % 4) * 0.006,
        z,
        0.28 + (i % 4) * 0.08,
        0.009,
        0.45,
        "#888579",
        Math.sin(i * 23),
      ]);
    }
    return p;
  }, []);
  useEffect(() => () => floor.dispose(), [floor]);
  let n = 0;
  return (
    <>
      <RigidBody type="fixed" colliders={false}>
        <CuboidCollider args={[27, 0.25, 27]} position={[0, -0.25, -17]} />
        {blocks.map((b, i) => (
          <CuboidCollider
            key={i}
            args={[b.w / 2, b.h / 2, b.d / 2]}
            position={[b.x, b.h / 2, b.z]}
          />
        ))}
      </RigidBody>
      <mesh rotation-x={-Math.PI / 2} position={[0, -0.014, -17]} receiveShadow>
        <planeGeometry args={[53, 53]} />
        <meshStandardMaterial
          map={floor}
          bumpMap={floor}
          bumpScale={0.035}
          roughness={0.72}
        />
      </mesh>
      {blocks
        .filter((b) => b.type !== "wall" && b.type !== "chest")
        .map((b, i) => (
          <SetPiece
            key={i}
            b={b}
            rt={rt}
            map={
              b.type === "scene"
                ? maps[
                    ["records", "bindery", "workshop"].indexOf(sceneMaps[n++])
                  ]
                : undefined
            }
          />
        ))}
      <Boxes parts={paper} />
      <points>
        <bufferGeometry>
          <bufferAttribute attach="attributes-position" args={[dust, 3]} />
        </bufferGeometry>
        <pointsMaterial
          size={0.018}
          color="#c9d5df"
          transparent
          opacity={0.43}
        />
      </points>
      {[
        [2, 4],
        [-15, -11],
        [16, -16],
        [-1, -34],
      ].map(([x, z], i) => (
        <WindowLight x={x} z={z} key={i} warm={i === 2} />
      ))}
      <mesh position={[0, 0.025, 7.9]} rotation-x={-Math.PI / 2}>
        <planeGeometry args={[2.4, 1.55]} />
        <meshStandardMaterial
          color="#514736"
          metalness={0.55}
          roughness={0.65}
        />
      </mesh>
    </>
  );
}
function WindowLight({ x, z, warm }: { x: number; z: number; warm: boolean }) {
  const target = useMemo(() => {
    const o = new Object3D();
    o.position.set(x - 1, 0, z);
    return o;
  }, [x, z]);
  const angle = useMemo(() => new Vector3(4, 8, -4).normalize(), []);
  return (
    <>
      <primitive object={target} />
      <spotLight
        position={[x + 3, 8, z - 4]}
        target={target}
        intensity={warm ? 260 : 410}
        angle={0.53}
        penumbra={0.83}
        distance={24}
        decay={2}
        color={warm ? "#d6aa80" : "#bed9ed"}
      />
      <mesh
        position={[x + 1, 4, z - 2]}
        quaternion={new Object3D().quaternion.setFromUnitVectors(
          new Vector3(0, 1, 0),
          angle,
        )}
      >
        <coneGeometry args={[2.8, 9, 24, 1, true]} />
        <meshBasicMaterial
          color="#abc7d7"
          transparent
          opacity={0.016}
          side={DoubleSide}
          depthWrite={false}
        />
      </mesh>
    </>
  );
}
