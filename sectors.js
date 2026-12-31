export const SECTOR_CONFIGS = {
  avengers: {
    id: "avengers",
    label: "AVENGERS TOWER",
    route: "forward",
    fog: 0x7b92a6,
    skyTop: "#365673",
    skyMid: "#b8cde0",
    sun: 0xeaf6ff,
    tint: 0x5ae6ff,
    roadScaleX: 0.36,
    sidewalkX: 11.25,
    gravelOffset: 17.5,
    buildingClearance: 32, // wide setback: road -> footpath -> gravel -> buildings
    buildingJitter: 18,
    skipEveryN: 2, // fewer buildings right near the road
    wallIndices: [4, 1, 2],
    gravelColor: 0x6d6459,
  },
  empire: {
    id: "empire",
    label: "EMPIRE AVE",
    route: "left",
    fog: 0xa58a72,
    skyTop: "#3f5368",
    skyMid: "#d8a06a",
    sun: 0xffe4b5,
    tint: 0xe8b34b,
    roadScaleX: 0.4,
    sidewalkX: 12.2,
    gravelOffset: 15.5,
    buildingClearance: 21,
    buildingJitter: 10,
    skipEveryN: 0, // denser stepped brick & limestone canyon
    wallIndices: [0, 1, 5, 3],
    gravelColor: 0x5b5248,
  },
  downtown: {
    id: "downtown",
    label: "DOWNTOWN BRG",
    route: "right",
    fog: 0x566c75,
    skyTop: "#253947",
    skyMid: "#88aab8",
    sun: 0xd4ebf5,
    tint: 0x7ef9ff,
    roadScaleX: 0.34,
    sidewalkX: 11.5,
    gravelOffset: 19.0,
    buildingClearance: 27,
    buildingJitter: 15,
    skipEveryN: 3,
    wallIndices: [4, 2, 6],
    gravelColor: 0x4b5257,
  },
};

export function nextSectorId(currentId, dir) {
  if (dir === "left") return "avengers";
  if (dir === "right") return currentId === "empire" ? "downtown" : "empire";
  return currentId === "avengers" ? "empire" : "avengers";
}

export function applyStreetLayout(THREE, {
  sector,
  buildings,
  road,
  sidewalks,
  gravelStrips,
  walls,
  rand,
}) {
  if (road) road.scale.x = sector.roadScaleX;

  sidewalks.forEach((path, idx) => {
    const side = idx === 0 ? -1 : 1;
    path.position.x = side * sector.sidewalkX;
  });

  gravelStrips.forEach((strip, idx) => {
    const side = idx === 0 ? -1 : 1;
    strip.position.x = side * sector.gravelOffset;
    strip.material.color.setHex(sector.gravelColor);
  });

  buildings.forEach((b, i) => {
    const side = i % 2 === 0 ? -1 : 1;
    const w = b.userData.width || 9;
    const sparseHide = sector.skipEveryN > 0 && i % sector.skipEveryN === 0;
    const extraSetback = sparseHide ? 46 : rand(0, sector.buildingJitter);
    b.position.x = side * (sector.buildingClearance + w * 0.5 + extraSetback);
    b.visible = !sparseHide || Math.abs(b.position.z) > 130;

    const wallIdx = sector.wallIndices[i % sector.wallIndices.length];
    if (walls[wallIdx]) {
      b.traverse((child) => {
        if (child.isMesh && child.geometry?.type === "BoxGeometry" && child.material?.map) {
          child.material = walls[wallIdx];
        }
      });
    }
  });
}
