import { useRef, useState } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { ContactShadows, Environment, Html, RoundedBox } from '@react-three/drei';
import * as THREE from 'three';
import { ARCHITECTURE_TIERS, type ArchitectureTier } from './atlasData';

// Pulsing LED with glow point-light
function StatusLED({
  position,
  color,
  active,
}: {
  position: [number, number, number];
  color: string;
  active: boolean;
}) {
  const matRef = useRef<THREE.MeshStandardMaterial>(null);
  const lightRef = useRef<THREE.PointLight>(null);
  const t = useRef(0);

  useFrame((_, delta) => {
    t.current += delta;
    const pulse = active ? 0.7 + Math.sin(t.current * 4) * 0.3 : 0.08;
    if (matRef.current) matRef.current.emissiveIntensity = pulse;
    if (lightRef.current) lightRef.current.intensity = active ? pulse * 0.6 : 0;
  });

  return (
    <group position={position}>
      <mesh>
        <sphereGeometry args={[0.028, 16, 16]} />
        <meshStandardMaterial
          ref={matRef}
          color={color}
          emissive={color}
          emissiveIntensity={0.08}
          roughness={0.1}
          metalness={0}
        />
      </mesh>
      <pointLight ref={lightRef} color={color} intensity={0} distance={0.5} decay={2} />
    </group>
  );
}

// Ethernet port cluster (2×2 grid)
function EthernetPorts({ position }: { position: [number, number, number] }) {
  return (
    <group position={position}>
      {[0, 1].map((row) =>
        [0, 1].map((col) => (
          <mesh key={`${row}-${col}`} position={[col * 0.1 - 0.05, row * 0.08 - 0.04, 0]}>
            <boxGeometry args={[0.07, 0.055, 0.03]} />
            <meshStandardMaterial color="#0A0B0D" roughness={0.95} metalness={0} />
          </mesh>
        )),
      )}
    </group>
  );
}

interface ServerBladeProps {
  tier: ArchitectureTier;
  yPos: number;
  isHovered: boolean;
  isSelected: boolean;
  onHover: (id: string | null) => void;
  onSelect: (tier: ArchitectureTier) => void;
}

