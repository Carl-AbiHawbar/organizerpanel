import { useRef } from "react";
import { Canvas, useFrame } from "@react-three/fiber";
import { RoundedBox, Text, Float } from "@react-three/drei";
import * as THREE from "three";

function TicketMesh() {
  const groupRef = useRef<THREE.Group>(null);

  useFrame((state) => {
    if (groupRef.current) {
      groupRef.current.rotation.y = Math.sin(state.clock.elapsedTime * 0.5) * 0.3;
      groupRef.current.rotation.x = Math.sin(state.clock.elapsedTime * 0.3) * 0.1;
    }
  });

  return (
    <Float speed={2} rotationIntensity={0.2} floatIntensity={0.5}>
      <group ref={groupRef}>
        {/* Main Ticket Body */}
        <RoundedBox args={[4, 2, 0.1]} radius={0.1} smoothness={4}>
          <meshStandardMaterial color="#E63946" metalness={0.1} roughness={0.3} />
        </RoundedBox>

        {/* Ticket Stub Line */}
        <mesh position={[1.2, 0, 0.06]}>
          <planeGeometry args={[0.02, 1.8]} />
          <meshBasicMaterial color="#ffffff" opacity={0.5} transparent />
        </mesh>

        {/* Perforated Line Dots */}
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
        >
          tazaker
        </Text>

        {/* Event Text */}
        <Text
          position={[-0.5, -0.1, 0.06]}
          fontSize={0.15}
          color="#ffffffcc"
          anchorX="center"
          anchorY="middle"
        >
          YOUR TICKET TO
        </Text>
        <Text
          position={[-0.5, -0.35, 0.06]}
          fontSize={0.18}
          color="#ffffff"
          anchorX="center"
          anchorY="middle"
        >
          UNFORGETTABLE EVENTS
        </Text>

        {/* Barcode representation */}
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
      >
        <ambientLight intensity={0.5} />
        <directionalLight position={[5, 5, 5]} intensity={1} />
        <pointLight position={[-5, -5, -5]} intensity={0.5} color="#E63946" />
        <TicketMesh />
      </Canvas>
    </div>
  );
};
