import { register } from "node:module";
register(new URL("./tsx-test-loader.mjs", import.meta.url));
const { test } = await import("node:test");
const assert = (await import("node:assert/strict")).default;
const { landingSceneSchema } = await import("@lumikids/shared");
const { landingSceneConfig } = await import("../src/features/landing/scene-config.ts");
const { LANDING_COPY } = await import("../src/features/landing/landing-copy.ts");
const { LANDING_SCENES } = await import("../src/features/landing/landing-scenes.ts");

test("site settings accept ARCTIC and reject unknown scenes", () => {
  assert.equal(landingSceneSchema.parse("ARCTIC"), "ARCTIC");
  assert.throws(() => landingSceneSchema.parse("MOON"));
  assert.deepEqual(Object.keys(LANDING_SCENES).sort(), ["ARCTIC", "VALLEY"]);
  assert.equal(LANDING_SCENES.ARCTIC.label, "Bắc Cực");
});

test("valley config keeps today's quest, characters and copy", () => {
  const valley = landingSceneConfig("VALLEY");
  assert.deepEqual(valley.quest, ["duck", "frog", "deer", "elephant", "rabbit", "bear", "dog"]);
  assert.deepEqual(valley.characterIds, ["rabbit", "bear"]);
  assert.equal(valley.copy.guide, LANDING_COPY.guide);
  assert.equal(valley.copy.guideNote, LANDING_COPY.guideNote);
  assert.equal(valley.copy.encounterCaption, LANDING_COPY.encounter.caption);
  assert.equal(valley.copy.farewellTitle, LANDING_COPY.farewell.title);
  assert.deepEqual(valley.copy.friends, LANDING_COPY.friends);
  assert.equal(valley.mainAsset, "/models/landing/valley.glb");
});

test("arctic config: bear-led journey, no quest, no pins, its own greetings", () => {
  const arctic = landingSceneConfig("ARCTIC");
  assert.equal(arctic.quest, null);
  assert.deepEqual(arctic.characterIds, []);
  assert.equal(arctic.mainAsset, "/models/landing/arctic.glb");
  assert.equal(arctic.poster, "/models/landing/arctic-poster.webp");
  assert.equal(arctic.copy.guide, "Cùng gấu khám phá Bắc Cực");
  assert.equal(arctic.copy.farewellTitle, "Bắc Cực luôn chờ bé quay lại");
  assert.deepEqual(arctic.copy.friends, {
    bear: "Chào bé! Lạnh quá nhỉ!",
    polarBear: "Chào bạn nhỏ!",
    fox: "Chíp chíp!",
    seal: "Ồ ồ!",
    puffin: "Xin chào!",
    orca: "Phù!",
    husky: "Gâu gâu!",
    walrus: "Răng tớ dài không nè?",
  });
  // Every animal that can greet also has a voice.
  assert.deepEqual(Object.keys(arctic.voices).sort(), Object.keys(arctic.copy.friends).sort());
  assert.equal(typeof arctic.loadStage, "function");
});

const { ARCTIC_SHOTS, ARCTIC_GLOBE, ARCTIC_POINTS, ARCTIC_HOLDS, arcticShotAt, arcticViewAt, arcticWarmth } = await import("../src/features/landing/arctic-path.ts");
const { STORY } = await import("../src/features/landing/camera-path.ts");
const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);

test("arctic path: eight beats in story order, each with a portrait framing", () => {
  assert.deepEqual(ARCTIC_SHOTS.map((shot) => shot.name), ["vista", "bearGreet", "northEast", "iceberg", "campfire", "diveEntry", "underwater", "farewell"]);
  for (const shot of ARCTIC_SHOTS) assert.ok(shot.portrait, shot.name);
});

test("arctic path: the camera stands still during every hold, including the copy-carrying story holds", () => {
  for (const key of ["heroHold", "pondHold", "charactersHold", "cabinHold", "summitHold", "farewellHold"]) assert.deepEqual(ARCTIC_HOLDS[key], STORY[key], key);
  for (const [name, hold] of Object.entries(ARCTIC_HOLDS)) {
    for (const portrait of [false, true]) {
      const a = arcticShotAt(hold[0], portrait);
      const b = arcticShotAt(hold[1], portrait);
      assert.deepEqual(a.position, b.position, `${name} position`);
      assert.deepEqual(a.target, b.target, `${name} target`);
    }
  }
});