function ServerBlade({ tier, yPos, isHovered, isSelected, onHover, onSelect }: ServerBladeProps) {
  const groupRef = useRef<THREE.Group>(null);

  useFrame((_, delta) => {
    if (!groupRef.current) return;
    const targetZ = isSelected ? 1.2 : isHovered ? 0.65 : 0;
    groupRef.current.position.z = THREE.MathUtils.lerp(
      groupRef.current.position.z,
      targetZ,
      1 - Math.exp(-10 * delta),
    );
  });

  const ledColor = tier.index === 0 ? '#00C851' : tier.index === 1 ? '#0047FF' : tier.index === 2 ? '#FF4D00' : '#9B59B6';

  return (
    <group position={[0, yPos, 0]}>
      {/* Stationary invisible hit-box — prevents flicker when blade slides */}
      <mesh
        position={[0, 0, 0.3]}
        visible={false}
        onPointerOver={(e) => { e.stopPropagation(); document.body.style.cursor = 'pointer'; onHover(tier.id); }}
        onPointerOut={(e) => { e.stopPropagation(); document.body.style.cursor = 'auto'; onHover(null); }}
        onClick={(e) => { e.stopPropagation(); onSelect(tier); }}
      >
        <boxGeometry args={[3.6, 0.65, 2.9]} />
      </mesh>

      <group ref={groupRef}>
        {/* Main matte chassis body */}
        <RoundedBox args={[3.42, 0.52, 2.2]} radius={0.025} smoothness={5} castShadow receiveShadow>
          <meshStandardMaterial
            color={isHovered || isSelected ? '#25272D' : '#1C1D21'}
            roughness={0.74}
            metalness={0.22}
          />
        </RoundedBox>

        {/* Rear panel — slightly lighter */}
        <mesh position={[0, 0, -1.09]}>
          <boxGeometry args={[3.3, 0.48, 0.04]} />
          <meshStandardMaterial color="#2C2E34" roughness={0.6} metalness={0.3} />
        </mesh>

        {/* Brushed aluminum front faceplate */}
        <RoundedBox args={[3.32, 0.46, 0.06]} radius={0.012} smoothness={4} position={[0, 0, 1.1]} castShadow>
          <meshStandardMaterial
            color={isHovered || isSelected ? '#DEDAD2' : '#C8C5BC'}
            roughness={0.3}
            metalness={0.62}
            envMapIntensity={1.2}
          />
        </RoundedBox>

        {/* Tier code etched label on faceplate */}
        <mesh position={[-1.3, 0.06, 1.135]}>
          <boxGeometry args={[0.26, 0.12, 0.004]} />
          <meshStandardMaterial color="#A8A5A0" roughness={0.5} metalness={0.4} />
        </mesh>

        {/* Ventilation grille — denser slots */}
        {[-0.72, -0.52, -0.32, -0.12, 0.08, 0.28, 0.48, 0.68].map((x) => (
          <mesh key={x} position={[x, 0.01, 1.13]}>
            <boxGeometry args={[0.13, 0.26, 0.015]} />
            <meshStandardMaterial color="#0C0D10" roughness={0.95} metalness={0.05} />
          </mesh>
        ))}

        {/* Left & right machined pull handles */}
        {[-1, 1].map((side) => (
          <group key={side} position={[side * 1.49, 0, 1.1]}>
            {/* Handle bar */}
            <mesh>
              <boxGeometry args={[0.055, 0.32, 0.055]} />
              <meshStandardMaterial color="#383B42" roughness={0.35} metalness={0.75} />
            </mesh>
            {/* Handle top/bottom connecting bolts */}
            {[-0.16, 0.16].map((yo) => (
              <mesh key={yo} position={[0, yo, -0.02]}>
                <cylinderGeometry args={[0.016, 0.016, 0.03, 8]} />
                <meshStandardMaterial color="#55585F" roughness={0.3} metalness={0.9} />
              </mesh>
            ))}
          </group>
        ))}

        {/* Ethernet ports */}
        <EthernetPorts position={[-0.9, 0, 1.13]} />

        {/* Primary activity LED */}
        <StatusLED position={[1.22, 0.1, 1.135]} color={ledColor} active={isHovered || isSelected} />

        {/* Secondary HDD activity LED (always amber) */}
        <StatusLED position={[1.08, 0.1, 1.135]} color="#FFB300" active={isHovered || isSelected} />

        {/* Power LED (always green dim) */}
        <StatusLED position={[1.35, 0.1, 1.135]} color="#00C851" active={true} />

        {/* HUD Callout */}
        {isHovered && !isSelected && (
          <Html
            position={[0, tier.index === 0 ? -0.4 : tier.index === 3 ? 0.4 : 0, 1.6]}
            center
            distanceFactor={8}
            zIndexRange={[20, 0]}
            style={{ pointerEvents: 'none' }}
          >
            <div className="atlas-hud-callout">
              <div className="atlas-hud-header">
                <span className="atlas-hud-code">{tier.code}</span>
                <span className="atlas-hud-capacity">{tier.capacityLabel}</span>
              </div>
              <div className="atlas-hud-title">{tier.name}</div>
              <div className="atlas-hud-stack">
                {tier.coreStack.map((item) => (
                  <span key={item} className="atlas-hud-chip">{item}</span>
                ))}
              </div>
              <div className="atlas-hud-metrics">
                <span>{tier.rpsLabel}</span>
                <span>{tier.latencyLabel}</span>
              </div>
              <div className="atlas-hud-cta">Click to open blueprint →</div>
            </div>
          </Html>
        )}
      </group>
    </group>
  );
}

function RackUnit({ y }: { y: number }) {
  return (
    <group position={[0, y, 0]}>
      {/* Rail mounting ears */}
      {[-1, 1].map((side) => (
        <group key={side} position={[side * 1.76, 0, 0]}>
          <mesh>
            <boxGeometry args={[0.045, 0.04, 0.3]} />
            <meshStandardMaterial color="#3C3E45" roughness={0.4} metalness={0.7} />
          </mesh>
          {/* Mounting hole */}
          <mesh position={[0, 0, 0.08]}>
            <cylinderGeometry args={[0.012, 0.012, 0.055, 8]} />
            <meshStandardMaterial color="#1A1B1E" roughness={0.9} metalness={0.1} />
          </mesh>
        </group>
      ))}
    </group>
  );
}

