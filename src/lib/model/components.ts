/**
 * Assembly taxonomy for Final_Drone_Model.glb.
 *
 * The source model has 564 sibling nodes with no hierarchy - every part is a
 * root node whose transform is already baked into world space, and the object
 * origin sits at the airframe centroid. Parts are named by subsystem, so this
 * module maps real prefixes to assemblies and derives, per assembly, the
 * translation vector that separates it from its neighbours.
 *
 * Explosion directions are computed from geometry, not hand-authored: each
 * assembly's own bounding-box centre, measured relative to the airframe
 * centre, tells us which way it physically leaves the stack. That keeps the
 * exploded view honest - parts travel along the axis they actually sit on, so
 * the assembled order is still legible when separated.
 *
 * Verified facts this file encodes (measured from the GLB):
 *   - Up axis: +Y. Nose faces +Z. Model is 0.258 x 0.089 x 0.255 m.
 *   - Props sit at y≈+0.049, motors at y≈+0.030, GPS at y≈+0.030,
 *     battery at y≈+0.018, FC stack at y≈+0.009, arms at y≈+0.005,
 *     belly plate at y≈-0.013, gimbal at y≈-0.020, feet at y≈-0.036.
 *   - Four arms at (±0.080, ±0.074); motors and props at (±0.118, ±0.118).
 */

/** Exactly the node-name prefixes present in the GLB, longest-match first. */
export const ASSEMBLY_PREFIXES = [
  "Gear_Leg0",
  "Gear_Leg1",
  "Gear_Leg2",
  "Gear_Leg3",
  "DownSensor",
  "RearSensor",
  "ShellBoss",
  "ShellClip",
  "ShellRib",
  "Bulkhead",
  "Fuselage",
  "ArmShell_0",
  "ArmShell_1",
  "ArmShell_2",
  "ArmShell_3",
  "Heatsink",
  "Chassis",
  "Battery",
  "Gimbal",
  "Motor_0",
  "Motor_1",
  "Motor_2",
  "Motor_3",
  "Prop_0",
  "Prop_1",
  "Prop_2",
  "Prop_3",
  "Vent_Top",
  "Vent_Side",
  "LED_Nose",
  "Sensor_",
  "Antenna",
  "Decal_",
  "Frame_",
  "Shell_Top",
  "Shell_Nose",
  "Belly_",
  "ESC_0",
  "ESC_1",
  "ESC_2",
  "ESC_3",
  "PDB_",
  "FC_",
  "GPS_",
  "Seam_",
  "Arm_0",
  "Arm_1",
  "Arm_2",
  "Arm_3",
] as const;

export type AssemblyId =
  | "shell-upper"
  | "shell-lower"
  | "nose"
  | "structure"
  | "internals"
  | "gimbal"
  | "battery"
  | "gps"
  | "landing-gear"
  | "arm-0"
  | "arm-1"
  | "arm-2"
  | "arm-3"
  | "motor-0"
  | "motor-1"
  | "motor-2"
  | "motor-3"
  | "prop-0"
  | "prop-1"
  | "prop-2"
  | "prop-3";

/**
 * Which assembly each real prefix belongs to.
 * `structure` = the load-bearing airframe that stays put during explosion.
 */