test("arctic path: only the underwater beat dives below the surface, and the path never jumps", () => {
  const { center, radius } = ARCTIC_GLOBE;
  for (const portrait of [false, true]) {
    const under = arcticShotAt(STORY.summitHold[0], portrait);
    assert.ok(dist(under.position, center) < radius * 0.95, "underwater camera is in the water");
    assert.ok(dist(under.position, ARCTIC_POINTS.fishSchool) < 3.2, "underwater camera is close to the fish school");
    assert.ok(dist(under.target, ARCTIC_POINTS.fishSchool) < 0.6, "underwater camera looks at the fish school");
    // Measured on what is rendered: the camera stays in front and the globe turns, so both must move smoothly.
    let previous = arcticViewAt(0, portrait);
    for (let i = 0; i <= 1000; i += 1) {
      const p = i / 1000;
      const view = arcticViewAt(p, portrait);
      const diving = p > STORY.cabinHold[1] && p < STORY.farewellHold[0];
      if (!diving) assert.ok(dist(view.position, center) > radius * 1.08, `inside globe at p=${p}`);
      assert.ok(dist(view.position, previous.position) < radius * 0.12, `camera jump at p=${p}`);
      const same = Math.abs(view.globe.reduce((sum, x, k) => sum + x * previous.globe[k], 0));
      assert.ok((2 * Math.acos(Math.min(1, same)) * 180) / Math.PI < 3, `globe spins too fast at p=${p}`);
      previous = view;
    }
  }
});

test("arctic warmth rises to full at the campfire and never falls before it", () => {
  assert.equal(arcticWarmth(0), 0);
  assert.equal(arcticWarmth(STORY.cabinHold[0]), 1);
  let last = 0;
  for (let p = 0; p <= STORY.cabinHold[0]; p += 0.005) {
    const w = arcticWarmth(p);
    assert.ok(w >= last - 1e-12, `warmth fell at ${p}`);
    last = w;
  }
});

test("arctic path: close shots keep the local ground level (camera up = surface normal), wide shots keep world up", () => {
  const unitOf = (v) => { const l = Math.hypot(...v); return v.map((x) => x / l); };
  const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const vista = arcticShotAt(0);
  const vistaLook = unitOf(vista.target.map((t, i) => t - vista.position[i]));
  const squareUp = unitOf([0, 1, 0].map((y, i) => y - vistaLook[i] * vistaLook[1]));
  assert.ok(dot(vista.up, squareUp) > 0.99, "vista up");
  for (const hold of [STORY.pondHold, STORY.charactersHold, STORY.cabinHold]) {
    const shot = arcticShotAt(hold[0]);
    assert.ok(dot(shot.up, unitOf(shot.target)) > 0.95, `up follows the ground at ${hold[0]}`);
    // Seen at an angle, not from straight above: the view direction is well off the surface normal.
    const view = unitOf(shot.target.map((t, i) => t - shot.position[i]));
    assert.ok(Math.abs(dot(view, unitOf(shot.target))) < 0.35, `low, near-ground view at ${hold[0]}`);
  }
});

test("arctic view: the camera never turns; the globe turns (in full 3D) to bring each stop, upright, in front of it", () => {
  const unitOf = (v) => { const l = Math.hypot(...v); return v.map((x) => x / l); };
  const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const rotate = ([x, y, z], [qx, qy, qz, qw]) => {
    const ix = qw * x + qy * z - qz * y, iy = qw * y + qz * x - qx * z, iz = qw * z + qx * y - qy * x, iw = -qx * x - qy * y - qz * z;
    return [ix * qw + iw * -qx + iy * -qz - iz * -qy, iy * qw + iw * -qy + iz * -qx - ix * -qz, iz * qw + iw * -qz + ix * -qy - iy * -qx];
  };
  const hero = arcticViewAt(0);
  const heroLook = unitOf(hero.target.map((t, i) => t - hero.position[i]));
  for (let i = 0; i <= 200; i += 1) {
    const p = i / 200;
    const local = arcticShotAt(p);
    const view = arcticViewAt(p);
    assert.ok(dist(rotate(local.position, view.globe), view.position) < 1e-6, `camera = turned local camera at p=${p}`);
    assert.ok(dist(rotate(local.target, view.globe), view.target) < 1e-6, `target = turned local target at p=${p}`);
    const look = unitOf(view.target.map((t, k) => t - view.position[k]));
    assert.ok(dot(look, heroLook) > 0.9999, `camera keeps its heading at p=${p}`);
    assert.ok(dist(view.up, hero.up) < 1e-6, `camera keeps its up at p=${p}`);
  }
});

