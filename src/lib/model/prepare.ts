import * as THREE from "three";
import { ASSEMBLIES, assemblyForNode, type AssemblyId } from "./components";

/**
 * EXPLODE_UNIT is the distance, in metres, that an assembly with reach 1.0
 * travels.
 *
 * Sized against the measured airframe: the body is 0.089 m tall and 0.255 m
 * long. A reach-1.0 assembly travels 0.26 m - nearly three times the body height
 * - which is what it takes for the shell to clear the avionics stack underneath
 * it rather than hovering just above it. Earlier values (0.105, then 0.16) left
 * the parts still visually touching, which read as a slightly-open aircraft
 * rather than an exploded diagram.
 */
export const EXPLODE_UNIT = 0.26;

/**
 * Stagger order: 0 separates first, 1 last. The exploded view reads as a
 * mechanism coming apart in layers - fasteners and props, then motors, then
 * skins, then the internals - rather than every part drifting at once.
 */
const EXPLODE_DELAY: Record<AssemblyId, number> = {
  "prop-0": 0.0,
  "prop-1": 0.0,
  "prop-2": 0.0,
  "prop-3": 0.0,
  "motor-0": 0.1,
  "motor-1": 0.1,
  "motor-2": 0.1,
  "motor-3": 0.1,
  "shell-upper": 0.2,
  gps: 0.28,
  nose: 0.3,
  internals: 0.38,
  battery: 0.44,
  "shell-lower": 0.5,
  "landing-gear": 0.56,
  gimbal: 0.6,
  "arm-0": 0.66,
  "arm-1": 0.66,
  "arm-2": 0.66,
  "arm-3": 0.66,
  structure: 1,
};

export type PartRecord = {
  node: THREE.Object3D;
  basePosition: THREE.Vector3;
  /** Unit explosion direction in model space. */
  direction: THREE.Vector3;
  /** Total travel distance at full explosion, metres. */
  distance: number;
  delay: number;
  assembly: AssemblyId;
};

/**
 * A propeller, reparented under its own pivot so it can rotate.
 *
 * The GLB has no hierarchy: every part is a root node with its transform baked
 * in world space. That means a prop's hub, dome, grips, screws and two blades
 * are all siblings of the airframe, and rotating any of them individually would
 * rotate it about the *model* origin rather than the motor shaft. Grouping each
 * prop's nodes under a pivot placed on the shaft line is what makes a real
 * rotation possible without touching the asset.
 */
export type PropPivot = {
  /** Rotates about its local Y, which is the motor shaft axis. */
  node: THREE.Group;
  assembly: AssemblyId;
  /** +1 or -1. Adjacent props counter-rotate, as on a real quadcopter. */
  dir: 1 | -1;
};

/**
 * The gimbal's camera head, reparented so it can look around.
 *
 * The camera body sits at (0, -0.0268, 0.0952) and the lens stack runs forward
 * along +Z to z = 0.1206. Grouping the head about the body's own position and
 * yawing about Y / tilting about X is how a three-axis gimbal actually moves.
 * The damper plate, clamp rail and rubber dampers stay with the airframe: they
 * are the mount, not the head.
 */
export type GimbalHead = {
  /** Yaw about Y, tilt about X. Positioned on the camera body. */
  node: THREE.Group;
};

/**
 * One of the forward vision sensors - the drone's "eyes".
 *
 * The asset's eyes are the `Sensor_*` clusters on the nose face, which are a
 * completely separate assembly from the gimbal: they are part of the nose, not
 * the camera. That is why they never moved when only the gimbal was animated.
 * Each side is grouped about its own optical centre so it can turn slightly in
 * its socket, independently of the other.
 */
export type EyePivot = {
  /** Rotates about its own optical centre. */
  node: THREE.Group;
  /** -1 for the left eye, +1 for the right. Used to sign the motion. */
  side: -1 | 1;
};

export type PreparedModel = {
  /** Group we mutate; the loaded scene itself. */
  root: THREE.Group;
  parts: PartRecord[];
  /** The four propellers, ready to be spun. */
  props: PropPivot[];
  /** The camera head, ready to be aimed. Null if the asset lacks one. */
  gimbal: GimbalHead | null;
  /** The two forward sensors. Empty if the asset lacks them. */
  eyes: EyePivot[];
  /** Measured bounding box per assembly, in model space. */
  bounds: Map<AssemblyId, THREE.Box3>;
  /** Measured centre per assembly, in model space. */
  centers: Map<AssemblyId, THREE.Vector3>;
  /** Cloned materials per assembly, for opacity and emphasis. */
  materials: Map<AssemblyId, THREE.Material[]>;
  /** Full airframe bounds. */
  whole: THREE.Box3;
  /** Envelope at full explosion - whole plus every part's travel. */
  exploded: THREE.Box3;
  wholeCenter: THREE.Vector3;
  /** Triangle count, for the loading readout. */
  triangles: number;
};

