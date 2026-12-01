/**
 * Zegar gry lokalnej, który można wstrzymać: na czas pauzy (otwarte „Zakończyć partię?”) czas stoi,
 * po wznowieniu biegnie dalej od tej samej chwili (odliczanie i animacje nie „przeskakują”).
 */
export class PausableClock {
  private offset = 0;                   // łączny czas wszystkich zakończonych pauz
  private pausedAt: number | null = null;

  constructor(private readonly source: () => number) {}

  now(): number {
    return (this.pausedAt ?? this.source()) - this.offset;
  }

  setPaused(paused: boolean): void {
    if (paused && this.pausedAt === null) this.pausedAt = this.source();
    else if (!paused && this.pausedAt !== null) {
      this.offset += this.source() - this.pausedAt;
      this.pausedAt = null;
    }
  }
}
