import { Suspense, useLayoutEffect, useMemo, useRef } from "react";
import { Canvas, useFrame } from "@react-three/fiber";
import { ContactShadows, Sparkles } from "@react-three/drei";
import { useReducedMotion } from "framer-motion";
import * as THREE from "three";
import "./CampusWorldHero.css";

type Vec3 = [number, number, number];

function BuildingWindows({ positions }: { positions: Vec3[] }) {
  const windows = useRef<THREE.InstancedMesh>(null);

  useLayoutEffect(() => {
    if (!windows.current) return;

    const transform = new THREE.Object3D();
    positions.forEach((position, index) => {
      transform.position.set(...position);
      transform.updateMatrix();
      windows.current?.setMatrixAt(index, transform.matrix);
    });
    windows.current.instanceMatrix.needsUpdate = true;
    windows.current.computeBoundingSphere();
  }, [positions]);

  return (
    <instancedMesh
      ref={windows}
      args={[undefined, undefined, positions.length]}
      frustumCulled={false}
    >
      <boxGeometry args={[0.22, 0.34, 0.025]} />
      <meshStandardMaterial
        color="#ffd89b"
        emissive="#f4a75a"
        emissiveIntensity={0.45}
        roughness={0.3}
      />
    </instancedMesh>
  );
}

function CampusBuilding({
  position,
  size,
  color = "#b8b6c8",
  curved = false,
}: {
  position: Vec3;
  size: Vec3;
  color?: string;
  curved?: boolean;
}) {
  const [w, h, d] = size;
  const windowPositions = useMemo(() => {
    const rows = Math.max(2, Math.floor(h / 0.85));
    const columns = Math.max(3, Math.floor(w / 0.85));
    return Array.from({ length: rows * columns }, (_, index) => {
      const row = Math.floor(index / columns);
      const column = index % columns;
      return [
        -w * 0.4 + (column * w * 0.8) / (columns - 1),
        -h * 0.36 + (row * h * 0.72) / (rows - 1),
        d / 2 + 0.035,
      ] as Vec3;
    });
  }, [d, h, w]);

  return (
    <group position={position}>
      <mesh castShadow receiveShadow>
        {curved ? (
          <cylinderGeometry args={[w * 0.68, w * 0.68, h, 32, 1, false, 0, Math.PI]} />
        ) : (
          <boxGeometry args={[w, h, d]} />
        )}
        <meshStandardMaterial color={color} roughness={0.72} />
      </mesh>
      <mesh position={[0, h * 0.08, d / 2 + 0.012]}>
        <boxGeometry args={[w * 0.88, h * 0.82, 0.025]} />
        <meshStandardMaterial color="#554b65" roughness={0.38} metalness={0.08} />
      </mesh>
      <BuildingWindows positions={windowPositions} />
      <mesh position={[0, h / 2 + 0.09, 0]}>
        <boxGeometry args={[w + 0.12, 0.18, d + 0.12]} />
        <meshStandardMaterial color="#77768e" />
      </mesh>
    </group>
  );
}

function Tree({ position, scale = 1 }: { position: Vec3; scale?: number }) {
  const leaves = useRef<THREE.Group>(null);
  useFrame(({ clock }) => {
    if (leaves.current) leaves.current.rotation.z = Math.sin(clock.elapsedTime * 1.1 + position[0]) * 0.035;
  });
  return (
    <group position={position} scale={scale}>
      <mesh position={[0, 0.85, 0]} castShadow>
        <cylinderGeometry args={[0.12, 0.2, 1.7, 8]} />
        <meshStandardMaterial color="#60402f" />
      </mesh>
      <group ref={leaves} position={[0, 1.8, 0]}>
        <mesh castShadow>
          <icosahedronGeometry args={[0.9, 1]} />
          <meshStandardMaterial color="#28634e" roughness={0.9} />
        </mesh>
        <mesh position={[0.45, 0.35, 0.12]} castShadow>
          <icosahedronGeometry args={[0.58, 1]} />
          <meshStandardMaterial color="#34795b" roughness={0.9} />
        </mesh>
        <mesh position={[-0.42, 0.25, -0.1]} castShadow>
          <icosahedronGeometry args={[0.62, 1]} />
          <meshStandardMaterial color="#245641" roughness={0.9} />
        </mesh>
      </group>
    </group>
  );
}

