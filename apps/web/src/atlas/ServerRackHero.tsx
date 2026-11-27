import { useRef, useState } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { ContactShadows, Environment, Html, RoundedBox } from '@react-three/drei';
import * as THREE from 'three';
import { ARCHITECTURE_TIERS, type ArchitectureTier } from './atlasData';

interface ServerBladeProps {
  tier: ArchitectureTier;
  yPos: number;
  isHovered: boolean;
  isSelected: boolean;
  onHover: (id: string | null) => void;
  onSelect: (tier: ArchitectureTier) => void;
}

function ServerBlade({
  tier,
  yPos,
  isHovered,
  isSelected,
  onHover,
  onSelect,
}: ServerBladeProps) {
  const groupRef = useRef<THREE.Group>(null);
  const ledRef = useRef<THREE.MeshStandardMaterial>(null);

  useFrame((_, delta) => {
    if (!groupRef.current) return;
    const targetZ = isSelected ? 1.15 : isHovered ? 0.58 : 0;
    groupRef.current.position.z = THREE.MathUtils.lerp(
      groupRef.current.position.z,
      targetZ,
      1 - Math.exp(-10 * delta),
    );

    if (ledRef.current) {
      const targetIntensity = isHovered || isSelected ? 2.4 : 0.25;
      ledRef.current.emissiveIntensity = THREE.MathUtils.lerp(
        ledRef.current.emissiveIntensity,
        targetIntensity,
        1 - Math.exp(-12 * delta),
      );
    }
  });

  return (
    <group position={[0, yPos, 0]}>
      {/* Stationary invisible hit-box prevents hover flicker when blade slides forward */}
      <mesh
        position={[0, 0, 0.3]}
        visible={false}
        onPointerOver={(e) => {
          e.stopPropagation();
          document.body.style.cursor = 'pointer';
          onHover(tier.id);
        }}
        onPointerOut={(e) => {
          e.stopPropagation();
          document.body.style.cursor = 'auto';
          onHover(null);
        }}
        onClick={(e) => {
          e.stopPropagation();
          onSelect(tier);
        }}
      >
        <boxGeometry args={[3.5, 0.62, 2.8]} />
      </mesh>

      <group ref={groupRef}>
      {/* Main Matte Chassis */}
      <RoundedBox args={[3.4, 0.52, 2.2]} radius={0.03} smoothness={4} castShadow receiveShadow>
        <meshStandardMaterial
          color={isHovered || isSelected ? '#23252A' : '#1A1B1E'}
          roughness={0.72}
          metalness={0.18}
        />
      </RoundedBox>

      {/* Anodized Aluminum Front Faceplate */}
      <RoundedBox
        args={[3.32, 0.44, 0.08]}
        radius={0.015}
        smoothness={3}
        position={[0, 0, 1.09]}
        castShadow
      >
        <meshStandardMaterial
          color={isHovered || isSelected ? '#D8D6CE' : '#C6C3BA'}
          roughness={0.38}
          metalness={0.55}
        />
      </RoundedBox>

      {/* Left & Right Mechanical Pull Handles */}
      <mesh position={[-1.48, 0, 1.17]} castShadow>
        <boxGeometry args={[0.06, 0.28, 0.1]} />
        <meshStandardMaterial color="#3A3C42" roughness={0.4} metalness={0.7} />
      </mesh>
      <mesh position={[1.48, 0, 1.17]} castShadow>
        <boxGeometry args={[0.06, 0.28, 0.1]} />
        <meshStandardMaterial color="#3A3C42" roughness={0.4} metalness={0.7} />
      </mesh>

      {/* Ventilation Grille Slots */}
      {[-0.8, -0.55, -0.3, -0.05, 0.2, 0.45].map((xOffset) => (
        <mesh key={xOffset} position={[xOffset, 0, 1.135]}>
          <boxGeometry args={[0.16, 0.22, 0.02]} />
          <meshStandardMaterial color="#141518" roughness={0.9} metalness={0.1} />
        </mesh>
      ))}

      {/* Physical LED Status Indicator (International Signal Orange) */}
      <mesh position={[1.18, 0.08, 1.14]}>
        <sphereGeometry args={[0.032, 16, 16]} />
        <meshStandardMaterial
          ref={ledRef}
          color="#FF4D00"
          emissive="#FF4D00"
          emissiveIntensity={0.25}
          roughness={0.2}
        />
      </mesh>

      {/* Crisp Industrial HUD Callout on Hover */}
      {isHovered && !isSelected && (
        <Html
          position={[1.85, tier.index === 0 ? -0.35 : tier.index === 3 ? 0.35 : 0, 1.15]}
          center
          distanceFactor={8}
          zIndexRange={[20, 0]}
        >
          <div className="atlas-hud-callout">
            <div className="atlas-hud-header">
              <span className="atlas-hud-code">{tier.code}</span>
              <span className="atlas-hud-capacity">{tier.capacityLabel}</span>
            </div>
            <div className="atlas-hud-title">{tier.name}</div>
            <div className="atlas-hud-stack">
              {tier.coreStack.map((item) => (
                <span key={item} className="atlas-hud-chip">
                  {item}
                </span>
              ))}
            </div>
            <div className="atlas-hud-cta">Click to inspect blueprint -&gt;</div>
          </div>
        </Html>
      )}
      </group>
    </group>
  );
}