/** Node-name prefixes that make up the gimbal's moving head. */
const GIMBAL_HEAD_PARTS = [
  "Gimbal_CameraBody",
  "Gimbal_TopChamfer",
  "Gimbal_Fin_",
  "Gimbal_LensBezel",
  "Gimbal_Barrel_",
  "Gimbal_LensElement",
  "Gimbal_LensHood",
  "Gimbal_StatusLED",
  "Gimbal_PortDoor",
  "Gimbal_RollMotor_",
  "Gimbal_RollCap_",
  "Gimbal_RollArm_",
];

/** Yaw pivot in model space - the camera body's own centre. */
const GIMBAL_PIVOT: [number, number, number] = [0, -0.0268, 0.0952];

/**
 * The forward sensor clusters, measured at (+/-0.0202, 0.0128, z 0.1105..0.1195):
 * a 16.4 mm housing, a 14 mm bezel, then a 10.4 mm glass with an 8.4 mm lens in
 * front of it.
 *
 * Each cluster turns as ONE rigid unit about its own measured centre - a ball in
 * a socket. That is the only pivot choice that keeps it looking attached: a
 * pivot on the front face swings the whole cluster out through the nose, and a
 * pivot behind it swings the rear corners out instead. Turning about the centre
 * bounds every point's travel to half the cluster's own size, which is small
 * enough that the housing never leaves its recess.
 */
const EYE_CLUSTER_NAMES: string[][] = [
  [
    "Sensor_Housing_-1",
    "Sensor_Bezel_-1",
    "Sensor_Glass_-1",
    "Sensor_Lens_-1",
  ],
  ["Sensor_Housing_1", "Sensor_Bezel_1", "Sensor_Glass_1", "Sensor_Lens_1"],
];

/**
 * Clone every material once per assembly.
 *
 * The GLB shares 25 materials across all 564 parts, so arm shells and the
 * gimbal body literally reference the same `MTL_Polycarbonate` instance. The
 * camera section needs to ghost the airframe while keeping the gimbal solid,
 * which is impossible with shared materials. Cloning per assembly keeps the
 * texture references intact (no extra VRAM) while giving us independent
 * opacity, emissive and flat-shading control.
 */
function cloneMaterialsPerAssembly(root: THREE.Object3D) {
  const cache = new Map<string, THREE.Material>();
  const byAssembly = new Map<AssemblyId, THREE.Material[]>();

  root.traverse((obj) => {
    if (!(obj instanceof THREE.Mesh)) return;

    let owner: AssemblyId | null = null;
    let cursor: THREE.Object3D | null = obj;
    while (cursor) {
      const tagged = cursor.userData.assembly as AssemblyId | undefined;
      if (tagged) {
        owner = tagged;
        break;
      }
      cursor = cursor.parent;
    }
    if (!owner) return;

    const key = (m: THREE.Material) => `${owner}:${m.uuid}`;
    const resolve = (m: THREE.Material) => {
      const k = key(m);
      let clone = cache.get(k);
      if (!clone) {
        clone = m.clone();
        // Ghosting needs blending; set the flags but keep opacity at 1 so the
        // renderer stays on the fast path until a pose needs it.
        clone.transparent = true;
        clone.opacity = 1;
        cache.set(k, clone);
      }
      return clone;
    };

    if (Array.isArray(obj.material)) {
      obj.material = obj.material.map(resolve);
    } else {
      obj.material = resolve(obj.material);
    }

    const list = byAssembly.get(owner) ?? [];
    const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
    for (const m of mats) if (!list.includes(m)) list.push(m);
    byAssembly.set(owner, list);
  });

  return byAssembly;
}

/**
 * Reparent each node in `members` under a pivot group at `at`, preserving its
 * world transform. Returns the pivot.
 *
 * This is the operation the whole rig depends on: the GLB bakes transforms in
 * world space, so changing what a node rotates *about* means recomputing its
 * local transform relative to a new parent. Doing it this way means nothing
 * moves on screen - only the pivot changes.
 */
