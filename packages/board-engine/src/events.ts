/** 极简类型化事件总线；引擎通过注入 emit 暴露事件，不依赖 DOM。 */
export type Listener<T> = (payload: T) => void;
export interface Emitter<T extends Record<string, unknown>> {
  on<K extends keyof T>(type: K, listener: Listener<T[K]>): () => void;
  off<K extends keyof T>(type: K, listener: Listener<T[K]>): void;
  emit<K extends keyof T>(type: K, payload: T[K]): void;
}
export function createEmitter<T extends Record<string, unknown>>(): Emitter<T> {
  const map = new Map<keyof T, Set<Listener<never>>>();
  return {
    on(type, listener) {
      const set = map.get(type) ?? new Set<Listener<never>>();
      set.add(listener as Listener<never>); map.set(type, set);
      return () => this.off(type, listener);
    },
    off(type, listener) { map.get(type)?.delete(listener as Listener<never>); },
    emit(type, payload) { map.get(type)?.forEach((fn) => (fn as Listener<typeof payload>)(payload)); },
  };
}
export interface EngineEvents extends Record<string, unknown> {
  "scene:changed": { rev: number };
  "interaction:state": { state: string; previous: string };
  "connector:preview": { from: { x: number; y: number }; to: { x: number; y: number } };
  "connector:commit": { id: string };
}