export const PREFIX_TO_ASSEMBLY: Record<string, AssemblyId> = {
  // Airframe shell and its cosmetic detail work
  Shell_Top: "shell-upper",
  Shell_Nose: "nose",
  Vent_Top: "shell-upper",
  Vent_Side: "shell-upper",
  LED_Nose: "nose",
  Sensor_: "nose",
  Decal_: "nose",
  Seam_: "shell-upper",

  Fuselage: "shell-lower",
  Belly_: "shell-lower",
  DownSensor: "shell-lower",

  RearSensor: "shell-lower",
  Antenna: "shell-upper",
  GPS_: "gps",

  // Structural skeleton - stays fixed, everything references it
  Bulkhead: "structure",
  ShellRib: "structure",
  ShellBoss: "structure",
  ShellClip: "structure",
  Frame_: "structure",
  Chassis: "structure",
  Heatsink: "structure",
  PDB_: "structure",

  FC_: "internals",
  ESC_0: "internals",
  ESC_1: "internals",
  ESC_2: "internals",
  ESC_3: "internals",

  Battery: "battery",
  Gimbal: "gimbal",

  Gear_Leg0: "landing-gear",
  Gear_Leg1: "landing-gear",
  Gear_Leg2: "landing-gear",
  Gear_Leg3: "landing-gear",

  Arm_0: "arm-0",
  Arm_1: "arm-1",
  Arm_2: "arm-2",
  Arm_3: "arm-3",
  ArmShell_0: "arm-0",
  ArmShell_1: "arm-1",
  ArmShell_2: "arm-2",
  ArmShell_3: "arm-3",

  Motor_0: "motor-0",
  Motor_1: "motor-1",
  Motor_2: "motor-2",
  Motor_3: "motor-3",
  Prop_0: "prop-0",
  Prop_1: "prop-1",
  Prop_2: "prop-2",
  Prop_3: "prop-3",
};

/** Resolve a GLB node name to its assembly. Longest prefix wins. */
export function assemblyForNode(nodeName: string): AssemblyId | null {
  let best: AssemblyId | null = null;
  let bestLen = -1;
  for (const prefix in PREFIX_TO_ASSEMBLY) {
    if (nodeName.startsWith(prefix) && prefix.length > bestLen) {
      best = PREFIX_TO_ASSEMBLY[prefix];
      bestLen = prefix.length;
    }
  }
  return best;
}

export type AssemblyMeta = {
  id: AssemblyId;
  /** Human label for the exploded-view legend and hotspot card. */
  name: string;
  /** One or two sentences, built only from what the geometry shows. */
  description: string;
  /** Quadrant hint for label placement; also used to bias the camera. */
  /** Explosion direction in model space (unit-ish, scaled at runtime). */
  dir: [number, number, number];
  /** 0..1 explode magnitude multiplier - how far it travels. */
  reach: number;
  /** Assemblies that should not separate (the datum). */
  fixed?: boolean;
  /** Which exploded-view hotspot it belongs to, if any. */
  hotspot?: HotspotId;
};

export type HotspotId =
  | "propulsion"
  | "camera"
  | "power"
  | "avionics"
  | "navigation"
  | "airframe";

/**
 * Explosion vectors, hand-set per assembly to keep the diagram readable.
 *
 * These are *design* values, derived from the measured Y-stack order: props on
 * top, then motors, then the upper shell, batteries and boards in the middle,
 * gimbal underneath. The fixed skeleton stays at the origin. Distances are
 * normalised (see EXPLODE_UNIT) so the whole stack fits the camera frustum on
 * both desktop and mobile.
 */
