/**
 * The scroll-driven shot list.
 *
 * There is one camera and one model for the entire page. Sections do not own
 * their own canvases; they each own a *window* into this shot list. That is
 * what makes the movement continuous rather than a set of slides: at the end
 * of section N the camera is at pose X, and section N+1 starts at pose X too.
 *
 * FRAMING MODEL
 * -------------
 * Poses are authored as an orbit - azimuth, elevation, and a *fill* - and are
 * interpolated in those terms before being resolved to a camera position.
 *
 * Two decisions matter here, both learned the hard way against the real asset:
 *
 * 1. INTERPOLATE IN ORBIT SPACE, NOT CARTESIAN.
 *    Interpolating camera positions makes the path a chord through the orbit
 *    circle, and a chord passes nearer the target than either endpoint. The
 *    camera silently dives toward the model mid-transition. Interpolating
 *    azimuth/elevation/distance holds the radius, so framing stays authored.
 *
 * 2. SOLVE DISTANCE FROM GEOMETRY, DO NOT AUTHOR IT.
 *    The subject is a rotated box under perspective, so its nearest corners are
 *    magnified well past any flat-projection estimate - a first pass predicted
 *    one width and measured 1.9x that, which is why parts kept clipping. Each
 *    pose instead declares `fill` (subject width as a fraction of frame width)
 *    and lib/scene/fit.ts solves the distance from the measured bounding box at
 *    the current aspect ratio. Framing then survives resize, and the exploded
 *    state - nearly twice the size of the assembled one - fits automatically.
 *
 * RIG FRAME
 * ---------
 * Targets are expressed in the rig's frame, not the GLB's. The rig puts the
 * airframe's measured centre on the rotation origin, so the airframe's centre
 * is (0, 0, 0) here and a shot that should be dead-centre just says so. The
 * lens macro is the only target that is not the centre.
 *
 * Model space: airframe centred on origin, +Y up, nose at +Z.
 * Span 0.258 x 0.089 x 0.255 m.
 */

export type Vec3 = [number, number, number];

/** A pose in the form it is authored and interpolated: orbital. */
export type Pose = {
  /** Degrees around the vertical axis, 0 = camera in front of the nose. */
  az: number;
  /** Degrees above the horizon. Negative looks up at the underside. */
  el: number;
  /** Metres from target. Solved from geometry unless `distOverride`. */
  dist: number;
  /** Subject width as a fraction of frame width - the framing intent. */
  fill: number;
  /** True when `dist` was authored directly and must not be solved. */
  distOverride: boolean;
  /** Point the camera looks at. */
  target: Vec3;
  /** Model yaw, radians. */
  yaw: number;
  /** Model pitch, radians. Positive tips the nose down. */
  pitch: number;
  /**
   * Model roll, radians, about the fore-aft axis - the banking axis, exactly as
   * an aircraft banks.
   *
   * POSITIVE raises the right side, NEGATIVE drops it, as seen from the front,
   * because a positive rotation about +Z carries the model's +X (its right wing)
   * toward +Y. So a rightward bank is a negative number.
   */
  roll: number;
  /** 0 = assembled, 1 = fully exploded. */
  explode: number;
  /** Opacity of everything except the gimbal. 1 = solid. */
  body: number;
  /** Subject offset from frame centre, as a fraction of frame width. +x = right. */
  bias: number;
  /** Continuous spin, radians per second. */
  spin: number;
  /** Vertical float amplitude, metres. */
  float: number;
  /** Whether the airframe as a whole drifts toward the cursor. */
  pointerTrack: boolean;
};

type Orbit = {
  az: number;
  el: number;
  /** Subject width as a fraction of frame width. */
  fill: number;
  /**
   * Hard distance override, metres. Used only by the lens macro, where the
   * subject deliberately overflows the frame and no fit is wanted.
   */
  dist?: number;
  target?: Vec3;
  yaw?: number;
  pitch?: number;
  /** Bank about the fore-aft axis. Negative banks to the right. */
  roll?: number;
  explode?: number;
  body?: number;
  bias?: number;
  spin?: number;
  float?: number;
  /** Opt in to cursor-following. Hero only. */
  pointerTrack?: boolean;
};