function FallingLeaves() {
  const leavesRef = useRef<THREE.InstancedMesh>(null);
  const transform = useMemo(() => new THREE.Object3D(), []);
  const leaves = useMemo(
    () =>
      Array.from({ length: 14 }, (_, index) => ({
        x: ((index * 17) % 19) - 9,
        z: ((index * 11) % 15) - 7,
        phase: (index * 0.73) % 5,
        speed: 0.28 + (index % 4) * 0.07,
        sway: index * 0.61,
        scale: 0.7 + (index % 3) * 0.18,
      })),
    []
  );

  useFrame(({ clock }) => {
    if (!leavesRef.current) return;
    const time = clock.elapsedTime;
    leaves.forEach((leaf, index) => {
      const fall = (time * leaf.speed + leaf.phase) % 5.2;
      transform.position.set(
        leaf.x + Math.sin(time * 0.7 + leaf.sway) * 0.7,
        5.2 - fall,
        leaf.z + Math.cos(time * 0.5 + leaf.sway) * 0.35
      );
      transform.rotation.set(
        Math.sin(time * 1.2 + leaf.sway) * 0.45,
        time * 0.7 + leaf.sway,
        Math.cos(time + leaf.sway) * 0.55
      );
      transform.scale.setScalar(leaf.scale);
      transform.updateMatrix();
      leavesRef.current?.setMatrixAt(index, transform.matrix);
    });
    leavesRef.current.instanceMatrix.needsUpdate = true;
  });

  return (
    <instancedMesh
      ref={leavesRef}
      args={[undefined, undefined, leaves.length]}
      frustumCulled={false}
    >
      <planeGeometry args={[0.16, 0.09]} />
      <meshStandardMaterial
        color="#d59a5f"
        emissive="#79431f"
        emissiveIntensity={0.12}
        side={THREE.DoubleSide}
        roughness={0.9}
      />
    </instancedMesh>
  );
}

function Pavilion() {
  return (
    <group position={[0, 0, -3.4]}>
      <mesh position={[0, 0.06, 1.35]} receiveShadow>
        <boxGeometry args={[2.45, 0.12, 0.58]} />
        <meshStandardMaterial color="#ddd6d1" />
      </mesh>
      <mesh position={[0, 0.12, 0]} receiveShadow>
        <boxGeometry args={[3.1, 0.24, 2.35]} />
        <meshStandardMaterial color="#eee9e7" />
      </mesh>
      {[[-1.2, 0.95, -0.8], [1.2, 0.95, -0.8], [-1.2, 0.95, 0.8], [1.2, 0.95, 0.8]].map((p, i) => (
        <mesh key={i} position={p as Vec3} castShadow>
          <cylinderGeometry args={[0.09, 0.11, 1.65, 12]} />
          <meshStandardMaterial color="#f3efec" />
        </mesh>
      ))}
      <mesh position={[0, 1.82, 0]} castShadow>
        <boxGeometry args={[3.25, 0.22, 2.5]} />
        <meshStandardMaterial color="#fff9f0" />
      </mesh>
      <mesh position={[0, 2.25, 0]} castShadow>
        <cylinderGeometry args={[0.72, 0.98, 0.72, 8]} />
        <meshStandardMaterial color="#f7f2ec" />
      </mesh>
      <mesh position={[0, 2.78, 0]}>
        <coneGeometry args={[0.72, 0.42, 8]} />
        <meshStandardMaterial color="#fffaf3" />
      </mesh>
    </group>
  );
}

