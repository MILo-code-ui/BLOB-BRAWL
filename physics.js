let RAPIER;
try {
  const rapierModule = await import("https://cdn.jsdelivr.net/npm/@dimforge/rapier3d-compat@0.21.0/dist/rapier.mjs");
  RAPIER = rapierModule.default || rapierModule;
} catch (primaryError) {
  console.warn("Primary Rapier.js CDN failed; trying the ESM backup.", primaryError);
  const rapierModule = await import("https://esm.sh/@dimforge/rapier3d-compat@0.21.0");
  RAPIER = rapierModule.default || rapierModule;
}

let initialized = false;

export async function createCoursePhysics({ route, routeCenterAt, routeFrameAt, terrainTiles = [], specialHazards = [], customLevelData = null, courseId = "", hexTiles = [] }) {
  if (!initialized) {
    await RAPIER.init();
    initialized = true;
  }

  const world = new RAPIER.World({ x: 0, y: -9.81, z: 0 });
  world.timestep = 1 / 60;

  const playerBody = world.createRigidBody(
    RAPIER.RigidBodyDesc.kinematicPositionBased().setTranslation(0, 0.78, 7)
  );
  const playerCollider = world.createCollider(
    RAPIER.ColliderDesc.capsule(0.42, 0.36)
      .setFriction(0)
      .setRestitution(0),
    playerBody
  );

  const controller = world.createCharacterController(0.025);
  controller.setSlideEnabled(true);
  controller.setMaxSlopeClimbAngle(50 * Math.PI / 180);
  controller.setMinSlopeSlideAngle(55 * Math.PI / 180);
  controller.enableAutostep(0.38, 0.18, true);
  controller.enableSnapToGround(0.16);

  const fixedBodies = [];
  const addFixed = (desc, x, y, z, rotation = { x: 0, y: 0, z: 0, w: 1 }) => {
    const body = world.createRigidBody(
      RAPIER.RigidBodyDesc.fixed().setTranslation(x, y, z).setRotation(rotation)
    );
    const collider = world.createCollider(desc.setFriction(0.8).setRestitution(0.02), body);
    fixedBodies.push({ body, collider });
    return { body, collider };
  };
  const box = (hx, hy, hz) => RAPIER.ColliderDesc.cuboid(hx, hy, hz);
  const ball = (r) => RAPIER.ColliderDesc.ball(r);
  const qY = (a) => ({ x: 0, y: Math.sin(a / 2), z: 0, w: Math.cos(a / 2) });
  const qZ = (a) => ({ x: 0, y: 0, z: Math.sin(a / 2), w: Math.cos(a / 2) });

  // Physical runway segments must use the exact direction of the visible track.
  // Without this rotation, curved courses have invisible collision lips at every bend.
  const hexCourseIds = ["hexagon-havoc","hexa-hop","royal-rumble-run","final-floatdown","block-party-bay","shifting-shores","marble-mountain","midnight-maze","bubble-bayou","seaside-scramble"];
  if (!customLevelData && !hexCourseIds.includes(courseId)) {
    for (let z = 5; z >= -44; z -= 2.45) {
      const center = routeCenterAt(z);
      const frame = routeFrameAt ? routeFrameAt(z) : null;
      const rotation = frame ? qY(Math.atan2(frame.fx, frame.fz)) : undefined;
      addFixed(box(route.width / 2, 0.25, 1.32), center, -0.25, z, rotation);
    }
  } else if (customLevelData && Array.isArray(customLevelData.routePoints) && customLevelData.routePoints.length > 1) {
    const points = customLevelData.routePoints
      .map(point => ({ x: Number(point.x) || 0, z: Number(point.z) || 0 }))
      .sort((a, b) => b.z - a.z);
    // Match the 14.4-unit visual ribbon with a continuous, slightly overlapping floor.
    for (let i = 1; i < points.length; i++) {
      const a = points[i - 1], b = points[i];
      const dx = b.x - a.x, dz = b.z - a.z;
      const length = Math.hypot(dx, dz);
      if (length < 0.05) continue;
      const angle = Math.atan2(dx, dz);
      addFixed(
        box(7.2, 0.29, length / 2 + 0.1),
        (a.x + b.x) / 2,
        -0.29,
        (a.z + b.z) / 2,
        qY(angle)
      );
    }
    const first = points[0], last = points[points.length - 1];
    const startFrame = routeFrameAt ? routeFrameAt(first.z) : null;
    const finishFrame = routeFrameAt ? routeFrameAt(last.z) : null;
    addFixed(box(6.5, 0.175, 2.5), first.x, 0.03, first.z, startFrame ? qY(Math.atan2(startFrame.fx, startFrame.fz)) : undefined);
    addFixed(box(6.5, 0.2, 2.5), routeCenterAt(last.z - 2), 0.05, last.z - 2, finishFrame ? qY(Math.atan2(finishFrame.fx, finishFrame.fz)) : undefined);
  } else {
    addFixed(box(6.5,0.275,4),0,0,1.5);
    addFixed(box(6.5,0.275,2),0,0,-42.5);
  }

  // Hexagon survival uses individual Rapier floor colliders. They disable when a tile falls away.
  const hexColliders = [];
  if (["hexagon-havoc","hexa-hop","royal-rumble-run","final-floatdown","block-party-bay","shifting-shores","marble-mountain","midnight-maze","bubble-bayou","seaside-scramble"].includes(courseId)) {
    for (const tile of hexTiles) {
      const item = addFixed(box(0.72, 0.1, 0.72), tile.x, -0.02, tile.z);
      hexColliders.push({ tile, collider: item.collider, lastVisible: true });
    }
  }

  // Custom-builder platforms use the same top heights as their Three.js meshes.
  for (const tile of terrainTiles) {
    const halfY = tile.kind === "block" ? 0.9 : 0.275;
    const frame=routeFrameAt?routeFrameAt(tile.z):null;
    const rotation=frame?qY(Math.atan2(frame.fx,frame.fz)):undefined;
    addFixed(box(2.225,halfY,1.84),tile.x,tile.top-halfY,tile.z,rotation);
  }

  const tracked = new Map();
  const addPart = (h, desc, pose) => {
    const p = pose();
    const item = addFixed(desc, p.x, p.y, p.z, p.rotation || { x: 0, y: 0, z: 0, w: 1 });
    const list = tracked.get(h) || [];
    list.push({ ...item, pose });
    tracked.set(h, list);
  };

  for (const h of specialHazards) {
    const g = h.group;
    const groupPose = (ox = 0, oy = 0, oz = 0, rotation = () => ({ x: 0, y: 0, z: 0, w: 1 })) =>
      () => ({ x: g.position.x + ox, y: g.position.y + oy, z: g.position.z + oz, rotation: rotation() });

    if (h.type === "pendulum") {
      addPart(h, ball(0.72), () => ({
        x: h.x + Math.sin(g.rotation.z) * 2.35,
        y: g.position.y - Math.cos(g.rotation.z) * 2.35,
        z: h.z
      }));
    } else if (h.type === "spinner") {
      addPart(h, box(3.5, 0.14, 0.24), groupPose(0, 0, 0, () => qY(g.rotation.y)));
    } else if (h.type === "fan") {
      for (let i = 0; i < 4; i++) {
        addPart(h, box(1.55, 0.11, 0.21), () => ({
          x: g.position.x, y: g.position.y, z: g.position.z,
          rotation: qZ(h.blades.rotation.z + i * Math.PI / 2)
        }));
      }
    } else if (h.type === "laser") {
      addPart(h, box(5, 0.08, 0.11), groupPose());
    } else if (h.type === "wave") {
      addPart(h, box(5.5, 0.6, 0.28), () => ({ x: g.position.x, y: g.position.y + h.wave.position.y, z: g.position.z }));
    } else if (h.type === "crusher") {
      addPart(h, box(1.5, 1.1, 1.25), () => ({ x: g.position.x, y: g.position.y + h.block.position.y, z: g.position.z }));
    } else if (h.type === "falling") {
      addPart(h, box(1.1, 1.1, 1.1), () => ({ x: g.position.x, y: g.position.y + h.rock.position.y, z: g.position.z }));
    } else if (h.type === "piston") {
      addPart(h, box(1.1, 0.75, 1.1), () => ({ x: g.position.x, y: g.position.y + h.piston.position.y, z: g.position.z }));
    } else if (h.type === "gate") {
      addPart(h, box(2.5, 1.4, 0.28), groupPose());
    } else if (h.type === "door") {
      addPart(h, box(1.2, 1.4, 0.28), () => ({ x: g.position.x + h.left.position.x, y: g.position.y + h.left.position.y, z: g.position.z }));
      addPart(h, box(1.2, 1.4, 0.28), () => ({ x: g.position.x + h.right.position.x, y: g.position.y + h.right.position.y, z: g.position.z }));
    } else if (h.type === "orbit") {
      addPart(h, ball(0.85), () => ({ x: g.position.x + h.orb.position.x, y: g.position.y, z: g.position.z }));
    } else if (h.type === "seesaw") {
      addPart(h, box(3, 0.15, 1.1), groupPose(0, 0, 0, () => qZ(h.plank.rotation.z)));
    } else if (h.type === "zigzag") {
      addPart(h, box(0.6, 1.1, 2.5), groupPose());
    } else if (h.type === "conveyor") {
      addPart(h, box(2.5, 0.14, 1.5), groupPose());
    } else if (h.type === "platform" || h.type === "lift") {
      addPart(h, box(h.type === "lift" ? 1.75 : 1.6, 0.21, h.type === "lift" ? 1.75 : 1.6), groupPose());
    } else if (h.type === "cloud") {
      addPart(h, box(1.7, 0.18, 1.05), groupPose());
    } else if (h.type === "bounce") {
      addPart(h, box(0.95, 0.14, 0.95), () => ({ x: g.position.x, y: g.position.y + 0.05, z: g.position.z }));
    }
    h._rapierParts = tracked.get(h) || [];
  }

  const lastHits = new Set();
  function syncHazards() {
    for (const parts of tracked.values()) {
      for (const part of parts) {
        const p = part.pose();
        part.body.setTranslation({ x: p.x, y: p.y, z: p.z }, true);
        if (p.rotation) part.body.setRotation(p.rotation, true);
      }
    }
  }

  return {
    engine: "Rapier 3D",
    movePlayer(x, y, z, dx, dz) {
      playerBody.setTranslation({ x, y: y + 0.78, z }, true);
      lastHits.clear();
      controller.computeColliderMovement(playerCollider, { x: dx, y: 0, z: dz });
      const movement = controller.computedMovement();
      for (let i = 0; i < controller.numComputedCollisions(); i++) {
        const collision = controller.computedCollision(i);
        if (collision?.collider) lastHits.add(collision.collider.handle);
      }
      return { x: movement.x, z: movement.z, grounded: controller.computedGrounded() };
    },
    sync(x, y, z, dt) {
      for (const item of hexColliders) {
      const visible = item.tile.mesh.visible;
      if (visible !== item.lastVisible) {
        item.collider.setEnabled(visible);
        item.lastVisible = visible;
      }
    }
      syncHazards();
      playerBody.setTranslation({ x, y: y + 0.78, z }, true);
      world.timestep = Math.min(Math.max(dt, 1 / 120), 1 / 30);
      world.step();
    },
    clearHits() { lastHits.clear(); },
    hit(h) {
      if (["platform", "lift", "cloud", "conveyor", "bounce"].includes(h.type)) return false;
      for (const part of tracked.get(h) || []) {
        if (lastHits.has(part.collider.handle)) return true;
        if (world.intersectionPair(playerCollider, part.collider)) return true;
      }
      return false;
    },
    dispose() {
      world.removeCharacterController(controller);
      world.free();
    }
  };
}