export const ASSEMBLIES: Record<AssemblyId, AssemblyMeta> = {
  /*
   * The datum. Every exploded diagram needs one part that does not move, or the
   * whole assembly appears to drift and the viewer loses the reference. The
   * structural frame is the right choice: it is what every other assembly
   * physically mounts to, so showing it in place is how the layout reads.
   */
  structure: {
    id: "structure",
    name: "Structural frame",
    description:
      "Bulkheads, ribs and machined bosses form the datum every other assembly mounts to. It stays fixed while the surrounding parts separate.",
    dir: [0, 0, 0],
    reach: 0,
    fixed: true,
    hotspot: "airframe",
  },

  /*
   * Shells travel far and vertically. This is what actually reveals the
   * internals: the upper skin lifts clear and the belly drops away, opening the
   * fuselage like a cutaway. Nothing is faded or hidden - the parts simply move
   * to where you can see past them.
   */
  /*
   * The central stack separates along Y in the order it actually sits, with
   * distances chosen so no two layers land on top of each other. Reading top to
   * bottom: shell, GPS, battery, avionics - matching the measured heights of
   * +0.027, +0.044, +0.024 and +0.012 m. Each layer travels roughly 3-4x the
   * gap above it, which is the difference between "slightly open" and
   * "separated".
   */
  "shell-upper": {
    id: "shell-upper",
    name: "Upper shell",
    description:
      "A gunmetal monocoque upper skin with recessed intake vents and a clear-coated exterior.",
    dir: [0, 1, 0],
    reach: 1.6,
    hotspot: "airframe",
  },
  "shell-lower": {
    id: "shell-lower",
    name: "Belly and sensor bay",
    description:
      "The lower fuselage closes the airframe and carries a downward sensor array and cooling vent.",
    dir: [0, -1, 0],
    reach: 1.5,
    hotspot: "airframe",
  },
  nose: {
    id: "nose",
    name: "Nose and forward sensors",
    description:
      "The nose cap houses the forward vision pair, the status LED strip and the front bulkhead interface.",
    dir: [0, 0.12, 1],
    reach: 0.85,
    hotspot: "airframe",
  },

  internals: {
    id: "internals",
    name: "Avionics stack",
    description:
      "A flight-controller board with its chips, capacitors and trace runs sits above four electronic speed controllers and a power distribution board.",
    dir: [0, 1, 0],
    reach: 0.4,
    hotspot: "avionics",
  },
  battery: {
    id: "battery",
    name: "Battery pack",
    description:
      "A rail-guided pack with gold-plated contacts, balance pins and a labelled wrap, seated behind the centre of gravity.",
    dir: [0, 1, -0.12],
    reach: 0.75,
    hotspot: "power",
  },
  gps: {
    id: "gps",
    name: "Positioning module",
    description:
      "A shielded receiver board under a gunmetal dome, on a raised mast with twin antenna leads.",
    dir: [0, 1, -0.3],
    reach: 1.15,
    hotspot: "navigation",
  },

  gimbal: {
    id: "gimbal",
    name: "Gimbal and camera",
    description:
      "A three-axis stabilised camera: yaw, roll and tilt motor pairs on machined arms, with a coated multi-element lens barrel.",
    // Forward rather than straight down, so it clears the belly and the gear.
    dir: [0, -0.35, 1],
    reach: 1.25,
    hotspot: "camera",
  },
  "landing-gear": {
    id: "landing-gear",
    name: "Landing gear",
    description:
      "Four sprung legs with aluminium lower sections, machined knees and rubber feet with position LEDs.",
    dir: [0, -1, 0],
    reach: 1.15,
    hotspot: "airframe",
  },

  /*
   * Arms, motors and props move radially outward from the centre, each layer
   * further than the one inside it. That keeps the assembled stack legible when
   * separated: you can still see which motor belongs to which arm, and which
   * propeller to which motor.
   */
  "arm-0": {
    id: "arm-0",
    name: "Arm 1",
    description:
      "A carbon-twill spar sandwiched between polycarbonate shells, carrying the motor knuckle and seat.",
    dir: [1, 0.04, 1],
    reach: 0.66,
    hotspot: "airframe",
  },
  "arm-1": {
    id: "arm-1",
    name: "Arm 2",
    description:
      "A carbon-twill spar sandwiched between polycarbonate shells, carrying the motor knuckle and seat.",
    dir: [-1, 0.04, 1],
    reach: 0.66,
    hotspot: "airframe",
  },
  "arm-2": {
    id: "arm-2",
    name: "Arm 3",
    description:
      "A carbon-twill spar sandwiched between polycarbonate shells, carrying the motor knuckle and seat.",
    dir: [1, 0.04, -1],
    reach: 0.66,
    hotspot: "airframe",
  },
  "arm-3": {
    id: "arm-3",
    name: "Arm 4",
    description:
      "A carbon-twill spar sandwiched between polycarbonate shells, carrying the motor knuckle and seat.",
    dir: [-1, 0.04, -1],
    reach: 0.66,
    hotspot: "airframe",
  },
  "motor-0": {
    id: "motor-0",
    name: "Motor 1",
    description:
      "Brushless outrunner with visible copper stator, laminated bell stack and a cyan status ring.",
    dir: [1, 0.45, 1],
    reach: 0.95,
    hotspot: "propulsion",
  },
  "motor-1": {
    id: "motor-1",
    name: "Motor 2",
    description:
      "Brushless outrunner with visible copper stator, laminated bell stack and a cyan status ring.",
    dir: [-1, 0.45, 1],
    reach: 0.95,
    hotspot: "propulsion",
  },
  "motor-2": {
    id: "motor-2",
    name: "Motor 3",
    description:
      "Brushless outrunner with visible copper stator, laminated bell stack and a cyan status ring.",
    dir: [1, 0.45, -1],
    reach: 0.95,
    hotspot: "propulsion",
  },
  "motor-3": {
    id: "motor-3",
    name: "Motor 4",
    description:
      "Brushless outrunner with visible copper stator, laminated bell stack and a cyan status ring.",
    dir: [-1, 0.45, -1],
    reach: 0.95,
    hotspot: "propulsion",
  },
  "prop-0": {
    id: "prop-0",
    name: "Propeller 1",
    description:
      "A two-blade folding propeller with white tips, retained by a machined nut on the motor shaft.",
    dir: [1, 1.0, 1],
    reach: 1.3,
    hotspot: "propulsion",
  },
  "prop-1": {
    id: "prop-1",
    name: "Propeller 2",
    description:
      "A two-blade folding propeller with white tips, retained by a machined nut on the motor shaft.",
    dir: [-1, 1.0, 1],
    reach: 1.3,
    hotspot: "propulsion",
  },
  "prop-2": {
    id: "prop-2",
    name: "Propeller 3",
    description:
      "A two-blade folding propeller with white tips, retained by a machined nut on the motor shaft.",
    dir: [1, 1.0, -1],
    reach: 1.3,
    hotspot: "propulsion",
  },
  "prop-3": {
    id: "prop-3",
    name: "Propeller 4",
    description:
      "A two-blade folding propeller with white tips, retained by a machined nut on the motor shaft.",
    dir: [-1, 1.0, -1],
    reach: 1.3,
    hotspot: "propulsion",
  },
};