test("landing scene: the admin's saved scene wins; the remembered one only covers a slow or failed API; fixed once chosen", async () => {
  const { chooseLandingScene, SETTINGS_DEADLINE_MS } = await import("../src/features/landing/landing-scene-choice.ts");
  assert.ok(SETTINGS_DEADLINE_MS > 0 && SETTINGS_DEADLINE_MS <= 2000, "a slow API never holds the page for long");
  const base = { locked: null, remembered: null, fromApi: false, ready: false, fromSettings: "VALLEY" };
  assert.equal(chooseLandingScene({ ...base, remembered: "ARCTIC" }), null, "waits for the API even with a remembered scene");
  assert.equal(chooseLandingScene({ ...base, ready: true, fromApi: true, fromSettings: "VALLEY", remembered: "ARCTIC" }), "VALLEY", "a just-applied scene shows at once");
  assert.equal(chooseLandingScene({ ...base, ready: true, fromApi: false, remembered: "ARCTIC" }), "ARCTIC", "API too slow: last known scene");
  assert.equal(chooseLandingScene({ ...base, ready: true, fromApi: false, remembered: "MOON" }), "VALLEY", "junk in storage is ignored");
  assert.equal(chooseLandingScene({ ...base, locked: "VALLEY", ready: true, fromApi: true, fromSettings: "ARCTIC" }), "VALLEY", "never switches mid-visit");
});

test("arctic picking: generous spheres, nearest wins, the globe hides what is behind it", async () => {
  const THREE = await import("three");
  const { pickFriend } = await import("../src/features/landing/arctic-pick.ts");
  const ray = new THREE.Ray(new THREE.Vector3(0, 0, 20), new THREE.Vector3(0, 0, -1));
  const front = { center: new THREE.Vector3(0.3, 0, 5.4), radius: 0.5 };
  const behind = { center: new THREE.Vector3(0, 0, -5.4), radius: 0.5 };
  const under = { center: new THREE.Vector3(0, 0, 3.9), radius: 1 };
  assert.equal(pickFriend(ray, [behind, front], 5), 1, "a near miss on the front animal still counts");
  assert.equal(pickFriend(ray, [behind], 5), null, "far side of the globe is not tappable");
  assert.equal(pickFriend(ray, [under], 5), null, "inside the globe is not tappable");
  const side = new THREE.Ray(new THREE.Vector3(9, 0, 20), new THREE.Vector3(0, 0, -1));
  assert.equal(pickFriend(side, [{ center: new THREE.Vector3(9, 0, -3), radius: 0.5 }], 5), 0, "behind but beside the globe stays tappable");
  // A swimmer under the near surface (the orca) is seen through the water, so it is tappable; one under the far side is not.
  assert.equal(pickFriend(ray, [{ ...under, underwater: true }], 5), 0, "a swimmer under the near surface is tappable");
  assert.equal(pickFriend(ray, [{ center: new THREE.Vector3(0, 0, -3.9), radius: 1, underwater: true }], 5), null, "a swimmer under the far side is not");
  assert.equal(pickFriend(ray, [{ ...under, underwater: true }, front], 5), 1, "an animal on the ice in front still wins");
});


test("arctic underwater view is level: the surface is at the top of the screen and the camera looks across the school", () => {
  const unitOf = (v) => { const l = Math.hypot(...v); return v.map((x) => x / l); };
  const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  for (const portrait of [false, true]) {
    const view = arcticViewAt(STORY.summitHold[0], portrait);
    const surfaceUp = unitOf(view.target);
    const look = unitOf(view.target.map((t, i) => t - view.position[i]));
    assert.ok(dot(view.up, surfaceUp) > 0.98, "screen up points to the surface");
    assert.ok(Math.abs(dot(look, surfaceUp)) < 0.3, "looking across, not up at the surface");
  }
});

test("arctic path: the wide stops show the walrus, the seal and their neighbours", () => {
  const unitOf = (v) => { const l = Math.hypot(...v); return v.map((x) => x / l); };
  const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const inView = (shot, point, halfAngleDeg) => {
    const look = unitOf(shot.target.map((t, i) => t - shot.position[i]));
    const to = unitOf(point.map((x, i) => x - shot.position[i]));
    return dot(look, to) > Math.cos((halfAngleDeg * Math.PI) / 180);
  };
  const northEast = arcticShotAt(ARCTIC_HOLDS.northEastHold[0]);
  for (const name of ["walrus", "polarBears", "fox"]) assert.ok(inView(northEast, ARCTIC_POINTS[name], 20), `${name} in the north-east view`);
  const iceberg = arcticShotAt(STORY.charactersHold[0]);
  for (const name of ["puffins", "seal"]) assert.ok(inView(iceberg, ARCTIC_POINTS[name], 20), `${name} in the iceberg view`);
});

