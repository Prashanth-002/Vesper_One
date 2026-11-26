"use client";

import { useMemo, useRef } from "react";
import * as THREE from "three";
import { useFrame } from "@react-three/fiber";
import { Environment, Lightformer } from "@react-three/drei";

/**
 * Studio rig.
 *
 * The model is gunmetal and clear-coated, so the read is entirely made of
 * reflections. A naive three-point light setup makes it look like plastic, so
 * instead this is a small "softbox studio": a few large emissive planes at
 * product-photography angles, baked once into the environment map by three's
 * PMREM, plus two real lights for the specular highlights that sell the
 * curvature of the shell.
 *
 * Cost note: `<Environment>` renders its children into a cube RT *once*
 * (`frames={1}`), so the cost is a one-time ~40 ms, not per-frame. The lights
 * are shadow-casting on a single 1024 map - the shadow is a soft contact
 * anchor, not a focus.
 */
export function StudioRig({ tier }: { tier: "high" | "low" }) {
  const key = useRef<THREE.DirectionalLight>(null);
  const rim = useRef<THREE.DirectionalLight>(null);

  const shadows = tier === "high";

  // Very slight vertical drift on the key light gives the clearcoat a living
  // highlight as the model turns, instead of a dead static sheen.
  useFrame(({ clock }) => {
    if (!key.current) return;
    const t = clock.getElapsedTime();
    key.current.position.x = 0.55 + Math.sin(t * 0.14) * 0.1;
    key.current.position.y = 0.95 + Math.cos(t * 0.11) * 0.05;
  });

  return (
    <>
      {/* Ambient floor so shadow sides never go to pure black. */}
      <ambientLight intensity={0.16} color="#9fb2c6" />

      {/*
        Key: large, high, front-left. This is the softbox that defines the top
        surface of the shell and the highlight running along the nose.
      */}
      <directionalLight
        ref={key}
        position={[0.55, 0.95, 0.6]}
        intensity={2.6}
        color="#ffffff"
        castShadow={shadows}
        shadow-mapSize={[1024, 1024]}
        shadow-bias={-0.0008}
        shadow-normalBias={0.0022}
        shadow-camera-near={0.05}
        shadow-camera-far={4}
        shadow-camera-left={-0.4}
        shadow-camera-right={0.4}
        shadow-camera-top={0.4}
        shadow-camera-bottom={-0.4}
      />

      {/* Rim from behind-left: separates the airframe from the dark ground. */}
      <directionalLight
        ref={rim}
        position={[-0.7, 0.42, -0.65]}
        intensity={1.5}
        color="#bcd8ea"
      />

      {/* Cold kicker from below-right, picking out the belly and gimbal. */}
      <directionalLight
        position={[0.45, -0.55, 0.35]}
        intensity={0.55}
        color="#4f7f96"
      />

      <Environment resolution={tier === "high" ? 256 : 128} frames={1}>
        {/*
          Emissive planes standing in for studio softboxes. Each one shows up as
          a rectangular highlight with a soft falloff, which is what makes
          clear-coated metal look expensive.
        */}
        {/* Big top softbox, slightly forward. */}
        <Lightformer
          form="rect"
          intensity={5.2}
          color="#ffffff"
          position={[0, 1.35, 0.15]}
          rotation={[Math.PI / 2, 0, 0]}
          scale={[2.6, 2.6, 1]}
        />
        {/* Narrow strip light, left. Gives the long specular streak. */}
        <Lightformer
          form="rect"
          intensity={4.4}
          color="#dcecf8"
          position={[-1.5, 0.35, 0.5]}
          rotation={[0, -Math.PI / 2.4, 0]}
          scale={[0.22, 2.4, 1]}
        />
        {/* Narrow strip light, right. */}
        <Lightformer
          form="rect"
          intensity={3.1}
          color="#cfe4f2"
          position={[1.5, 0.15, 0.35]}
          rotation={[0, Math.PI / 2.4, 0]}
          scale={[0.22, 2.4, 1]}
        />
        {/* Back rim panel for edge definition. */}
        <Lightformer
          form="rect"
          intensity={3.6}
          color="#9cc7de"
          position={[0, 0.5, -1.7]}
          rotation={[0, Math.PI, 0]}
          scale={[1.8, 1.1, 1]}
        />
        {/* Dim, cool bounce from the floor plane. */}
        <Lightformer
          form="rect"
          intensity={0.9}
          color="#26343f"
          position={[0, -1.2, 0.2]}
          rotation={[-Math.PI / 2, 0, 0]}
          scale={[3, 3, 1]}
        />
      </Environment>

      {/* Contact shadow is rendered separately as a soft blob, see <ShadowFloor> */}
      <ShadowFloor enabled={shadows} />
    </>
  );
}

/**
 * A single large plane catching the key light's shadow, plus a soft radial
 * shadow blob. Real shadow-mapping on the shell gives the contact darkening
 * directly under the airframe; the blob prevents the model from looking like
 * it is hovering over nothing when the drone is far from the plane.
 */
function ShadowFloor({ enabled }: { enabled: boolean }) {
  const { blob, shadow } = useMemo(() => {
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = 256;
    const ctx = canvas.getContext("2d")!;
    const g = ctx.createRadialGradient(128, 128, 0, 128, 128, 128);
    g.addColorStop(0, "rgba(0,0,0,0.62)");
    g.addColorStop(0.45, "rgba(0,0,0,0.22)");
    g.addColorStop(1, "rgba(0,0,0,0)");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 256, 256);
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    return {
      blob: new THREE.MeshBasicMaterial({
        map: tex,
        transparent: true,
        depthWrite: false,
        opacity: 0.85,
      }),
      shadow: new THREE.ShadowMaterial({ opacity: 0.34, depthWrite: false }),
    };
  }, []);

  return (
    <group position={[0, -0.088, 0]}>
      <mesh
        rotation={[-Math.PI / 2, 0, 0]}
        receiveShadow={enabled}
        material={shadow}
      >
        <planeGeometry args={[1.2, 1.2]} />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} material={blob} renderOrder={-1}>
        <planeGeometry args={[0.62, 0.62]} />
      </mesh>
    </group>
  );
}