function reparentUnderPivot(
  root: THREE.Group,
  members: THREE.Object3D[],
  at: THREE.Vector3,
  name: string,
  assembly: AssemblyId
): THREE.Group {
  const pivot = new THREE.Group();
  pivot.name = name;
  pivot.position.copy(at);
  /**
   * Tag the pivot with its assembly. The material pass runs after reparenting
   * and walks up the tree looking for this tag, so an untagged pivot would leave
   * every node beneath it with no assembly - and therefore with shared, uncloned
   * materials that the opacity pass could never touch.
   */
  pivot.userData.assembly = assembly;
  root.add(pivot);
  pivot.updateMatrixWorld(true);

  const inv = new THREE.Matrix4().copy(pivot.matrixWorld).invert();
  const local = new THREE.Matrix4();

  for (const node of members) {
    node.updateMatrixWorld(true);
    local.multiplyMatrices(inv, node.matrixWorld);
    local.decompose(node.position, node.quaternion, node.scale);
    pivot.add(node);
  }

  return pivot;
}

/** Group each propeller under a pivot on its motor shaft. */
function buildPropPivots(root: THREE.Group): PropPivot[] {
  const pivots: PropPivot[] = [];
  const originals = [...root.children];

  for (let i = 0; i < 4; i++) {
    const prefix = `Prop_${i}_`;
    const members = originals.filter((n) => n.name.startsWith(prefix));
    if (members.length === 0) continue;

    // Every node of one prop shares the shaft's x/z; the hub is canonical.
    const hub = members.find((n) => n.name === `${prefix}Hub`) ?? members[0];

    pivots.push({
      node: reparentUnderPivot(
        root,
        members,
        hub.position.clone(),
        `${prefix}Pivot`,
        `prop-${i}` as AssemblyId
      ),
      assembly: `prop-${i}` as AssemblyId,
      // Diagonally opposite props turn together and neighbours oppose - the
      // arrangement a quadcopter needs to cancel yaw torque.
      dir: i === 0 || i === 3 ? 1 : -1,
    });
  }

  return pivots;
}

/** Group the gimbal's camera head under a pivot on the camera body. */
function buildGimbalHead(root: THREE.Group): GimbalHead | null {
  const members = root.children.filter((n) =>
    GIMBAL_HEAD_PARTS.some((p) => n.name.startsWith(p))
  );
  if (members.length === 0) return null;

  return {
    node: reparentUnderPivot(
      root,
      members,
      new THREE.Vector3(...GIMBAL_PIVOT),
      "GimbalHead",
      "gimbal"
    ),
  };
}

/**
 * Group each forward sensor cluster under its own pivot.
 *
 * The eyes are part of the `nose` assembly, not the gimbal, so no amount of
 * gimbal animation would ever have moved them. Grouping each cluster about its
 * measured optical centre gives them an independent, much smaller range of
 * motion - an eye that turns in its socket rather than a camera that swings.
 */
function buildEyePivots(root: THREE.Group): EyePivot[] {
  const out: EyePivot[] = [];

  for (let i = 0; i < EYE_CLUSTER_NAMES.length; i++) {
    const names = EYE_CLUSTER_NAMES[i];
    const members = root.children.filter((n) => names.includes(n.name));
    if (members.length === 0) continue;

    // The pivot has to sit at the cluster's own centre, or the eye swings its
    // back edge out of the shell when it turns. Measure rather than author.
    root.updateMatrixWorld(true);
    const box = new THREE.Box3();
    for (const m of members) box.expandByObject(m);
    const centre = box.isEmpty()
      ? new THREE.Vector3(members[0].position.x, members[0].position.y, 0.112)
      : box.getCenter(new THREE.Vector3());

    out.push({
      node: reparentUnderPivot(
        root,
        members,
        centre,
        `Eye_${i === 0 ? "L" : "R"}`,
        "nose"
      ),
      side: i === 0 ? -1 : 1,
    });
  }

  return out;
}