function makePose(o: Orbit): Pose {
  return {
    az: o.az,
    el: o.el,
    // Placeholder until the fit solver runs against the loaded model. Kept
    // finite so the very first frame and any no-WebGL path still compose.
    dist: o.dist ?? 1,
    fill: o.fill,
    distOverride: typeof o.dist === "number",
    target: o.target ?? [0, 0, 0],
    yaw: o.yaw ?? 0,
    pitch: o.pitch ?? 0,
    roll: o.roll ?? 0,
    explode: o.explode ?? 0,
    body: o.body ?? 1,
    bias: o.bias ?? 0,
    spin: o.spin ?? 0,
    float: o.float ?? 0.004,
    pointerTrack: o.pointerTrack ?? false,
  };
}

/**
 * The shot list. Order matters: `WINDOWS` indexes into this list.
 *
 * Framing intent, in film terms:
 *   0  Wide establishing. Subject held right; headline owns the left third.
 *   1  Push-in during the hero handoff.
 *   2  Front three-quarter - the classic product angle, sensor visible.
 *   3  Side profile - the silhouette and the arm chord.
 *   4  High three-quarter - reads the X layout from above.
 *   5  Exploded diagram - separated stack, dead-on and readable.
 *   6  Exploded, drifting - holds the separation while the copy is read.
 *   7  Reassembled, centred - the airframe back in one piece, sitting in the
 *      gap between the optics capability list and the copy.
 *   8  Macro on the lens - gimbal held centred, airframe ghosted away.
 *   9  Three-quarter for the feature ledger.
 *  10  Arrival at the close - left of the enquiry column, banking left.
 *  11  Settle - level, neutral bias, the page's resting composition.
 *
 * `bias` is kept at 0.13-0.17 so the subject occupies the right of frame while
 * its left edge stays clear of the copy column, EXCEPT for the optics poses
 * (7 and 8), which are biased slightly left so the airframe and the lens land
 * in the empty middle column rather than over the copy, and the closing poses
 * (10 and 11), which are biased left so the aircraft sits beside the enquiry
 * form instead of on top of it. The fit solver shrinks the distance
 * automatically as |bias| grows, since a biased subject has less room before it
 * reaches an edge.
 */
