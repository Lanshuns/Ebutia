const USER_SCROLL = ['wheel', 'touchmove', 'keydown'] as const;

export class Follower {
  isFollowing = true;
  private rows: HTMLElement[] = [];
  private starts: number[] = [];
  private current = -1;

  constructor(private readonly pane: HTMLElement, private readonly onChange: () => void) {
    for (const type of USER_SCROLL) pane.addEventListener(type, () => this.pause(), { passive: true });
    pane.addEventListener('pointerdown', event => { if (event.target === pane) this.pause(); });
  }

  track(rows: HTMLElement[], starts: number[]): void {
    this.rows = rows;
    this.starts = starts;
    this.current = -1;
    this.isFollowing = true;
  }

  get hasRows(): boolean {
    return this.rows.length > 0;
  }

  mark(seconds: number): void {
    const next = this.starts.findLastIndex(start => start <= seconds);
    if (next === this.current) return;
    this.rows[this.current]?.removeAttribute('aria-current');
    this.rows[next]?.setAttribute('aria-current', 'true');
    this.current = next;
    if (this.isFollowing) this.show();
  }

  sync(): void {
    this.isFollowing = true;
    this.show();
    this.onChange();
  }

  private pause(): void {
    if (!this.isFollowing || !this.hasRows) return;
    this.isFollowing = false;
    this.onChange();
  }

  private show(): void {
    const row = this.rows[this.current];
    if (row) this.pane.scrollTo({ top: row.offsetTop - this.pane.clientHeight / 3, behavior: 'smooth' });
  }
}