function RackEnclosure() {
  return (
    <group>
      {/* Left & Right Vertical Brushed Aluminum Frame Posts */}
      <mesh position={[-1.82, 0, 0]} castShadow receiveShadow>
        <boxGeometry args={[0.14, 3.35, 2.35]} />
        <meshStandardMaterial color="#2A2B2F" roughness={0.45} metalness={0.65} />
      </mesh>
      <mesh position={[1.82, 0, 0]} castShadow receiveShadow>
        <boxGeometry args={[0.14, 3.35, 2.35]} />
        <meshStandardMaterial color="#2A2B2F" roughness={0.45} metalness={0.65} />
      </mesh>
      {/* Top & Bottom Structural Plates */}
      <mesh position={[0, 1.62, 0]} castShadow receiveShadow>
        <boxGeometry args={[3.78, 0.12, 2.35]} />
        <meshStandardMaterial color="#1F2024" roughness={0.65} metalness={0.4} />
      </mesh>
      <mesh position={[0, -1.62, 0]} castShadow receiveShadow>
        <boxGeometry args={[3.78, 0.12, 2.35]} />
        <meshStandardMaterial color="#1F2024" roughness={0.65} metalness={0.4} />
      </mesh>
    </group>
  );
}

function CameraRig({
  selectedTier,
}: {
  selectedTier: ArchitectureTier | null;
}) {
  const { camera, pointer } = useThree();
  const targetPos = useRef(new THREE.Vector3(2.4, 0.8, 6.2));
  const lookAtTarget = useRef(new THREE.Vector3(0, 0, 0));

  useFrame((_, delta) => {
    if (selectedTier) {
      const yOffset = 1.05 - selectedTier.index * 0.7;
      targetPos.current.set(0.35, yOffset + 0.15, 3.1);
      lookAtTarget.current.set(0, yOffset, 0.8);
    } else {
      // Heavy, damped cursor parallax
      targetPos.current.set(2.2 + pointer.x * 0.55, 0.7 + pointer.y * 0.35, 6.2);
      lookAtTarget.current.set(0, 0, 0);
    }

    const damp = 1 - Math.exp(-4.5 * delta);
    camera.position.lerp(targetPos.current, damp);
    camera.lookAt(lookAtTarget.current);
  });

  return null;
}

export interface ServerRackHeroProps {
  onSelectTier: (tier: ArchitectureTier) => void;
}

export function ServerRackHero({ onSelectTier }: ServerRackHeroProps) {
  const [hoveredId, setHoveredId] = useState<string | null>(null);
  const [selectedTier, setSelectedTier] = useState<ArchitectureTier | null>(null);

  const handleSelect = (tier: ArchitectureTier) => {
    setSelectedTier(tier);
    window.setTimeout(() => {
      onSelectTier(tier);
    }, 520);
  };

  return (
    <div className="atlas-hero-canvas">
      <Canvas
        shadows
        dpr={[1, 2]}
        camera={{ position: [2.2, 0.7, 6.2], fov: 36 }}
        gl={{ antialias: true, toneMapping: THREE.ACESFilmicToneMapping }}
      >
        <color attach="background" args={['#F4F3EF']} />
        <fog attach="fog" args={['#F4F3EF', 10, 22]} />

        {/* Soft Studio Lighting */}
        <ambientLight intensity={0.65} />
        <directionalLight
          position={[5, 8, 6]}
          intensity={1.35}
          castShadow
          shadow-mapSize={[1024, 1024]}
          shadow-bias={-0.0005}
        />
        <directionalLight position={[-5, 2, -4]} intensity={0.45} color="#E6E9F0" />
        <Environment preset="studio" environmentIntensity={0.35} />

        <CameraRig selectedTier={selectedTier} />

        <group position={[0, 0.05, 0]}>
          <RackEnclosure />
          {ARCHITECTURE_TIERS.map((tier) => (
            <ServerBlade
              key={tier.id}
              tier={tier}
              yPos={1.05 - tier.index * 0.7}
              isHovered={hoveredId === tier.id}
              isSelected={selectedTier?.id === tier.id}
              onHover={setHoveredId}
              onSelect={handleSelect}
            />
          ))}
        </group>

        <ContactShadows
          position={[0, -1.72, 0]}
          opacity={0.35}
          scale={12}
          blur={2.4}
          far={4}
          color="#141518"
        />
      </Canvas>
    </div>
  );
}
