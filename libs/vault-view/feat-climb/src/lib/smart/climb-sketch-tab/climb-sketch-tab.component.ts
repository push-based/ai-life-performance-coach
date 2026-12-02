import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  type ElementRef,
  inject,
  signal,
  viewChild,
} from '@angular/core';
import {
  ClimbStore,
  ShellStore,
  type SketchResultDto,
} from '@ai-coach/vault-view-data-access';
import {
  ButtonAtomComponent,
  ResultPanelAtomComponent,
  SegmentedGroupMoleculeComponent,
  type SegmentedOption,
} from '@ai-coach/vault-view-ui';
import { sketchImageHref } from '@ai-coach/vault-view-util';

interface Stroke {
  erase: boolean;
  points: [number, number, number][];
}

@Component({
  selector: 'vault-climb-sketch-tab-smart',
  imports: [
    ButtonAtomComponent,
    ResultPanelAtomComponent,
    SegmentedGroupMoleculeComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    '(window:resize)': 'onResize()',
  },
  templateUrl: './climb-sketch-tab.component.html',
  styleUrl: './climb-sketch-tab.component.css',
})
export class ClimbSketchTabSmartComponent {
  public readonly store = inject(ClimbStore);
  private readonly shell = inject(ShellStore);
  private readonly padRef = viewChild<ElementRef<HTMLCanvasElement>>('pad');

  public readonly toolOptions: readonly SegmentedOption<'pen' | 'eraser'>[] = [
    { value: 'pen', label: 'Pen' },
    { value: 'eraser', label: 'Eraser' },
  ];

  public readonly eraser = signal(false);
  public readonly selectedTarget = signal<string | null>(null);
  public readonly preview = signal<SketchResultDto | null>(null);
  public readonly notice = signal<{ text: string; isError: boolean } | null>(
    null,
  );

  public readonly activeTarget = computed(
    () =>
      this.selectedTarget() ??
      this.store.selected() ??
      this.store.sketchTargets()[0]?.value ??
      '',
  );

  public readonly reversedSketches = computed(() =>
    (this.store.data()?.sketches ?? []).slice().reverse(),
  );

  private strokes: Stroke[] = [];
  private current: Stroke | null = null;
  private pendingPng = '';

  constructor() {
    effect(() => {
      this.shell.theme();
      if (this.padRef()) {
        this.resizeCanvas();
        this.paint(false);
      }
    });
  }

  public onResize(): void {
    this.resizeCanvas();
    this.paint(false);
  }

  public onPointerDown(ev: PointerEvent): void {
    const canvas = this.padRef()?.nativeElement;
    if (!canvas) return;
    canvas.setPointerCapture(ev.pointerId);
    this.current = { erase: this.eraser(), points: [this.pointOf(canvas, ev)] };
    this.strokes.push(this.current);
    this.paint(false);
  }

  public onPointerMove(ev: PointerEvent): void {
    const canvas = this.padRef()?.nativeElement;
    if (!canvas || !this.current) return;
    this.current.points.push(this.pointOf(canvas, ev));
    this.paint(false);
  }

  public onPointerEnd(): void {
    this.current = null;
  }

  public undo(): void {
    this.strokes.pop();
    this.paint(false);
  }

  public clear(): void {
    this.strokes = [];
    this.paint(false);
  }

  public async saveSketch(): Promise<void> {
    this.notice.set(null);
    this.preview.set(null);
    if (!this.strokes.length) {
      this.notice.set({ text: 'Draw something first.', isError: false });
      return;
    }
    const canvas = this.padRef()?.nativeElement;
    if (!canvas) return;
    this.paint(true);
    this.pendingPng = canvas.toDataURL('image/png');
    this.paint(false);
    const res = await this.store.postSketch(
      this.activeTarget(),
      this.pendingPng,
    );
    this.preview.set(res);
  }

  public async confirmSave(): Promise<void> {
    const res = await this.store.postSketch(
      this.activeTarget(),
      this.pendingPng,
      true,
    );
    if (res.executed) {
      this.strokes = [];
      this.paint(false);
      this.preview.set(null);
      this.notice.set({ text: `Saved ${res.path}`, isError: false });
      await this.store.load();
    } else {
      this.preview.set(res);
    }
  }

  public sketchSrc(path: string): string {
    return sketchImageHref(path);
  }

  public kbOf(bytes?: number): number {
    return Math.round((bytes ?? 0) / 1024);
  }

  private resizeCanvas(): void {
    const canvas = this.padRef()?.nativeElement;
    if (!canvas) return;
    const ratio = globalThis.devicePixelRatio || 1;
    const targetW = Math.round(canvas.clientWidth * ratio);
    const targetH = Math.round(canvas.clientHeight * ratio);
    if (targetW > 0 && targetH > 0 && canvas.width !== targetW) {
      canvas.width = targetW;
      canvas.height = targetH;
    }
  }

  private pointOf(
    canvas: HTMLCanvasElement,
    ev: PointerEvent,
  ): [number, number, number] {
    const rect = canvas.getBoundingClientRect();
    return [ev.clientX - rect.left, ev.clientY - rect.top, ev.pressure || 0.5];
  }

  private paint(forExport: boolean): void {
    const canvas = this.padRef()?.nativeElement;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const ratio = canvas.width / Math.max(1, canvas.clientWidth);
    const css = getComputedStyle(document.documentElement);
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = forExport
      ? '#ffffff'
      : css.getPropertyValue('--canvas').trim() || '#0b101b';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    for (const s of this.strokes) {
      ctx.strokeStyle = s.erase
        ? ctx.fillStyle
        : forExport
          ? '#0f172a'
          : css.getPropertyValue('--ink').trim();
      ctx.lineWidth = s.erase ? 22 : 3;
      ctx.beginPath();
      s.points.forEach(([x, y], i) =>
        i ? ctx.lineTo(x, y) : ctx.moveTo(x, y),
      );
      if (s.points.length === 1) {
        ctx.lineTo(s.points[0][0] + 0.1, s.points[0][1]);
      }
      ctx.stroke();
    }
  }
}
