import { useRef, useMemo } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { RoundedBox, Text, Float } from "@react-three/drei";
import * as THREE from "three";

function HolographicMaterial() {
  const materialRef = useRef<THREE.ShaderMaterial>(null);

  const uniforms = useMemo(
    () => ({
      uTime: { value: 0 },
      uMouse: { value: new THREE.Vector2(0, 0) },
    }),
    []
  );

  useFrame((state) => {
    if (materialRef.current) {
      materialRef.current.uniforms.uTime.value = state.clock.elapsedTime;
    }
  });

  return (
    <shaderMaterial
      ref={materialRef}
      uniforms={uniforms}
      transparent
      vertexShader={`
        varying vec2 vUv;
        varying vec3 vNormal;
        varying vec3 vPosition;
        void main() {
          vUv = uv;
          vNormal = normalize(normalMatrix * normal);
          vPosition = (modelViewMatrix * vec4(position, 1.0)).xyz;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `}
      fragmentShader={`
        uniform float uTime;
        uniform vec2 uMouse;
        varying vec2 vUv;
        varying vec3 vNormal;
        varying vec3 vPosition;

        void main() {
          vec3 viewDir = normalize(-vPosition);
          float fresnel = pow(1.0 - dot(vNormal, viewDir), 3.0);

          float rainbow = sin(vUv.x * 10.0 + uTime * 2.0) * 0.5 + 0.5;
          vec3 color1 = vec3(0.9, 0.2, 0.3);
          vec3 color2 = vec3(0.3, 0.6, 0.9);
          vec3 color3 = vec3(0.9, 0.8, 0.3);

          vec3 holoColor = mix(color1, color2, rainbow);
          holoColor = mix(holoColor, color3, sin(vUv.y * 8.0 + uTime * 1.5) * 0.5 + 0.5);

          float alpha = fresnel * 0.35 + 0.05;
          gl_FragColor = vec4(holoColor, alpha);
        }
      `}
    />
  );
}

function TicketMesh() {
  const groupRef = useRef<THREE.Group>(null);
  const { pointer } = useThree();

  useFrame((state) => {
    if (groupRef.current) {
      // Cursor-reactive rotation
      const targetY = pointer.x * 0.4;
      const targetX = -pointer.y * 0.15;
      groupRef.current.rotation.y += (targetY - groupRef.current.rotation.y) * 0.05;
      groupRef.current.rotation.x += (targetX - groupRef.current.rotation.x) * 0.05;
      // Subtle floating
      groupRef.current.position.y = Math.sin(state.clock.elapsedTime * 0.8) * 0.08;
    }
  });

  return (
    <Float speed={1.5} rotationIntensity={0.1} floatIntensity={0.3}>
      <group ref={groupRef}>
        {/* Main Ticket Body */}
        <RoundedBox args={[4, 2, 0.1]} radius={0.1} smoothness={4}>
          <meshStandardMaterial color="#E63946" metalness={0.3} roughness={0.2} />
        </RoundedBox>

        {/* Holographic foil overlay */}
        <mesh position={[0, 0, 0.052]}>
          <planeGeometry args={[3.8, 1.8]} />
          <HolographicMaterial />
        </mesh>

        {/* Ticket Stub Line */}
        <mesh position={[1.2, 0, 0.06]}>
          <planeGeometry args={[0.02, 1.8]} />
          <meshBasicMaterial color="#ffffff" opacity={0.5} transparent />
        </mesh>

        {/* Perforated Dots */}
        {Array.from({ length: 8 }).map((_, i) => (
          <mesh key={i} position={[1.2, -0.8 + i * 0.23, 0.06]}>
            <circleGeometry args={[0.03, 16]} />
            <meshBasicMaterial color="#ffffff" opacity={0.3} transparent />
          </mesh>
        ))}

        {/* Brand Text */}
        <Text
          position={[-0.5, 0.4, 0.06]}
          fontSize={0.35}
          color="#ffffff"
          anchorX="center"
          anchorY="middle"
          font="/media/fonts/MonumentExtended-Ultrabold.otf?v=1"
        >
          tazaker
        </Text>

        <Text position={[-0.5, -0.1, 0.06]} fontSize={0.13} color="#ffffffaa" anchorX="center" anchorY="middle">
          YOUR TICKET TO
        </Text>
        <Text position={[-0.5, -0.35, 0.06]} fontSize={0.16} color="#ffffff" anchorX="center" anchorY="middle">
          UNFORGETTABLE EVENTS
        </Text>

        {/* Barcode */}
        <group position={[1.6, 0, 0.06]}>
          {Array.from({ length: 12 }).map((_, i) => (
            <mesh key={i} position={[0, -0.4 + i * 0.07, 0]}>
              <planeGeometry args={[0.3, 0.03 + Math.random() * 0.02]} />
              <meshBasicMaterial color="#ffffff" />
            </mesh>
          ))}
        </group>
      </group>
    </Float>
  );
}

export const Ticket3D = () => {
  return (
    <div className="w-full h-[300px] md:h-[400px]">
      <Canvas
        camera={{ position: [0, 0, 5], fov: 50 }}
        style={{ background: "transparent" }}
        dpr={[1, 2]}
      >
        <ambientLight intensity={0.4} />
        <directionalLight position={[5, 5, 5]} intensity={1.2} />
        <pointLight position={[-5, -5, -5]} intensity={0.4} color="#E63946" />
        <pointLight position={[3, 3, 3]} intensity={0.3} color="#4488ff" />
        <TicketMesh />
      </Canvas>
    </div>
  );
};