function CampusEnvironment() {
  return (
    <>
      <color attach="background" args={["#160c2c"]} />
      <fog attach="fog" args={["#24113f", 23, 48]} />
      <ambientLight intensity={1.15} />
      <hemisphereLight args={["#f5d8ff", "#273c35", 1.25]} />
      <directionalLight
        position={[-7, 12, 7]}
        intensity={2}
        color="#ffd1a4"
        castShadow
        shadow-mapSize-width={1024}
        shadow-mapSize-height={1024}
        shadow-camera-far={36}
        shadow-bias={-0.0002}
      />
      <pointLight position={[2, 5, 1]} intensity={14} color="#b66cff" distance={22} />
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.08, 0]} receiveShadow>
        <planeGeometry args={[60, 60]} />
        <meshStandardMaterial color="#31563f" roughness={1} />
      </mesh>

      {/* Main campus blocks, inspired by the uploaded NHCE photograph. */}
      <CampusBuilding position={[-8, 2.1, -8]} size={[8, 4.2, 2.1]} color="#c8c7cf" />
      <CampusBuilding position={[0, 2.6, -10]} size={[7.2, 5.2, 2.2]} color="#d2ced0" />
      <CampusBuilding position={[8.2, 3.1, -7.5]} size={[6.3, 6.2, 2.5]} color="#b8b8c7" curved />
      <CampusBuilding position={[-10, 1.8, -2]} size={[4.4, 3.6, 2]} color="#bfc3cb" />

      {/* Curving central walkway and landscaped beds. */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.025, 2]}>
        <planeGeometry args={[4.3, 22]} />
        <meshStandardMaterial color="#b99a91" roughness={0.92} />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.012, 2]}>
        <planeGeometry args={[0.12, 22]} />
        <meshStandardMaterial color="#f4c58f" emissive="#d98d5a" emissiveIntensity={0.2} />
      </mesh>
      {[-1, 1].map((side) => (
        <mesh
          key={side}
          rotation={[-Math.PI / 2, 0, 0]}
          position={[side * 2.2, -0.015, 2]}
        >
          <planeGeometry args={[0.12, 22]} />
          <meshStandardMaterial color="#e0b789" roughness={0.88} />
        </mesh>
      ))}
      <Pavilion />

      {[
        [-8, 0, 4], [-6.5, 0, -1], [-8.5, 0, -5], [7, 0, 4],
        [9, 0, 0], [7.5, 0, -3], [-11, 0, -8], [11, 0, -8],
        [-4.5, 0, -7], [4.5, 0, -7],
      ].map((p, i) => <Tree key={i} position={p as Vec3} scale={0.75 + (i % 3) * 0.15} />)}

      {[
        [-3.1, 0.22, 1.5], [-3.4, 0.2, 2.5], [-3.1, 0.24, 3.5],
        [3.1, 0.22, 1.5], [3.4, 0.2, 2.5], [3.1, 0.24, 3.5],
        [-5.4, 0.2, -1.5], [5.4, 0.2, -1.5],
      ].map((position, index) => (
        <mesh
          key={`garden-${index}`}
          position={position as Vec3}
          scale={[0.62, 0.34 + (index % 2) * 0.08, 0.42]}
          castShadow
        >
          <icosahedronGeometry args={[0.72, 1]} />
          <meshStandardMaterial color={index % 2 ? "#34795b" : "#28634e"} roughness={0.92} />
        </mesh>
      ))}

      {[-4, 0, 4].flatMap((z) =>
        [-1, 1].map((side) => (
          <group key={`lamp-${side}-${z}`} position={[side * 2.65, 0, z]}>
          <mesh position={[0, 0.48, 0]}>
            <cylinderGeometry args={[0.045, 0.06, 0.9, 8]} />
            <meshStandardMaterial color="#37324a" />
          </mesh>
          <pointLight position={[0, 0.95, 0]} intensity={2.1} distance={3.5} color="#ffc88e" />
          <mesh position={[0, 0.95, 0]}>
            <sphereGeometry args={[0.11, 12, 12]} />
            <meshStandardMaterial color="#ffe0a8" emissive="#ffb45b" emissiveIntensity={2} />
          </mesh>
        </group>
        ))
      )}
      <FallingLeaves />
      <Sparkles count={42} scale={[20, 6, 18]} size={1.5} speed={0.18} color="#e7baff" opacity={0.55} />
    </>
  );
}