function RackEnclosure() {
  const rackUnits = Array.from({ length: 8 }, (_, i) => -1.4 + i * 0.4);
  return (
    <group>
      {/* Left & right vertical frame posts */}
      {[-1.84, 1.84].map((x) => (
        <mesh key={x} position={[x, 0, 0]} castShadow receiveShadow>
          <boxGeometry args={[0.12, 3.6, 2.4]} />
          <meshStandardMaterial color="#252729" roughness={0.4} metalness={0.7} />
        </mesh>
      ))}
      {/* Top plate */}
      <mesh position={[0, 1.78, 0]} castShadow receiveShadow>
        <boxGeometry args={[3.84, 0.14, 2.4]} />
        <meshStandardMaterial color="#1D1E22" roughness={0.65} metalness={0.45} />
      </mesh>
      {/* Bottom plate */}
      <mesh position={[0, -1.78, 0]} castShadow receiveShadow>
        <boxGeometry args={[3.84, 0.14, 2.4]} />
        <meshStandardMaterial color="#1D1E22" roughness={0.65} metalness={0.45} />
      </mesh>
      {/* Rear back panel */}
      <mesh position={[0, 0, -1.2]} receiveShadow>
        <boxGeometry args={[3.84, 3.6, 0.04]} />
        <meshStandardMaterial color="#161719" roughness={0.8} metalness={0.3} />
      </mesh>
      {/* Cable management bar at rear */}
      <mesh position={[0, 0, -1.1]}>
        <boxGeometry args={[3.6, 0.045, 0.1]} />
        <meshStandardMaterial color="#2A2C30" roughness={0.5} metalness={0.6} />
      </mesh>
      {/* Rail mounting units */}
      {rackUnits.map((y) => <RackUnit key={y} y={y} />)}
      {/* Top ventilation mesh — sits above the top plate, no overlap */}
      <mesh position={[0, 1.86, -0.2]}>
        <boxGeometry args={[3.5, 0.015, 1.6]} />
        <meshStandardMaterial color="#111214" roughness={0.95} metalness={0.1} transparent opacity={0.85} />
      </mesh>
    </group>
  );
}

function Floor() {
  return (
    <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -1.86, 0]} receiveShadow>
      <planeGeometry args={[18, 14]} />
      <meshStandardMaterial color="#EDECEA" roughness={0.95} metalness={0} />
    </mesh>
  );
}

function CameraRig({ selectedTier }: { selectedTier: ArchitectureTier | null }) {
  const { camera, pointer } = useThree();
  const targetPos = useRef(new THREE.Vector3(2.4, 0.9, 6.5));
  const lookAt = useRef(new THREE.Vector3(0, 0, 0));

  useFrame((_, delta) => {
    if (selectedTier) {
      const yo = 1.05 - selectedTier.index * 0.7;
      targetPos.current.set(0.3, yo + 0.1, 3.2);
      lookAt.current.set(0, yo, 0.8);
    } else {
      targetPos.current.set(2.1 + pointer.x * 0.6, 0.8 + pointer.y * 0.4, 6.5);
      lookAt.current.set(0, 0, 0);
    }
    const damp = 1 - Math.exp(-4.5 * delta);
    camera.position.lerp(targetPos.current, damp);
    camera.lookAt(lookAt.current);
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
    window.setTimeout(() => onSelectTier(tier), 540);
  };

  return (
    <div className="atlas-hero-canvas">
      <Canvas
        shadows="soft"
        dpr={[1, 2]}
        camera={{ position: [2.1, 0.8, 6.5], fov: 34 }}
        gl={{ antialias: true, toneMapping: THREE.ACESFilmicToneMapping, toneMappingExposure: 1.1 }}
      >
        <color attach="background" args={['#F4F3EF']} />
        <fog attach="fog" args={['#F4F3EF', 11, 24]} />

        {/* Primary key light from upper-left */}
        <directionalLight
          position={[6, 9, 7]}
          intensity={1.5}
          castShadow
          shadow-mapSize={[2048, 2048]}
          shadow-bias={-0.0003}
          shadow-camera-far={20}
          shadow-camera-left={-6}
          shadow-camera-right={6}
          shadow-camera-top={6}
          shadow-camera-bottom={-6}
        />
        {/* Cool fill light from right */}
        <directionalLight position={[-5, 1, -3]} intensity={0.5} color="#D0D8F0" />
        {/* Warm bounce from below */}
        <pointLight position={[0, -2, 2]} intensity={0.4} color="#F5EDD8" distance={8} decay={2} />
        {/* Ambient */}
        <ambientLight intensity={0.55} />
        <Environment preset="studio" environmentIntensity={0.4} />

        <CameraRig selectedTier={selectedTier} />

        <group position={[0, 0, 0]}>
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

        <Floor />
        <ContactShadows
          position={[0, -1.84, 0]}
          opacity={0.4}
          scale={14}
          blur={2.8}
          far={4.5}
          color="#141518"
        />
      </Canvas>
    </div>
  );
}
