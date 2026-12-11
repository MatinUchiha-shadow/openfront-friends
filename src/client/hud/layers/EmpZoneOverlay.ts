import { Cell } from "@openfront/engine-api/game/GameTypes";
import { LitElement, html } from "lit";
import { customElement } from "lit/decorators.js";
import { Controller } from "../../Controller";
import { TransformHandler } from "../../TransformHandler";
import { GameView } from "../../view";

/** How often the markers are rebuilt, in ms. Positions follow the camera. */
const UPDATE_MS = 100;
/** Markers further than this outside the viewport are skipped. */
const OFFSCREEN_MARGIN_PX = 60;
/** Most markers drawn at once, so a huge EMP cannot flood the screen. */
const MAX_MARKERS = 400;

interface EmpMarker {
  x: number;
  y: number;
  text: string;
  key: string;
}

function sameMarkers(a: EmpMarker[], b: EmpMarker[]): boolean {
  if (a.length !== b.length) return false;
  for (let i = 0; i < a.length; i++) {
    if (a[i].x !== b[i].x || a[i].y !== b[i].y || a[i].text !== b[i].text) {
      return false;
    }
  }
  return true;
}

/**
 * Draws a small blue badge over every structure that an EMP turned off, with
 * the time until its power comes back. Positions are screen space, so the
 * badges sit on the structures while the camera moves.
 */
@customElement("emp-zone-overlay")
export class EmpZoneOverlay extends LitElement implements Controller {
  public game: GameView;
  public transformHandler: TransformHandler;

  private markers: EmpMarker[] = [];
  private frame = 0;
  private lastUpdateMs = 0;

  createRenderRoot() {
    this.style.position = "fixed";
    this.style.inset = "0";
    this.style.zIndex = "600";
    this.style.pointerEvents = "none";
    this.style.overflow = "hidden";
    return this;
  }

  init() {
    cancelAnimationFrame(this.frame);
    this.lastUpdateMs = 0;
    this.frame = requestAnimationFrame(this.loop);
    return () => this.dispose();
  }

  dispose() {
    cancelAnimationFrame(this.frame);
    this.frame = 0;
    this.markers = [];
    this.requestUpdate();
  }

  /** The game tick does not move the badges: the loop below does. */
  tick() {}

  private loop = () => {
    this.frame = requestAnimationFrame(this.loop);
    const now = performance.now();
    if (now - this.lastUpdateMs < UPDATE_MS) return;
    this.lastUpdateMs = now;
    this.updateMarkers();
  };

  private updateMarkers() {
    if (!this.game || !this.transformHandler) return;
    const next: EmpMarker[] = [];
    const ticks = this.game.ticks();
    for (const target of this.game.empMarkerTargets()) {
      if (next.length >= MAX_MARKERS) break;
      const screen = this.transformHandler.worldToScreenCoordinates(
        new Cell(target.x + 0.5, target.y + 0.5),
      );
      if (
        screen.x < -OFFSCREEN_MARGIN_PX ||
        screen.y < -OFFSCREEN_MARGIN_PX ||
        screen.x > window.innerWidth + OFFSCREEN_MARGIN_PX ||
        screen.y > window.innerHeight + OFFSCREEN_MARGIN_PX
      ) {
        continue;
      }
      const seconds = Math.max(0, Math.ceil((target.untilTick - ticks) / 10));
      const mm = Math.floor(seconds / 60);
      const ss = String(seconds % 60).padStart(2, "0");
      next.push({
        x: Math.round(screen.x),
        y: Math.round(screen.y),
        text: `${mm}:${ss}`,
        key: `${target.x},${target.y}`,
      });
    }
    if (sameMarkers(this.markers, next)) return;
    this.markers = next;
    this.requestUpdate();
  }

  render() {
    return html`
      ${this.markers.map(
        (marker) => html`
          <div
            class="absolute flex -translate-x-1/2 -translate-y-full items-center gap-1 rounded bg-blue-600/90 px-1.5 py-0.5 text-xs font-bold leading-none text-white shadow-lg tabular-nums"
            style="left:${marker.x}px;top:${marker.y - 6}px"
          >
            <span aria-hidden="true">⚡</span>
            <span>${marker.text}</span>
          </div>
        `,
      )}
    `;
  }
}