/** Tag each root node with its assembly and build the per-part records. */
export function prepareModel(scene: THREE.Group): PreparedModel {
  const root = scene;
  const parts: PartRecord[] = [];
  const bounds = new Map<AssemblyId, THREE.Box3>();
  const triangles = { count: 0 };

  // Tag first: the material pass walks up the tree looking for this tag.
  for (const child of root.children) {
    const id = assemblyForNode(child.name);
    if (id) child.userData.assembly = id;
  }

  root.updateMatrixWorld(true);

  const tmpBox = new THREE.Box3();

  for (const child of root.children) {
    const id = assemblyForNode(child.name);
    if (id) child.userData.assembly = id;

    // Measure every mesh under this node in model space.
    child.traverse((obj) => {
      if (!(obj instanceof THREE.Mesh)) return;
      const geom = obj.geometry;
      if (!geom.boundingBox) geom.computeBoundingBox();
      if (geom.boundingBox) {
        tmpBox.copy(geom.boundingBox).applyMatrix4(obj.matrixWorld);
        const b = bounds.get(id ?? (null as never));
        if (!b) bounds.set(id as AssemblyId, tmpBox.clone());
        else b.union(tmpBox);
      }
      const index = geom.getIndex();
      const pos = geom.getAttribute("position");
      if (index) triangles.count += index.count / 3;
      else if (pos) triangles.count += pos.count / 3;
    });

    if (!id) continue;

    const meta = ASSEMBLIES[id];
    const delay = EXPLODE_DELAY[id] ?? 1;
    const dir = new THREE.Vector3(...meta.dir);
    if (dir.lengthSq() === 0) dir.set(0, 0, 0);
    else dir.normalize();

    parts.push({
      node: child,
      basePosition: child.position.clone(),
      direction: dir,
      distance: meta.reach * EXPLODE_UNIT,
      delay,
      assembly: id,
    });
  }

  // Full airframe bounds, measured from the whole scene graph rather than from
  // the tagged assemblies. The tagged set misses a handful of untagged meshes at
  // the extremities (prop tips, gear feet), which made the box about 10% short -
  // and a short box is what let the subject clip at some camera angles.
  root.updateMatrixWorld(true);
  const whole = new THREE.Box3().setFromObject(root);
  if (whole.isEmpty()) {
    for (const b of bounds.values()) whole.union(b);
  }
  const wholeCenter = whole.getCenter(new THREE.Vector3());

  /**
   * Envelope at full explosion. Rather than exploding a copy of the scene, each
   * assembly's measured box is translated by its own travel vector - the same
   * math applyExplode uses - and the results unioned. The camera fit needs this
   * so it can frame the model at any point between assembled and separated
   * without ever clipping.
   */
  const exploded = whole.clone();
  for (const [id, b] of bounds) {
    const meta = ASSEMBLIES[id];
    if (!meta) continue;
    const dir = new THREE.Vector3(...meta.dir);
    if (dir.lengthSq() === 0) continue;
    dir.normalize().multiplyScalar(meta.reach * EXPLODE_UNIT);
    exploded.union(b.clone().translate(dir));
  }

  const centers = new Map<AssemblyId, THREE.Vector3>();
  for (const [id, b] of bounds) centers.set(id, b.getCenter(new THREE.Vector3()));

  /**
   * Reparenting happens AFTER measuring, tagging and cloning: it changes the
   * node set, so doing it first would corrupt all three passes above.
   */
  const props = buildPropPivots(root);
  const gimbal = buildGimbalHead(root);
  const eyes = buildEyePivots(root);

  /**
   * Reparenting moved the prop, gimbal and eye nodes under new pivots, so their
   * explode records now describe positions in the wrong frame: `basePosition`
   * was captured in model space, but the node's `position` is now local to a
   * pivot. Writing the former into the latter displaces the part by the pivot's
   * own offset - which is exactly what flung the eyes ~11 cm forward off the
   * nose. A record is only valid while its node is still a direct child of the
   * root, so drop every record that failed that test and give each new pivot a
   * record of its own instead: the pivot travels, its children ride along
   * rigidly, and nothing moves twice.
   */
  const kept = parts.filter((p) => p.node.parent === root);

  for (const prop of props) {
    kept.push(pivotRecord(prop.node, prop.assembly));
  }

  // The camera head is one of the gimbal's parts, so its pivot travels too - but
  // the mount (damper plate, rail, dampers) still has its own nodes. Both need a
  // record, and they must share the gimbal's travel.
  if (gimbal) kept.push(pivotRecord(gimbal.node, "gimbal"));

  // The eyes ride with the nose: same direction, same reach, same delay, so the
  // sensors stay seated in the nose cap as the cap separates - and stay seated
  // on it at rest, which is what makes them read as part of the shell.
  for (const eye of eyes) kept.push(pivotRecord(eye.node, "nose"));

  const materials = cloneMaterialsPerAssembly(root);

  return {
    root,
    parts: kept,
    props,
    gimbal,
    eyes,
    bounds,
    centers,
    materials,
    whole,
    exploded,
    wholeCenter,
    triangles: Math.round(triangles.count),
  };
}