test("arctic seal: it lies on its own ice away from the kayak and the igloo camp, next to the puffins", () => {
  const angle = (a, b) => Math.acos((a[0] * b[0] + a[1] * b[1] + a[2] * b[2]) / (Math.hypot(...a) * Math.hypot(...b))) * 180 / Math.PI;
  assert.ok(angle(ARCTIC_POINTS.seal, ARCTIC_POINTS.kayak) > 35, "seal clear of the kayak");
  assert.ok(angle(ARCTIC_POINTS.seal, ARCTIC_POINTS.campfire) > 35, "seal clear of the igloo camp");
  assert.ok(angle(ARCTIC_POINTS.seal, ARCTIC_POINTS.puffins) < 30, "seal still beside the puffins");
});

test("arctic sea: open-water schools ring the globe so the turning hero never shows an empty sea", async () => {
  const { makeSchool, swimPose, ARCTIC_SEA, ARCTIC_OPEN_WATER } = await import("../src/features/landing/arctic-fish.ts");
  const angle = (a, b) => Math.acos((a[0] * b[0] + a[1] * b[1] + a[2] * b[2]) / (Math.hypot(...a) * Math.hypot(...b))) * 180 / Math.PI;
  const longitude = (v) => ((Math.atan2(v[0], v[2]) * 180) / Math.PI + 360) % 360;
  assert.ok(ARCTIC_OPEN_WATER.length >= 5, "several open-water schools");
  // Most goldfish live out in the open water; only a small group stays by the orca.
  const open = ARCTIC_OPEN_WATER.reduce((sum, spec) => sum + spec.count, 0);
  assert.ok(ARCTIC_SEA.goldfish.count <= 8 && open > 3 * ARCTIC_SEA.goldfish.count, `${ARCTIC_SEA.goldfish.count} extra by the orca, ${open} in the open water`);
  for (const spec of ARCTIC_OPEN_WATER) {
    assert.ok(angle(spec.center, ARCTIC_POINTS.orca) > 40, "away from the orca");
    assert.ok(Math.abs(spec.center[1]) / Math.hypot(...spec.center) < 0.6, "in the band the hero spin shows");
    for (const fish of makeSchool(spec.center, spec.count, 5, spec.shape)) {
      for (const t of [0, 4, 9]) assert.ok(Math.hypot(...swimPose(fish, t).position) < ARCTIC_GLOBE.radius - 0.25, "under water");
    }
  }
  const lons = [ARCTIC_SEA.goldfish.center, ...ARCTIC_OPEN_WATER.map((s) => s.center)].map(longitude).sort((a, b) => a - b);
  const gaps = lons.map((l, i) => (i + 1 < lons.length ? lons[i + 1] : lons[0] + 360) - l);
  assert.ok(Math.max(...gaps) <= 100, `largest stretch without fish ${Math.max(...gaps).toFixed(0)}°`);
});

test("arctic view: the screen never rolls abruptly (no flips on the way in, out or under the water)", () => {
  const unitOf = (v) => { const l = Math.hypot(...v); return v.map((x) => x / l); };
  const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  // Roll = the screen's tilt about the view axis, measured from world up; panning does not change it.
  const roll = (view) => {
    const look = unitOf(view.target.map((t, k) => t - view.position[k]));
    const level = unitOf([0, 1, 0].map((y, k) => y - look[k] * look[1]));
    return Math.atan2(dot(cross(level, view.up), look), dot(level, view.up));
  };
  for (const portrait of [false, true]) {
    let previous = roll(arcticViewAt(0, portrait));
    for (let i = 1; i <= 1000; i += 1) {
      const current = roll(arcticViewAt(i / 1000, portrait));
      let step = Math.abs(current - previous);
      if (step > Math.PI) step = 2 * Math.PI - step;
      assert.ok((step * 180) / Math.PI < 4, `screen rolls ${((step * 180) / Math.PI).toFixed(1)}° at p=${i / 1000}`);
      previous = current;
    }
  }
});

test("arctic fish swim round their school: steady orbit, nose along the path, back to the surface, always under water", async () => {
  const { makeSchool, swimPose } = await import("../src/features/landing/arctic-fish.ts");
  const unitOf = (v) => { const l = Math.hypot(...v); return v.map((x) => x / l); };
  const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const school = makeSchool(ARCTIC_POINTS.fishSchool, 24, 7, { radius: [0.5, 1.3], depth: 0.5 });
  assert.equal(school.length, 24);
  for (const fish of school) {
    const a = swimPose(fish, 0);
    const b = swimPose(fish, 0.05);
    const ra = Math.hypot(...a.position);
    assert.ok(ra < ARCTIC_GLOBE.radius - 0.2, "under the surface");
    assert.ok(Math.abs(dot(a.forward, a.up)) < 1e-6, "nose square to back");
    const moved = unitOf(b.position.map((x, i) => x - a.position[i]));
    assert.ok(dot(moved, a.forward) > 0.9, "swims nose first");
    assert.ok(dot(a.up, unitOf(a.position)) > 0.95, "back towards the surface");
  }
  // Same seed, same school (no flicker between renders); different seed, different school.
  assert.deepEqual(makeSchool(ARCTIC_POINTS.fishSchool, 3, 7, { radius: [0.5, 1.3], depth: 0.5 }), school.slice(0, 3));
});