function SheruCharacter() {
  const root = useRef<THREE.Group>(null);
  const leftLeg = useRef<THREE.Group>(null);
  const rightLeg = useRef<THREE.Group>(null);
  const leftArm = useRef<THREE.Group>(null);
  const rightArm = useRef<THREE.Group>(null);
  const tail = useRef<THREE.Group>(null);
  const mane = useRef<THREE.Mesh>(null);

  const route = useMemo(
    () =>
      new THREE.CatmullRomCurve3(
        [
          [-1.4, 0, 6.5],
          [-1.4, 0, 8],
          [1.4, 0, 8],
          [1.75, 0, 5],
          [1.55, 0, 1.8],
          [0.9, 0, -0.4],
          [-0.9, 0, -0.4],
          [-1.55, 0, 1.8],
          [-1.75, 0, 5],
        ].map(([x, y, z]) => new THREE.Vector3(x, y, z)),
        true,
        "centripetal"
      ),
    []
  );

  useFrame(({ clock, size }, delta) => {
    if (!root.current) return;
    const time = clock.elapsedTime;
    const mobileView = size.width < 680;
    const horizontalScale = mobileView ? 0.68 : 1;
    const progress = (time * 0.027) % 1;
    const position = route.getPointAt(progress);
    const tangent = route.getTangentAt(progress);
    const stride = time * 7.2;
    root.current.position.set(
      position.x * horizontalScale,
      Math.abs(Math.sin(stride * 2)) * 0.012,
      position.z
    );

    const targetRotation = Math.atan2(tangent.x * horizontalScale, tangent.z);
    const rotationDelta = Math.atan2(
      Math.sin(targetRotation - root.current.rotation.y),
      Math.cos(targetRotation - root.current.rotation.y)
    );
    root.current.rotation.y += rotationDelta * Math.min(1, delta * 5);
    root.current.scale.setScalar(mobileView ? 1.02 : 0.9);

    if (leftLeg.current) leftLeg.current.rotation.x = Math.sin(stride) * 0.42;
    if (rightLeg.current) rightLeg.current.rotation.x = Math.sin(stride + Math.PI) * 0.42;
    if (leftArm.current) leftArm.current.rotation.x = Math.sin(stride + Math.PI) * 0.24;
    if (rightArm.current) rightArm.current.rotation.x = Math.sin(stride) * 0.24;
    if (tail.current) {
      tail.current.rotation.x = Math.sin(time * 2.4) * 0.2;
      tail.current.rotation.z = Math.sin(time * 1.8) * 0.28;
    }
    if (mane.current) mane.current.rotation.z = Math.sin(time * 3.5) * 0.018;
  });

  return (
    <group ref={root} position={[-1.4, 0, 6.5]} scale={0.9}>
      {/* Tail */}
      <group ref={tail} position={[0, 1.1, -0.48]}>
        <mesh position={[0, 0.02, -0.42]} rotation={[0.8, 0, 0]}>
          <capsuleGeometry args={[0.075, 0.78, 4, 8]} />
          <meshStandardMaterial color="#c87932" />
        </mesh>
        <mesh position={[0, 0.02, -0.85]}>
          <dodecahedronGeometry args={[0.2, 1]} />
          <meshStandardMaterial color="#74402e" />
        </mesh>
      </group>

      {/* Legs and sneakers */}
      <group ref={leftLeg} position={[-0.19, 0.56, 0]}>
        <mesh position={[0, -0.2, 0]}>
          <capsuleGeometry args={[0.12, 0.42, 4, 10]} />
          <meshStandardMaterial color="#28263a" />
        </mesh>
        <mesh position={[0, -0.24, 0.13]}>
          <boxGeometry args={[0.25, 0.18, 0.07]} />
          <meshStandardMaterial color="#39354c" />
        </mesh>
        <mesh position={[0, -0.18, 0.17]}>
          <boxGeometry args={[0.24, 0.055, 0.035]} />
          <meshStandardMaterial color="#696078" />
        </mesh>
        <mesh position={[0, -0.49, 0.12]}>
          <boxGeometry args={[0.29, 0.15, 0.43]} />
          <meshStandardMaterial color="#eee8f8" />
        </mesh>
        <mesh position={[0, -0.55, 0.14]}>
          <boxGeometry args={[0.3, 0.07, 0.28]} />
          <meshStandardMaterial color="#8b4de0" />
        </mesh>
        {[-0.04, 0, 0.04].map((offset) => (
          <mesh key={offset} position={[0, -0.452, 0.24 + offset]}>
            <boxGeometry args={[0.13, 0.018, 0.018]} />
            <meshStandardMaterial color="#777185" />
          </mesh>
        ))}
      </group>
      <group ref={rightLeg} position={[0.19, 0.56, 0]}>
        <mesh position={[0, -0.2, 0]}>
          <capsuleGeometry args={[0.12, 0.42, 4, 10]} />
          <meshStandardMaterial color="#28263a" />
        </mesh>
        <mesh position={[0, -0.24, 0.13]}>
          <boxGeometry args={[0.25, 0.18, 0.07]} />
          <meshStandardMaterial color="#39354c" />
        </mesh>
        <mesh position={[0, -0.18, 0.17]}>
          <boxGeometry args={[0.24, 0.055, 0.035]} />
          <meshStandardMaterial color="#696078" />
        </mesh>
        <mesh position={[0, -0.49, 0.12]}>
          <boxGeometry args={[0.29, 0.15, 0.43]} />
          <meshStandardMaterial color="#eee8f8" />
        </mesh>
        <mesh position={[0, -0.55, 0.14]}>
          <boxGeometry args={[0.3, 0.07, 0.28]} />
          <meshStandardMaterial color="#8b4de0" />
        </mesh>
        {[-0.04, 0, 0.04].map((offset) => (
          <mesh key={offset} position={[0, -0.452, 0.24 + offset]}>
            <boxGeometry args={[0.13, 0.018, 0.018]} />
            <meshStandardMaterial color="#777185" />
          </mesh>
        ))}
      </group>

      {/* Body and hoodie */}
      <mesh position={[0, 1.12, 0]} castShadow>
        <capsuleGeometry args={[0.39, 0.65, 6, 12]} />
        <meshStandardMaterial color="#7134b5" roughness={0.82} />
      </mesh>
      <mesh position={[0, 0.91, 0.29]}>
        <boxGeometry args={[0.42, 0.18, 0.12]} />
        <meshStandardMaterial color="#582795" roughness={0.85} />
      </mesh>
      {[-0.07, 0.07].map((x) => (
        <mesh key={`drawstring-${x}`} position={[x, 1.27, 0.37]}>
          <cylinderGeometry args={[0.012, 0.012, 0.21, 6]} />
          <meshStandardMaterial color="#e5c7ff" />
        </mesh>
      ))}
      <mesh position={[0, 1.17, 0.37]}>
        <circleGeometry args={[0.075, 20]} />
        <meshStandardMaterial color="#e5c7ff" emissive="#a954ef" emissiveIntensity={0.25} />
      </mesh>

      {/* Backpack */}
      <mesh position={[0, 1.28, -0.38]} castShadow>
        <boxGeometry args={[0.55, 0.68, 0.22]} />
        <meshStandardMaterial color="#29243e" roughness={0.85} />
      </mesh>
      <mesh position={[0, 1.06, -0.5]}>
        <boxGeometry args={[0.39, 0.23, 0.07]} />
        <meshStandardMaterial color="#45395d" roughness={0.9} />
      </mesh>
      {[-0.27, 0.27].map((x) => (
        <mesh
          key={`strap-${x}`}
          position={[x, 1.33, 0.265]}
          rotation={[0, 0, x < 0 ? -0.16 : 0.16]}
        >
          <boxGeometry args={[0.075, 0.48, 0.035]} />
          <meshStandardMaterial color="#403653" roughness={0.85} />
        </mesh>
      ))}

      {/* Arms */}
      <group ref={leftArm} position={[-0.43, 1.42, 0]}>
        <mesh rotation={[0, 0, -0.22]} position={[-0.04, -0.25, 0]}>
          <capsuleGeometry args={[0.12, 0.43, 4, 10]} />
          <meshStandardMaterial color="#d98b43" />
        </mesh>
        <mesh position={[-0.04, -0.51, 0.02]}>
          <sphereGeometry args={[0.14, 12, 12]} />
          <meshStandardMaterial color="#e6a45b" />
        </mesh>
      </group>
      <group ref={rightArm} position={[0.43, 1.42, 0]}>
        <mesh rotation={[0, 0, 0.22]} position={[0.04, -0.25, 0]}>
          <capsuleGeometry args={[0.12, 0.43, 4, 10]} />
          <meshStandardMaterial color="#d98b43" />
        </mesh>
        <mesh position={[0.04, -0.51, 0.02]}>
          <sphereGeometry args={[0.14, 12, 12]} />
          <meshStandardMaterial color="#e6a45b" />
        </mesh>
      </group>

      {/* Mane and lion head */}
      <mesh ref={mane} position={[0, 2.05, 0]} castShadow>
        <dodecahedronGeometry args={[0.66, 1]} />
        <meshStandardMaterial color="#8b4727" roughness={0.95} />
      </mesh>
      {Array.from({ length: 14 }, (_, index) => {
        const angle = (index / 14) * Math.PI * 2;
        return (
          <mesh
            key={`mane-tuft-${index}`}
            position={[
              Math.cos(angle) * 0.48,
              2.05 + Math.sin(angle) * 0.48,
              0.1,
            ]}
            scale={[0.24, 0.26, 0.2]}
          >
            <sphereGeometry args={[0.28, 10, 8]} />
            <meshStandardMaterial color={index % 2 ? "#9a512c" : "#7c3d25"} roughness={0.95} />
          </mesh>
        );
      })}
      <mesh position={[0, 2.08, 0.38]} castShadow>
        <sphereGeometry args={[0.43, 24, 20]} />
        <meshStandardMaterial color="#e8a45d" roughness={0.8} />
      </mesh>
      {[-0.2, 0.2].map((x) => (
        <mesh key={`brow-${x}`} position={[x, 2.28, 0.75]} rotation={[0, 0, x < 0 ? 0.12 : -0.12]}>
          <capsuleGeometry args={[0.027, 0.13, 4, 8]} />
          <meshStandardMaterial color="#70402e" />
        </mesh>
      ))}
      {/* Muzzle */}
      <mesh position={[0, 1.91, 0.75]}>
        <sphereGeometry args={[0.24, 16, 12]} />
        <meshStandardMaterial color="#f5d3a6" />
      </mesh>
      <mesh position={[0, 2.02, 0.91]}>
        <sphereGeometry args={[0.095, 12, 10]} />
        <meshStandardMaterial color="#39242b" />
      </mesh>
      {/* Eyes */}
      {[-0.17, 0.17].map((x) => (
        <group key={x} position={[x, 2.17, 0.75]}>
          <mesh>
            <sphereGeometry args={[0.075, 12, 12]} />
            <meshStandardMaterial color="#fff5df" />
          </mesh>
          <mesh position={[0, 0, 0.055]}>
            <sphereGeometry args={[0.035, 10, 10]} />
            <meshStandardMaterial color="#241b20" />
          </mesh>
        </group>
      ))}
      {/* Ears */}
      {[-0.43, 0.43].map((x) => (
        <group key={x} position={[x, 2.43, 0.16]}>
          <mesh>
            <sphereGeometry args={[0.16, 12, 12]} />
            <meshStandardMaterial color="#b76a39" />
          </mesh>
          <mesh position={[0, 0, 0.11]} scale={[0.58, 0.58, 0.35]}>
            <sphereGeometry args={[0.14, 10, 10]} />
            <meshStandardMaterial color="#e7a36f" />
          </mesh>
        </group>
      ))}
      {/* Headphones */}
      <mesh position={[0, 2.41, 0.09]} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[0.48, 0.055, 8, 32, Math.PI]} />
        <meshStandardMaterial color="#29243f" metalness={0.45} />
      </mesh>
      {[-0.48, 0.48].map((x) => (
        <mesh key={x} position={[x, 2.14, 0.2]}>
          <sphereGeometry args={[0.13, 12, 12]} />
          <meshStandardMaterial color="#8b4de0" emissive="#6422aa" emissiveIntensity={0.6} />
        </mesh>
      ))}
    </group>
  );
}