export const POSES: Pose[] = [
  // 0 - hero: establishing, room on the left for the headline.
  //
  //     No idle spin. The airframe holds this angle and floats gently, drifting
  //     a couple of degrees toward the cursor (`pointerTrack`). A continuous
  //     turntable turn made the hero feel like a rotating showreel rather than
  //     a product sitting in a studio.
  makePose({
    az: 34,
    el: 9,
    fill: 0.46,
    yaw: 0.42,
    pitch: 0.02,
    bias: 0.17,
    pointerTrack: true,
  }),

  // 1 - handoff: a small, continuous drift.
  //
  //     This pose is the last frame of the hero and the first of the story
  //     section, so every number here is a delta the viewer sees as they begin
  //     to scroll. The deltas are small - 2 of fill, 2 degrees of azimuth, 1 of
  //     elevation, 0.04 rad of yaw - but not zero: a dead-still handoff read as
  //     the page having frozen, so the aircraft keeps easing forward and settles
  //     a little further left as the section leaves.
  //
  //     The yaw is LOWER than the hero's. The yaw axis runs with the nose, so
  //     increasing it swings the nose toward +X, to the right of frame from this
  //     camera; settling downward is what makes the aircraft turn gently to the
  //     LEFT into the story section.
  //
  //     The spin is negative for the same reason and is deliberately tiny: it
  //     keeps a slow leftward drift running while the hero scrolls away, so the
  //     movement continues through the transition instead of stopping at the
  //     boundary and restarting in the next section.
  makePose({
    az: 32,
    el: 8,
    fill: 0.5,
    yaw: 0.38,
    pitch: 0.02,
    bias: 0.16,
    spin: -0.06,
  }),

  // 2 - front three-quarter, a touch below eye level.
  makePose({
    az: 44,
    el: -3,
    fill: 0.56,
    yaw: 0.85,
    pitch: 0.03,
    bias: 0.16,
    float: 0.003,
  }),

  // 3 - side profile, reading the silhouette and the arm chord.
  makePose({
    az: 74,
    el: 4,
    fill: 0.56,
    yaw: 0.95,
    target: [0, 0, 0],
    bias: 0.15,
  }),

  // 4 - high three-quarter looking down the X.
  makePose({
    az: 40,
    el: 42,
    fill: 0.56,
    yaw: 0.75,
    target: [0, -0.006, 0],
    bias: 0.15,
    float: 0.002,
  }),

  // 5 - separation begins. Two things are deliberate here.
  //
  //     First, the explosion is staged across four poses rather than fired off
  //     in one step: a single jump from assembled to fully separated made the
  //     handoff into this section read as a snap, because the whole travel
  //     happened inside one scroll interval.
  //
  //     Second, elevation starts close to pose 4's high-angle 42 degrees and
  //     only then descends. The previous version dropped 42 -> 20 immediately
  //     at the section boundary, which is what made the entry feel fast: the
  //     camera was still travelling through its largest single move while the
  //     section had only just begun. Ramping it lets that swing be spread over
  //     the section instead of crammed into its first moment.
  makePose({
    az: 39,
    el: 33,
    fill: 0.52,
    yaw: 0.7,
    explode: 0.18,
    bias: 0.08,
    float: 0,
  }),

  // 6 - exploding.
  makePose({
    az: 38,
    el: 26,
    fill: 0.49,
    yaw: 0.63,
    explode: 0.52,
    bias: 0.04,
    float: 0,
  }),

  // 7 - nearly separated.
  makePose({
    az: 38,
    el: 22,
    fill: 0.47,
    yaw: 0.58,
    explode: 0.82,
    bias: 0.01,
    float: 0,
  }),

  // 8 - fully separated. A separated stack is several times the assembled
  //     volume, so the fill is low: the solver pulls back hard and the whole
  //     diagram still fits. Height, not width, binds here.
  makePose({
    az: 38,
    el: 20,
    fill: 0.46,
    yaw: 0.55,
    explode: 1,
    bias: 0,
    float: 0,
  }),

  // 9 - holding open, drifting slowly. This is the pose the diagram is read in,
  //     so it gets its own beat rather than passing through.
  makePose({
    az: 25,
    el: 22,
    fill: 0.46,
    yaw: 0.4,
    explode: 1,
    bias: 0,
    float: 0,
  }),

  // 10 - reassembled and centred. The collapse happens in ONE segment at the
  //      very start of the optics window and is done by a third of the way in,
  //      so the aircraft is whole and settled for the rest of the section while
  //      still visibly folding together as the section arrives.
  //
  //      fill/bias are sized to the optics grid: the capability list occupies
  //      the first three of twelve columns and the copy the last five, so the
  //      airframe lives in the middle column, roughly 24%-56% of frame width.
  makePose({
    az: 34,
    el: 9,
    fill: 0.33,
    yaw: 0.42,
    pitch: 0.02,
    explode: 0,
    bias: -0.1,
  }),

  // 11 - optics hold: the same composition, held so the copy can be read
  //      against a perfectly still airframe. Nothing changes here - this pose
  //      exists purely to give the previous one scroll distance to settle.
  makePose({
    az: 32,
    el: 8,
    fill: 0.34,
    yaw: 0.4,
    pitch: 0.018,
    explode: 0,
    bias: -0.1,
    float: 0,
  }),

  // 12 - optics push-in. Stays SOLID and whole - the earlier lens macro ghosted
  //      the airframe to 4% opacity, which is exactly what made the model appear
  //      to "change" as this section arrived. Here it simply draws nearer, so
  //      the gimbal reads as the subject without the aircraft dissolving.
  //
  //      This pose is also the seam between the optics and engineering sections,
  //      and it carries a bank to the right (a negative roll). The airframe is
  //      otherwise perfectly level for the whole page, and level is what a render
  //      looks like; a few degrees of bank through the handoff is the difference
  //      between a CAD export and an aircraft in the air. At 0.16 rad (~9
  //      degrees) it is unmistakably a bank, and the easing on both sides means
  //      the roll arrives and leaves gradually rather than snapping on.
  makePose({
    az: 24,
    el: 5,
    fill: 0.42,
    yaw: 0.3,
    pitch: 0.01,
    roll: -0.16,
    explode: 0,
    bias: -0.1,
    float: 0,
  }),

  // 13 - features: back out, subject held right of the ledger.
  //
  //      A third of the bank is still present here, so the roll is genuinely
  //      unwinding across the seam rather than vanishing at the section edge.
  //      It finishes by the finale, which is level.
  makePose({
    az: 42,
    el: 13,
    fill: 0.52,
    yaw: 0.62,
    pitch: 0.02,
    roll: -0.055,
    bias: 0.14,
  }),

  // 14 - arrival at the closing section: LEFT side, banking left.
  //
  //      Two changes carry the handoff out of engineering.
  //
  //      The bank swings from the engineering pose's slight right-hand roll to a
  //      clear LEFT bank (+0.145 rad, ~8 degrees). Banking left while the subject
  //      travels left is one gesture rather than two unrelated ones, so the
  //      aircraft reads as flying across into the final frame instead of sliding
  //      like a decal.
  //
  //      The bias goes well negative, which is what actually puts the airframe
  //      over to the left as the section arrives - beside the enquiry column
  //      rather than across it. The fill drops too: at 0.5 the airframe was wide
  //      enough to reach back over the form.
  makePose({
    az: 18,
    el: 7,
    fill: 0.34,
    yaw: 0.24,
    pitch: 0.02,
    roll: 0.145,
    bias: -0.24,
  }),

  // 15 - settle: back to the resting composition, level.
  //
  //      The bank unwinds and the subject returns to the neutral bias the rest of
  //      the page uses, so the page closes on the same composed, level aircraft
  //      it opened with. Without this beat the section ended mid-bank on the left
  //      edge, which read as unfinished - the last thing a visitor sees should be
  //      the settled product, not a transitional move.
  makePose({
    az: 20,
    el: 6,
    fill: 0.3,
    yaw: 0.22,
    pitch: 0.02,
    roll: 0,
    bias: -0.12,
    spin: 0.03,
  }),
];