test("arctic sea: goldfish, tuna, dolphins and manta rays spread over the underwater view, all under water, the big ones slow", async () => {
  const { makeSchool, swimPose, ARCTIC_SEA } = await import("../src/features/landing/arctic-fish.ts");
  const unitOf = (v) => { const l = Math.hypot(...v); return v.map((x) => x / l); };
  const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const view = arcticShotAt((STORY.summitHold[0] + STORY.summitHold[1]) / 2);
  const look = unitOf(view.target.map((t, i) => t - view.position[i]));
  const toScreen = (point) => unitOf(point.map((c, i) => c - view.position[i]));
  // The dolphins swim right in the middle of the globe as the page opens (the hero camera's side of the globe).
  const hero = arcticShotAt(0);
  const heroSide = unitOf(hero.position.map((c, i) => c - hero.target[i]));
  assert.ok(dot(unitOf(ARCTIC_SEA.dolphins.center), heroSide) > Math.cos((9 * Math.PI) / 180), "dolphins in the middle of the globe at the top of the page");
  assert.ok(Math.acos(dot(toScreen(ARCTIC_SEA.dolphins.center), toScreen(ARCTIC_POINTS.orca))) * 180 / Math.PI > 11, "under water the dolphins are not hidden behind the orca");
  // The tuna swim on the left half, clear of the orca in the middle.
  const screenRight = unitOf([look[1] * view.up[2] - look[2] * view.up[1], look[2] * view.up[0] - look[0] * view.up[2], look[0] * view.up[1] - look[1] * view.up[0]]);
  assert.ok(dot(toScreen(ARCTIC_SEA.tuna.center), screenRight) < -0.2, "tuna on the left");
  assert.ok(Math.acos(dot(toScreen(ARCTIC_SEA.tuna.center), toScreen(ARCTIC_POINTS.orca))) * 180 / Math.PI > 15, "tuna clear of the orca");
  const kinds = ["goldfish", "tuna", "dolphins", "mantas"];
  for (let i = 0; i < kinds.length; i += 1) {
    for (let j = i + 1; j < kinds.length; j += 1) {
      const apart = Math.acos(dot(toScreen(ARCTIC_SEA[kinds[i]].center), toScreen(ARCTIC_SEA[kinds[j]].center))) * 180 / Math.PI;
      assert.ok(apart > 9, `${kinds[i]} and ${kinds[j]} are ${apart.toFixed(1)}° apart`);
    }
  }
  for (const kind of kinds) {
    const spec = ARCTIC_SEA[kind];
    const school = makeSchool(spec.center, spec.count, 3, spec.shape);
    for (const fish of school) {
      if (kind !== "goldfish") assert.ok(Math.abs(fish.speed) <= spec.shape.speed[1] + 1e-9 && spec.shape.speed[1] < 0.35, `${kind} swims gently`);
      for (const t of [0, 3, 7, 12]) {
        const { position } = swimPose(fish, t);
        assert.ok(Math.hypot(...position) < ARCTIC_GLOBE.radius - 0.25, `${kind} stays under water`);
      }
    }
    const toCentre = unitOf(spec.center.map((c, i) => c - view.position[i]));
    if (kind === "mantas") {
      // The rays occupy the right of the wide shot, beyond the orca's nose.
      const x = dot(toCentre, screenRight) / dot(toCentre, look);
      assert.ok(x > 0.52 && x < 0.66, "rays have their own lane on the right");
    } else {
      assert.ok(dot(toCentre, look) > Math.cos((24 * Math.PI) / 180), `${kind} in the underwater view`);
    }
  }
});

