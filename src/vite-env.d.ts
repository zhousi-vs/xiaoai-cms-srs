/// <reference types="vite/client" />

declare module "d3-force" {
  export interface SimNode {
    index?: number;
    x?: number;
    y?: number;
    vx?: number;
    vy?: number;
    fx?: number | null;
    fy?: number | null;
  }
  export interface SimLink<N> {
    source: N | string | number;
    target: N | string | number;
  }
  export interface Simulation<N extends SimNode> {
    alphaTarget(n: number): this;
    restart(): this;
    stop(): this;
    tick(iterations?: number): this;
    on(type: "tick", listener: () => void): this;
    nodes(nodes: N[]): this;
    force(name: string, force: unknown): this;
  }
  export function forceSimulation<N extends SimNode>(nodes?: N[]): Simulation<N>;
  export function forceLink<N extends SimNode>(links?: SimLink<N>[]): {
    id(fn: (d: N) => string): ReturnType<typeof forceLink<N>>;
    distance(n: number): ReturnType<typeof forceLink<N>>;
    strength(n: number): ReturnType<typeof forceLink<N>>;
  };
  export function forceManyBody(): { strength(n: number): any };
  export function forceCenter(x?: number, y?: number): unknown;
  export function forceX(x?: number): { strength(n: number): any };
  export function forceY(y?: number): { strength(n: number): any };
  export function forceCollide(): { radius(n: number): any };
}