/** Build an explode record for a pivot group. */
function pivotRecord(node: THREE.Object3D, assembly: AssemblyId): PartRecord {
  const meta = ASSEMBLIES[assembly];
  const dir = new THREE.Vector3(...meta.dir);
  if (dir.lengthSq() > 0) dir.normalize();
  return {
    node,
    basePosition: node.position.clone(),
    direction: dir,
    distance: meta.reach * EXPLODE_UNIT,
    delay: EXPLODE_DELAY[assembly] ?? 1,
    assembly,
  };
}

/**
 * Apply explosion. `progress` is 0..1 for the whole sequence; each assembly
 * runs its own eased sub-interval so the separation is layered but every part
 * of an assembly moves together (alignment inside a group is preserved).
 */
export function applyExplode(prepared: PreparedModel, progress: number) {
  const p = Math.min(1, Math.max(0, progress));

  for (const part of prepared.parts) {
    if (part.distance === 0) {
      part.node.position.copy(part.basePosition);
      continue;
    }

    // Compress each assembly's window into the available range.
    const span = 1 - part.delay * 0.42;
    const local = Math.min(1, Math.max(0, (p - part.delay * 0.42) / span));
    const eased = easeInOutCubic(local);

    part.node.position
      .copy(part.basePosition)
      .addScaledVector(part.direction, part.distance * eased);
  }
}

/**
 * Spin the propellers.
 *
 * `angle` is a monotonically increasing value in radians, integrated by the
 * caller. Each prop is driven from that same value but signed by its rotation
 * direction, so the two pairs counter-rotate without any of them drifting out of
 * phase with the others.
 */
export function applyPropSpin(prepared: PreparedModel, angle: number) {
  for (const prop of prepared.props) {
    prop.node.rotation.y = angle * prop.dir;
  }
}

/**
 * Aim the gimbal's camera head.
 *
 * `yaw` and `tilt` are in radians and are clamped by the caller. The head is
 * rotated in the airframe's own frame, so it looks where the cursor is relative
 * to the aircraft rather than in screen space - which is what makes it read as a
 * real gimbal tracking a subject rather than a decal sliding about.
 */
export function applyGimbalLook(
  prepared: PreparedModel,
  yaw: number,
  tilt: number
) {
  const head = prepared.gimbal;
  if (!head) return;
  head.node.rotation.set(tilt, yaw, 0);
}

/**
 * Turn the forward sensors.
 *
 * Much smaller range than the gimbal - these are fixed in the nose moulding, so
 * they can only shift within their sockets. Both eyes turn the SAME way to look
 * at the same thing; the opposite-direction motion in the rig belongs to the
 * camera, not to the eyes.
 *
 * `yaw` pans each sensor about its own vertical axis, `tilt` raises and lowers
 * it. Both are already scaled and clamped by the caller.
 */
export function applyEyeLook(
  prepared: PreparedModel,
  yaw: number,
  tilt: number
) {
  for (const eye of prepared.eyes) {
    eye.node.rotation.set(tilt, yaw, 0);
  }
}

export function easeInOutCubic(t: number) {
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}

/**
 * Per-assembly opacity.
 *
 * The only thing that changes opacity is `bodyOpacity`, which ghosts everything
 * except the gimbal for the lens macro.
 *
 * The exploded view deliberately does NOT fade the shell. An earlier version
 * faded it to reveal the internals, but that reads as a cutaway illustration
 * rather than a real exploded assembly - the parts stayed where they were and
 * simply went see-through. The shells now travel far enough to clear the stack
 * on their own, so what you see is every part genuinely separated.
 */
export function applyAssemblyOpacity(
  prepared: PreparedModel,
  bodyOpacity: number,
  focus: AssemblyId = "gimbal"
) {
  for (const [id, mats] of prepared.materials) {
    const target = id === focus ? 1 : bodyOpacity;

    for (const m of mats) {
      // 1 and 0 both render predictably, so snap the ends to avoid the
      // depth-sorting shimmer you get from near-1 alpha.
      if (target >= 0.999) {
        m.transparent = false;
        m.opacity = 1;
        m.depthWrite = true;
      } else if (target <= 0.001) {
        m.transparent = true;
        m.opacity = 0;
        m.depthWrite = false;
      } else {
        m.transparent = true;
        m.opacity = target;
        m.depthWrite = false;
      }
      m.needsUpdate = false;
    }
  }
}