test("arctic dive keeps the orca silhouette clear across a full swim cycle", async () => {
  const { makeSchool, swimPose, ARCTIC_SEA, SEAL_DEPTH_POSITION } = await import("../src/features/landing/arctic-fish.ts");
  const { Vector3 } = await import("three");
  const view = arcticShotAt(STORY.summitHold[0]);
  const eye = new Vector3(...view.position);
  const forward = new Vector3(...view.target).sub(eye).normalize();
  const right = forward.clone().cross(new Vector3(...view.up)).normalize();
  const up = right.clone().cross(forward);
  function check(point, kind, t) {
    const delta = new Vector3(...point).sub(eye);
    const depth = delta.dot(forward);
    const x = delta.dot(right) / depth;
    const y = delta.dot(up) / depth;
    // Perspective slopes cover the body and the taller dorsal fin separately.
    assert.ok(Math.abs(x) > 0.41 || y > 0.15 || y < -0.17, `${kind} crosses the body at ${t}s`);
    assert.ok(Math.abs(x) > 0.095 || y > 0.245 || y < -0.17, `${kind} crosses the dorsal fin at ${t}s`);
  }
  check(SEAL_DEPTH_POSITION, "seal", 0);
  for (const [kind, seed] of [["goldfish", 11], ["tuna", 21], ["dolphins", 5], ["mantas", 9]]) {
    const spec = ARCTIC_SEA[kind];
    const count = kind === "goldfish" ? 9 + spec.count : spec.count;
    for (const fish of makeSchool(spec.center, count, seed, spec.shape)) {
      for (let t = 0; t <= 80; t += 0.25) check(swimPose(fish, t).position, kind, t);
    }
  }
});

test("arctic sea: dolphins and manta rays keep their distance from each other and from one another's group", async () => {
  const { makeSchool, swimPose, ARCTIC_SEA } = await import("../src/features/landing/arctic-fish.ts");
  const gap = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
  const dolphins = makeSchool(ARCTIC_SEA.dolphins.center, ARCTIC_SEA.dolphins.count, 5, ARCTIC_SEA.dolphins.shape);
  const mantas = makeSchool(ARCTIC_SEA.mantas.center, ARCTIC_SEA.mantas.count, 9, ARCTIC_SEA.mantas.shape);
  for (let t = 0; t < 120; t += 0.5) {
    const d = dolphins.map((f) => swimPose(f, t).position);
    const m = mantas.map((f) => swimPose(f, t).position);
    for (let i = 0; i < d.length; i += 1) for (let j = i + 1; j < d.length; j += 1) assert.ok(gap(d[i], d[j]) > 1.1, `dolphins ${gap(d[i], d[j]).toFixed(2)} apart at ${t}s`);
    for (let i = 0; i < m.length; i += 1) for (let j = i + 1; j < m.length; j += 1) assert.ok(gap(m[i], m[j]) > 1.5, `mantas ${gap(m[i], m[j]).toFixed(2)} apart at ${t}s`);
    for (const a of d) for (const b of m) assert.ok(gap(a, b) > 1.4, `a dolphin and a manta ${gap(a, b).toFixed(2)} apart at ${t}s`);
  }
});

test("arctic sea: a swimmer turned upright keeps its heading and puts its back to the surface", async () => {
  const { uprightOn } = await import("../src/features/landing/arctic-fish.ts");
  const radial = [0, 0.6, 0.8];
  const { forward, up } = uprightOn([0.2, 0.9, -0.1], radial);
  const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  assert.ok(Math.abs(dot(up, radial) - 1) < 1e-9, "back to the surface");
  assert.ok(Math.abs(dot(forward, radial)) < 1e-9, "level");
  const heading = [0.2, 0.9, -0.1].map((x) => x / Math.hypot(0.2, 0.9, -0.1));
  assert.ok(dot(forward, heading) > 0.8, "heading kept, only levelled");
});

test("arctic sea life: the tuna and dolphin from the fish models, each a swim-ready rig in its own node", async () => {
  const { readFileSync, statSync } = await import("node:fs");
  const file = new URL("../public/models/landing/arctic-sea-life.glb", import.meta.url);
  const bytes = readFileSync(file);
  const jsonLength = bytes.readUInt32LE(12);
  const gltf = JSON.parse(bytes.subarray(20, 20 + jsonLength).toString("utf8"));
  const names = gltf.nodes.map((node) => node.name);
  for (const name of ["SEA_Tuna", "SEA_Dolphin", "SEA_Manta"]) assert.ok(names.includes(name), `${name} node`);
  assert.deepEqual(gltf.animations.map((clip) => clip.name).sort(), ["Dolphin_Swim", "Manta_Swim", "Tuna_Swim"]);
  assert.equal(gltf.skins.length, 3, "all are skinned, so the swim clip bends the body");
  assert.ok(statSync(file).size < 600_000, "small enough for the landing page");
  assert.ok(!names.includes("Icosphere"), "stray helper mesh removed");
});