function Scene({ reducedMotion }: { reducedMotion: boolean }) {
  const cameraTarget = useRef(new THREE.Vector3(0, 1.6, 0));
  useFrame(({ camera, clock, size }) => {
    const mobileView = size.width < 680;
    const baseZ = mobileView ? 16.5 : 13.8;
    cameraTarget.current.y = mobileView ? 2 : 1.6;

    if (reducedMotion) {
      camera.position.set(0, 5.2, baseZ);
      camera.lookAt(cameraTarget.current);
      return;
    }

    const t = clock.elapsedTime;
    camera.position.x = Math.sin(t * 0.055) * (mobileView ? 0.35 : 0.8);
    camera.position.y = 5.2 + Math.sin(t * 0.12) * 0.12;
    camera.position.z = baseZ + Math.sin(t * 0.07) * 0.45;
    camera.lookAt(cameraTarget.current);
  });

  return (
    <>
      <CampusEnvironment />
      <SheruCharacter />
      {!reducedMotion && (
        <ContactShadows
          position={[0, -0.04, 0]}
          opacity={0.42}
          scale={22}
          blur={2.8}
          far={8}
        />
      )}
    </>
  );
}

export default function CampusWorldHero() {
  const prefersReducedMotion = useReducedMotion();
  const reducedMotion = prefersReducedMotion ?? false;

  return (
    <section className="campus-world-hero">
      <div className="campus-world-canvas">
        <Canvas
          frameloop={reducedMotion ? "demand" : "always"}
          shadows="percentage"
          camera={{ position: [0, 5.2, 13.8], fov: 43 }}
          dpr={[1, 1.35]}
          gl={{ antialias: true, alpha: false, powerPreference: "low-power" }}
        >
          <Suspense fallback={null}>
            <Scene reducedMotion={reducedMotion} />
          </Suspense>
        </Canvas>
      </div>

      <div className="campus-world-overlay">
        <div className="campus-world-copy">
          <span className="campus-world-eyebrow">✦ YOUR CAMPUS · YOUR UNIVERSE</span>
          <p className="campus-world-greeting">Welcome back 👋</p>
          <h1>
            Welcome to
            <span> CampusIQ</span>
          </h1>
          <p className="campus-world-description">
            Your AI-powered campus companion for academics, attendance,
            career growth and everything in between.
          </p>
          <div className="campus-world-status">
            <span className="campus-world-live-dot" />
            Sheru Bhai is exploring the campus
          </div>
        </div>
        <div className="campus-world-label">
          <strong>NHCE</strong>
          <span>BENGALURU · CAMPUS WORLD</span>
        </div>
      </div>
    </section>
  );
}
