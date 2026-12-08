/**
 * namespace.yaml 声明模型（B 批起步）。
 * 格式权威：schema/namespace.schema.json；身份/解析规则：docs/audits/declaration/namespace-identity.md。
 */
import { ELEMENT_SHAPES } from "./catalog";

export type NamespaceShape = (typeof ELEMENT_SHAPES)[number];
export type NamespaceLine = "solid" | "dashed" | "dotted";
export type NamespaceArrow = "none" | "target" | "both";

export interface NamespaceElementDecl {
  kind: string;
  shape?: NamespaceShape;
}

export interface NamespaceRelationDecl {
  kind: string;
  line?: NamespaceLine;
  arrow?: NamespaceArrow;
  /** 开放角色词表（示例声明，可自定义） */
  roles?: string[];
  /** 允许的源元素 kind；省略=不限 */
  from?: string[];
  /** 允许的目标元素 kind；省略=不限 */
  to?: string[];
}

export interface NamespaceProjection {
  intent: string[];
  impl: string[];
  /** 可选：kind → L0–L4 投影层级 */
  level?: Record<string, string>;
}

export interface NamespaceDiagramRelation {
  kind: string;
  /** 对称图间关系（v0 仅记录，不推导传递性） */
  symmetric?: boolean;
  description?: string;
}

/** 一个 namespace.yaml 的完整声明（六段；可选段缺省=空/未声明） */
export interface NamespaceDef {
  namespace: string;
  version?: string;
  extends?: string;
  title?: string;
  elements: NamespaceElementDecl[];
  relations: NamespaceRelationDecl[];
  requiredProps: Record<string, string[]>;
  propEnums: Record<string, Record<string, string[]>>;
  contact?: Record<string, string>;
  projection?: NamespaceProjection;
  diagramRelations?: NamespaceDiagramRelation[];
}

export interface NamespaceKindEntry {
  namespace: string;
  element?: NamespaceElementDecl;
  relation?: NamespaceRelationDecl;
}

/** 项目级合并后的词表（kind 以 "<namespace>::<kind>" 全限定为键） */
export interface MergedNamespace {
  refs: string[];
  elements: Record<string, NamespaceKindEntry>;
  relations: Record<string, NamespaceKindEntry>;
  /** kind → 声明它的 namespace 列表（裸名歧义检测） */
  elementIndex: Record<string, string[]>;
  relationIndex: Record<string, string[]>;
  requiredProps: Record<string, string[]>;
  propEnums: Record<string, Record<string, string[]>>;
  contact: Record<string, string>;
  projection: NamespaceProjection | null;
  diagramRelations: NamespaceDiagramRelation[];
}

/** lookupKind 结果：命中返回 entry；裸名歧义返回 candidates；不存在返回 null */
export interface KindLookup {
  namespace?: string;
  element?: NamespaceElementDecl;
  relation?: NamespaceRelationDecl;
  candidates?: string[];
}