test("landing sound: each scene has its own soundscape and every arctic animal its own call", async () => {
  const valley = landingSceneConfig("VALLEY");
  const arctic = landingSceneConfig("ARCTIC");
  assert.equal(valley.ambience, "valley");
  assert.equal(arctic.ambience, "arctic");
  assert.deepEqual(
    { seal: arctic.voices.seal, orca: arctic.voices.orca, walrus: arctic.voices.walrus, puffin: arctic.voices.puffin, fox: arctic.voices.fox },
    { seal: "seal", orca: "orca", walrus: "walrus", puffin: "puffin", fox: "fox" },
  );
  for (const valleyOnly of ["duck", "elephant", "frog", "rabbit", "deer"]) {
    assert.ok(!Object.values(arctic.voices).includes(valleyOnly), `no ${valleyOnly} call at the North Pole`);
  }
});

test("arctic sound: wind and waves above, muffled water once the camera dives", async () => {
  const { arcticSoundLevels } = await import("../src/features/landing/landing-audio.ts");
  const hero = arcticSoundLevels(0);
  const under = arcticSoundLevels((STORY.summitHold[0] + STORY.summitHold[1]) / 2);
  const shore = arcticSoundLevels((STORY.charactersHold[0] + STORY.charactersHold[1]) / 2);
  assert.equal(hero.under, 0);
  assert.equal(under.under, 1);
  assert.ok(hero.wind > under.wind, "the wind fades under water");
  assert.ok(shore.waves > 0.5, "waves by the ice");
  for (let i = 0; i <= 100; i += 1) {
    const levels = arcticSoundLevels(i / 100);
    for (const value of Object.values(levels)) assert.ok(value >= 0 && value <= 1, `level in 0..1 at ${i / 100}`);
  }
});

test("arctic portrait: globe fills the phone below the copy and the camp clears the teacher card", () => {
  for (const p of [0, 1]) {
    const view = arcticShotAt(p, true);
    const halfAngle = Math.asin(ARCTIC_GLOBE.radius / Math.hypot(...view.position));
    const diameter = Math.tan(halfAngle) / Math.tan(78 * Math.PI / 360);
    assert.ok(diameter * 844 / 390 > .65, "globe fills at least 65% of a phone");
    assert.ok(view.shiftY - diameter / 2 > -.04, "leave room for the heading");
    assert.ok(view.shiftY + diameter / 2 < .4, "leave room for scrolling");
  }
  assert.ok(arcticShotAt(STORY.cabinHold[0], true).shiftY >= .27);
});

test("arctic detail includes quadruped polar bears and preserves the original orca", async () => {
  const { readFileSync } = await import("node:fs");
  const bytes = readFileSync(new URL("../public/models/landing/arctic-detail.glb", import.meta.url));
  const gltf = JSON.parse(bytes.subarray(20, 20 + bytes.readUInt32LE(12)).toString());
  assert.deepEqual(gltf.nodes.map(n => n.name).sort(), ["GardenLeft", "GardenRight", "PolarCub", "PolarMother", "SnowPeak", "SwimmingSeal"]);
  for (const name of ["PolarMother", "PolarCub"]) {
    const bear = gltf.nodes.find(n => n.name === name);
    const primitive = gltf.meshes[bear.mesh].primitives[0];
    const { min, max } = gltf.accessors[primitive.attributes.POSITION];
    assert.ok(max[0] - min[0] > 1.35 * (max[1] - min[1]), name + " has a horizontal body");
    assert.ok(Math.abs(min[1]) < 0.03, name + " is anchored at the paws");
  }
  const seal = gltf.nodes.find(n => n.name === "SwimmingSeal");
  assert.deepEqual(gltf.meshes[seal.mesh].extras.targetNames, ["Tail_Up", "Tail_Down"]);
});

test("arctic mountains frame the ice without appearing behind the globe or in the dive", async () => {
  const THREE = await import("three");
  const { snowRidge, frameRidge } = await import("../src/features/landing/arctic-surface.ts");
  const peak = new THREE.Mesh(new THREE.BufferGeometry());
  const ridge = snowRidge(peak);
  assert.equal(ridge.geometry, peak.geometry);
  for (const aspect of [390 / 844, 16 / 9]) {
    const camera = new THREE.PerspectiveCamera(40, aspect);
    for (const hold of Object.values(ARCTIC_HOLDS)) {
      const expected = [STORY.pondHold, STORY.charactersHold, STORY.cabinHold].includes(hold);
      frameRidge(ridge, camera, (hold[0] + hold[1]) / 2);
      assert.equal(ridge.visible, expected);
    }
  }
});