/**
 * Resolve orbital parameters to a camera position. Kept separate from the Pose
 * so interpolation can happen before this conversion.
 */
export function poseCamera(p: Pose): Vec3 {
  const a = (p.az * Math.PI) / 180;
  const e = (p.el * Math.PI) / 180;
  const horizontal = Math.cos(e) * p.dist;
  return [
    p.target[0] + Math.sin(a) * horizontal,
    p.target[1] + Math.sin(e) * p.dist,
    p.target[2] + Math.cos(a) * horizontal,
  ];
}

/**
 * Section -> pose window. `from`/`to` are indices into POSES; local scroll
 * progress across the section interpolates through the poses between them.
 *
 * Windows share their boundary pose, which is what removes the seams.
 *
 * The anatomy window runs 4 -> 7: it separates, HOLDS, then reassembles inside
 * its own scroll range. Putting the reassembly here rather than in the optics
 * window is what stops the next section from opening on a still-exploded
 * airframe - by the time the optics copy is on screen the aircraft is whole
 * again, because the collapse already finished.
 */
export const WINDOWS = {
  hero: { from: 0, to: 1 },
  story: { from: 1, to: 4 },
  // Ends at the fully-separated hold (pose 9), NOT at the reassembly. The
  // collapse deliberately straddles the section boundary: the diagram is still
  // open when the anatomy section finishes, and it folds back together as the
  // optics section arrives. Reassembling inside the anatomy window made the
  // stack snap shut while the user was still reading it, then the next section
  // opened on an aircraft that had already changed.
  explode: { from: 4, to: 9 },
  // Opens on the separated stack, closes it up, then pushes in on the gimbal.
  camera: { from: 9, to: 12 },
  features: { from: 12, to: 13 },
  cta: { from: 13, to: 15 },
} as const;

export type SectionId = keyof typeof WINDOWS;

export const SECTION_ORDER: SectionId[] = [
  "hero",
  "story",
  "explode",
  "camera",
  "features",
  "cta",
];

/* ---------------------------------------------------------------------------
   Sampling
   ------------------------------------------------------------------------- */

const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

const lerp3 = (a: Vec3, b: Vec3, t: number): Vec3 => [
  lerp(a[0], b[0], t),
  lerp(a[1], b[1], t),
  lerp(a[2], b[2], t),
];

/**
 * Uniform Catmull-Rom. With two poses this reduces to a straight line; with
 * three or more it bends through the middle poses so the camera arcs instead
 * of cutting corners between them.
 */
function catmull(p0: number, p1: number, p2: number, p3: number, t: number) {
  const t2 = t * t;
  const t3 = t2 * t;
  return (
    0.5 *
    (2 * p1 +
      (-p0 + p2) * t +
      (2 * p0 - 5 * p1 + 4 * p2 - p3) * t2 +
      (-p0 + 3 * p1 - 3 * p2 + p3) * t3)
  );
}

