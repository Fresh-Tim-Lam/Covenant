/** Mindmap 容器骨架：树/布局类型与遍历只做 L1 形状，布局与编辑行为 P3。 */
export const MINDMAP_LAYOUTS = ["left_right", "up_down", "tree_left", "tree_right", "tree_balance", "horizontal_time_line", "vertical_time_line"] as const;
export type MindmapLayout = (typeof MINDMAP_LAYOUTS)[number];
export const MINDMAP_NODE_TYPES = ["mind_map_text", "mind_map_full_round_rect", "mind_map_round_rect"] as const;
export type MindmapNodeType = (typeof MINDMAP_NODE_TYPES)[number];
export interface MindmapRootSpec { layout: MindmapLayout; type: MindmapNodeType; line_style: "curve" | "right_angle" | "round_angle"; collapsed: boolean }
export interface MindmapNodeSpec { parent_id: string; type: MindmapNodeType; z_index: number; layout_position: "up" | "down" | "left" | "right"; collapsed: boolean }
export interface MindmapStub { kind: "mindmap"; layout: MindmapLayout; roots: number; nodes: number; depth: number }
export function mindmapStub(root: MindmapRootSpec, nodes: readonly MindmapNodeSpec[]): MindmapStub {
  const depth = nodes.reduce((max, n) => Math.max(max, n.z_index + 1), 1);
  return { kind: "mindmap", layout: root.layout, roots: 1, nodes: nodes.length + 1, depth };
}