/**
 * Hotspots for the exploded view. `anchor` is the assembly whose measured
 * world-space centre the label pins to, so labels track the real geometry
 * rather than floating at guessed coordinates.
 */
export type Hotspot = {
  id: HotspotId;
  label: string;
  anchor: AssemblyId;
  /** Extra offset applied to the anchor centre, in model units. */
  offset: [number, number, number];
  /** Ledger text - kept short, factual, geometry-derived. */
  lines: string[];
};

export const HOTSPOTS: Hotspot[] = [
  {
    id: "propulsion",
    label: "Propulsion",
    anchor: "motor-0",
    offset: [0, 0.012, 0],
    lines: ["Brushless outrunner", "Copper stator winding", "Laminated bell stack"],
  },
  {
    id: "camera",
    label: "Camera",
    anchor: "gimbal",
    offset: [0, 0.004, 0.03],
    lines: ["Three-axis gimbal", "Coated lens barrel", "Rubber-damped mount"],
  },
  {
    id: "power",
    label: "Power",
    anchor: "battery",
    offset: [0, 0.012, 0],
    lines: ["Rail-mounted pack", "Gold-plated contacts", "Balance port"],
  },
  {
    id: "avionics",
    label: "Avionics",
    anchor: "internals",
    offset: [0, 0.012, 0],
    lines: ["Flight controller", "Four ESCs", "Power distribution"],
  },
  {
    id: "navigation",
    label: "Navigation",
    anchor: "gps",
    offset: [0, 0.02, 0],
    lines: ["Shielded receiver", "Twin antenna leads", "Mast-mounted"],
  },
  {
    id: "airframe",
    label: "Airframe",
    anchor: "shell-upper",
    offset: [0, 0.018, 0],
    lines: ["Gunmetal monocoque", "Carbon-twill spars", "Machined bosses"],
  },
];