/** Unwrap degrees so interpolation takes the shorter arc around the circle. */
function unwrap(from: number, to: number) {
  let d = ((to - from + 540) % 360) - 180;
  if (d === -180) d = 180;
  return from + d;
}

export type SampledPose = Pose;

/** Sample the shot list for a section at local progress 0..1. */
export function sampleWindow(
  window: { from: number; to: number },
  local: number
): SampledPose {
  const { from, to } = window;
  const count = to - from;
  const t = Math.min(1, Math.max(0, local));

  if (count <= 0) return { ...POSES[from] };

  const scaled = t * count;
  const seg = Math.min(count - 1, Math.floor(scaled));
  const st = scaled - seg;

  const i1 = from + seg;
  const i0 = Math.max(0, i1 - 1);
  const i2 = Math.min(POSES.length - 1, i1 + 1);
  const i3 = Math.min(POSES.length - 1, i1 + 2);

  const a = POSES[i0];
  const b = POSES[i1];
  const c = POSES[i2];
  const d = POSES[i3];

  /**
   * Catmull-Rom on azimuth needs an unwrapped control sequence, otherwise the
   * tangent at a wrap point (350 -> 10) spins the camera a full turn.
   */
  const az2 = unwrap(a.az, b.az);
  const az3 = unwrap(az2, c.az);
  const az4 = unwrap(az3, d.az);

  const v = (key: keyof Pose) => {
    switch (key) {
      case "target": {
        const A = a.target;
        const B = b.target;
        const C = c.target;
        const D = d.target;
        return [
          catmull(A[0], B[0], C[0], D[0], st),
          catmull(A[1], B[1], C[1], D[1], st),
          catmull(A[2], B[2], C[2], D[2], st),
        ] as Vec3;
      }
      case "az":
        return catmull(a.az, az2, az3, az4, st);
      default: {
        const k = key as Exclude<
          keyof Pose,
          "target" | "az" | "distOverride" | "pointerTrack"
        >;        return catmull(a[k], b[k], c[k], d[k], st);
      }
    }
  };

  const az = v("az") as number;

  /** Clamp to the range the two bracketing poses span, so a curve overshoot
   *  can never push the camera inside the airframe or the subject off frame. */
  const within = (value: number, p: number, q: number) =>
    Math.min(Math.max(p, q), Math.max(Math.min(p, q), value));

  // Interpolate the authored distance too - it seeds the solver, and the macro
  // shot relies on it directly.
  const dist = Math.max(0.02, within(v("dist") as number, b.dist, c.dist));
  const distOverride = b.distOverride && c.distOverride;

  return {
    // azimuth is normalised back into [0, 360) after interpolation
    az: ((az % 360) + 360) % 360,
    el: within(v("el") as number, b.el, c.el),
    dist,
    fill: within(v("fill") as number, b.fill, c.fill),
    distOverride,
    target: v("target") as Vec3,
    yaw: v("yaw") as number,
    pitch: v("pitch") as number,
    // Clamped like the other angular fields: Catmull-Rom overshoots between
    // poses, and an unclaimed bank of several degrees would look like the
    // aircraft had been dropped rather than banked.
    roll: within(v("roll") as number, b.roll, c.roll),
    // Blended, then clamped into the bracketing poses' span.
    //
    // The clamp matters at window edges. Catmull-Rom reads the pose *before*
    // the window to build its tangent, so the camera window - whose preceding
    // pose is fully exploded - started life easing UP toward explosion instead
    // of staying shut. That is why the optics section opened on a partly
    // separated airframe. Clamping to the two bracketing poses keeps the
    // explosion amount inside what the window actually asks for.
    explode: Math.min(
      within(v("explode") as number, b.explode, c.explode),
      1
    ),
    body: Math.min(1, Math.max(0, v("body") as number)),
    bias: within(v("bias") as number, b.bias, c.bias),
    // Signed: a negative rate turns the airframe to the left. Clamped to the
    // bracketing poses' span so a curve overshoot cannot start a slow spin
    // somewhere the shot list never asked for one.
    spin: within(v("spin") as number, b.spin, c.spin),
    float: Math.max(0, v("float") as number),
    pointerTrack: b.pointerTrack && c.pointerTrack,
  };
}

export { lerp3 };
