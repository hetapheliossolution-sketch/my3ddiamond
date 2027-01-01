/** Center-stone STLs in `public/hdris/dimonds`. Ids stay stable; labels are the cut names. */
export const CENTER_DIAMOND_SHAPES = [
  { id: "round", label: "Round", file: "round.stl" },
  { id: "ovak", label: "Oval", file: "ovak.stl" },
  { id: "pear", label: "Pear", file: "pear.stl" },
  { id: "marquies", label: "Marquise", file: "marquies.stl" },
  { id: "cushion", label: "Cushion", file: "cushion.stl" },
  { id: "prince", label: "Princess", file: "prince.stl" },
  // The STL files are named opposite to their actual cut: radient.stl holds the
  // emerald step cut and emrald.stl holds the brilliant radiant. Cross them so
  // each label shows the right stone.
  { id: "emrald", label: "Emerald", file: "radient.stl" },
  { id: "assher", label: "Asscher", file: "assher.stl" },
  { id: "radient", label: "Radiant", file: "emrald.stl" },
  { id: "heart", label: "Heart", file: "heart.stl" },
  { id: "hexagon", label: "Hexagon", file: "hexagon.stl" },
  { id: "shield", label: "Shield", file: "shield.stl" },
  { id: "straight-baguette", label: "Straight Baguette", file: "straight baguette .stl" },
  { id: "tapered-baguette", label: "Tapered Baguette", file: "tapered baguette cut stl.stl" },
  { id: "trillioncut", label: "Trillion", file: "trillioncut.stl" },
  { id: "trillion-cut", label: "Trillion Outline", file: "trillion cut.stl" },
  // trocut.stl is a lopsided 144-facet model; the detailed triangular brilliant reads as a clean Triangle.
  { id: "trocut", label: "Triangle", file: "trillioncut.stl" },
  { id: "calfs-head", label: "Calf's Head", file: "calf's head cut.stl" },
] as const;

export type CenterDiamondShapeId = (typeof CENTER_DIAMOND_SHAPES)[number]["id"];

/** Long axis up the finger, across the finger, or turned 45°. */
export type CenterDiamondOrientation = "vertical" | "horizontal" | "cross";

/** Open claws, a rim around the girdle, or the original head with only the stone swapped. */
export type CenterDiamondSetting = "prong" | "bezel" | "none";

export const CENTER_DIAMOND_PUBLIC_DIR = "/hdris/dimonds";

export function isCenterDiamondShapeId(value: string | null | undefined): value is CenterDiamondShapeId {
  return CENTER_DIAMOND_SHAPES.some((shape) => shape.id === value);
}

export function centerDiamondShapeById(id: CenterDiamondShapeId) {
  const shape = CENTER_DIAMOND_SHAPES.find((item) => item.id === id);
  if (!shape) throw new Error(`Unknown center diamond shape: ${id}`);
  return shape;
}

export function centerDiamondShapeUrl(id: CenterDiamondShapeId): string {
  const { file } = centerDiamondShapeById(id);
  return `${CENTER_DIAMOND_PUBLIC_DIR}/${encodeURIComponent(file)}`;
}

/** Every catalog cut is generated, so the picker does not wait on an STL. */
export async function probeCenterDiamondShapes(): Promise<CenterDiamondShapeId[]> {
  return CENTER_DIAMOND_SHAPES.map((shape) => shape.id);
}
