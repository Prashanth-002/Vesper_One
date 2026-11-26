/**
 * Single source of truth for product identity and copy.
 *
 * SPEC POLICY
 * -----------
 * The 3D model ships with no datasheet. Every performance figure below is
 * `null` until the real figure is supplied, and the UI renders those slots as
 * visibly pending rather than inventing a number. Fill a value in and it will
 * render as a real spec automatically (`verified: true`).
 */

export type Spec = {
  /** Stable key, used for anchor ids and analytics. */
  id: string;
  label: string;
  /** Real, sourced value. `null` means "not yet supplied". */
  value: string | null;
  /** Short qualifier shown after the value, e.g. "approx." or "class". */
  note?: string;
  /** True only when `value` comes from the manufacturer's own documentation. */
  verified: boolean;
};

export const brand = {
  name: "VESPER",
  product: "VESPER ONE",
  tagline: "Aerial imaging platform",
  domain: "vesper.aero",
} as const;

export const contact = {
  email: "enquiries@vesper.aero",
  phone: "+1 (000) 000-0000",
  /** Street address line, or null to omit. */
  address: null as string | null,
  hours: "Mon–Fri, 09:00–18:00",
} as const;

/**
 * Headline specification strip. Values are intentionally pending.
 * Supply the real figures from the product datasheet and flip `verified`.
 */
export const headlineSpecs: Spec[] = [
  { id: "span", label: "Airframe span", value: null, verified: false },
  { id: "mass", label: "Take-off mass", value: null, verified: false },
  { id: "flight", label: "Flight time", value: null, verified: false },
  { id: "video", label: "Max video", value: null, verified: false },
];

/**
 * Camera capability categories. These are *feature categories* the page
 * presents, not claims. Each renders with a pending value slot until a real
 * figure exists.
 */
export type CameraFeature = {
  id: string;
  index: string;
  title: string;
  copy: string;
  spec: string | null;
};

export const cameraFeatures: CameraFeature[] = [
  {
    id: "capture",
    index: "01",
    title: "Ultra-high-definition capture",
    copy: "A large-format sensor records detail that survives cropping, stabilisation and colour grading.",
    spec: null,
  },
  {
    id: "still",
    index: "02",
    title: "High-resolution stills",
    copy: "Full-sensor stills with the dynamic range to hold both highlight and shadow in a single exposure.",
    spec: null,
  },
  {
    id: "stabilise",
    index: "03",
    title: "Three-axis stabilisation",
    copy: "A mechanical gimbal isolates the lens from airframe vibration, holding the frame steady in gusting wind.",
    spec: null,
  },
  {
    id: "wide",
    index: "04",
    title: "Wide-angle vision",
    copy: "A wide field of view puts context around the subject without the edge distortion of a stitched panorama.",
    spec: null,
  },
  {
    id: "lowlight",
    index: "05",
    title: "Low-light imaging",
    copy: "Larger photosites and a clean analogue path extend usable capture well past civil twilight.",
    spec: null,
  },
  {
    id: "positioning",
    index: "06",
    title: "Intelligent positioning",
    copy: "The gimbal tilts, pans and retracts on command, framing the shot before the aircraft moves.",
    spec: null,
  },
];

export type Feature = {
  id: string;
  index: string;
  title: string;
  copy: string;
  /** Which 3D station this feature ties to, for the editorial imagery. */
  visual: "airframe" | "propulsion" | "avionics" | "battery" | "gps";
};

/**
 * Only capabilities the model actually evidences. Each maps to real geometry:
 * arms/motors/props, the flight-controller stack, the battery bay, the GPS unit.
 */
export const features: Feature[] = [
  {
    id: "flight",
    index: "01",
    title: "Intelligent flight system",
    copy: "A flight-controller stack sits on an isolated tray at the centre of mass, with a separate power board and four electronic speed controllers distributed to the arms.",
    visual: "avionics",
  },
  {
    id: "structure",
    index: "02",
    title: "Precision engineering",
    copy: "Carbon-twill arm spars carry load through machined knuckles into a monocoque shell, with every fastener seated in a dedicated boss.",
    visual: "airframe",
  },
  {
    id: "propulsion",
    index: "03",
    title: "High-performance propulsion",
    copy: "Four brushless motors with visible stator windings and laminated bells drive low-noise folding propellers.",
    visual: "propulsion",
  },
  {
    id: "power",
    index: "04",
    title: "Reliable battery system",
    copy: "A rail-mounted pack with gold-plated contacts and a balance port seats into the belly, protected by a structural belly plate.",
    visual: "battery",
  },
  {
    id: "navigation",
    index: "05",
    title: "Satellite positioning",
    copy: "A shielded GPS module with twin antenna leads mounts on a raised mast, clear of the shell and the power stage.",
    visual: "gps",
  },
  {
    id: "vision",
    index: "06",
    title: "Smart flight experience",
    copy: "Forward, downward and rearward sensor arrays give the aircraft awareness in every direction of travel.",
    visual: "airframe",
  },
];

export const navLinks = [
  { label: "Home", href: "#top" },
  { label: "Explore", href: "#explore" },
  { label: "Technology", href: "#technology" },
  { label: "Contact", href: "#contact" },
] as const;