test("arctic seabird stays above the ice and faces its direction of travel", async () => {
  const THREE = await import("three");
  const { flyingBird } = await import("../src/features/landing/arctic-surface.ts");
  const bird = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshStandardMaterial());
  bird.position.set(-4.8, 2.52, 2.72);
  const fly = flyingBird(bird, 0);
  for (let t = 0; t < 14; t += 0.1) {
    fly(t);
    const here = bird.position.clone();
    assert.ok(here.length() > ARCTIC_GLOBE.radius + 0.7);
    const nose = new THREE.Vector3(1, 0, 0).applyQuaternion(bird.quaternion);
    fly(t + 0.01);
    assert.ok(bird.position.clone().sub(here).normalize().dot(nose) > 0.9);
  }
});

test("arctic globe spins independently at the opening and farewell, with locked close-ups", async () => {
  const { ArcticSpin } = await import("../src/features/landing/arctic-path.ts");
  const spin = new ArcticSpin();
  assert.ok(spin.step(0, 0.1) > 0);
  assert.equal(spin.step(0.4, 0.1), 0);
  assert.equal(spin.step(0.81, 0.1), 0);
  assert.equal(spin.step(0.98, 0), 0);
  const angle = spin.step(0.98, 0.1);
  assert.ok(angle > 0);
  assert.ok(spin.step(1, 0.1) > angle);
  assert.equal(spin.step(0.81, 0.1), 0);
  assert.equal(spin.step(1, 0), 0);
});

test("sustained slow frames lower quality before switching to the poster", async () => {
  const { LandingFrameBudget } = await import("../src/features/landing/landing-frame-budget.ts");
  const budget = new LandingFrameBudget();
  const sample = (count, ms) => Array.from({ length: count }, () => budget.observe(ms)).filter(Boolean);
  assert.deepEqual(sample(10, 100), ["reduce"]);
  assert.deepEqual(sample(20, 100), []);
  assert.deepEqual(sample(10, 100), ["static"]);
  budget.reset();
  assert.deepEqual(sample(5, 400), ["reduce"]);
  assert.deepEqual(sample(15, 400), ["static"]);
});

test("a stall, a hidden tab or recovered performance cannot trigger a false fallback", async () => {
  const { LandingFrameBudget } = await import("../src/features/landing/landing-frame-budget.ts");
  const budget = new LandingFrameBudget();
  const sample = (count, ms) => Array.from({ length: count }, () => budget.observe(ms)).filter(Boolean);
  assert.deepEqual(sample(1, 4000), []);
  assert.deepEqual(sample(50, 16), []);
  assert.deepEqual(sample(60, 33), []);
  budget.reset();
  assert.deepEqual(sample(10, 100), ["reduce"]);
  budget.reset();
  assert.deepEqual(sample(10, 100), ["reduce"]);
  assert.deepEqual(sample(20, 100), []);
  assert.deepEqual(sample(50, 20), []);
  assert.deepEqual(sample(10, 100), ["reduce"]);
});

test("the arctic orca has one closed skeletal swim loop and no overlapping tail morph", async () => {
  const { readFileSync } = await import("node:fs");
  const bytes = readFileSync(new URL("../public/models/landing/arctic.glb", import.meta.url));
  const gltf = JSON.parse(bytes.subarray(20, 20 + bytes.readUInt32LE(12)).toString("utf8"));
  const root = gltf.nodes.find(node => node.name === "SM_Orca_below_surface");
  const rig = gltf.nodes[root.children[0]];
  const skinNode = rig.children.map(id => gltf.nodes[id]).find(node => node.skin != null);
  const primitive = gltf.meshes[skinNode.mesh].primitives[0];
  assert.equal(primitive.targets, undefined);
  for (const key of ["WEIGHTS_0", "JOINTS_0"]) assert.ok(primitive.attributes[key] != null);
  const clip = gltf.animations.find(clip => clip.name === "OrcaSwimCycle");
  const bin = 28 + bytes.readUInt32LE(12);
  for (const joint of gltf.skins[skinNode.skin].joints) {
    const channel = clip.channels.find(c => c.target.node === joint && c.target.path === "rotation");
    const output = gltf.accessors[clip.samplers[channel.sampler].output];
    const view = gltf.bufferViews[output.bufferView];
    const rotations = Array.from({ length: output.count }, (_, frame) =>
      Array.from({ length: 4 }, (_, i) => bytes.readFloatLE(
        bin + (view.byteOffset ?? 0) + (output.byteOffset ?? 0) + frame * (view.byteStride ?? 16) + i * 4,
      )),
    );
    const dot = q => Math.abs(q.reduce((sum, x, i) => sum + x * rotations[0][i], 0));
    assert.ok(dot(rotations.at(-1)) > 0.99999, gltf.nodes[joint].name + " loops");
    assert.ok(rotations.some(q => dot(q) < 0.9999), gltf.nodes[joint].name + " moves");
  }
});
