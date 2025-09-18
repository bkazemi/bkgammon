import type { PlayerColor } from '../core/types';
import log from '../log/log';

export default class Point {
  constructor(
    public color: PlayerColor | '',
    public count: number,
    public index: number,
  ) {}

  isEmpty(): boolean {
    return this.count == 0;
  }

  // XXX: maybe add swap on capture logic here instead
  addChecker(p?: Player): void {
    log.debug(`add ${p?.color} checker at ${this.index} | ${this.count} => ${this.count + 1}\n`);

    this.count++;

    if (p)
      this.color = p.color;
  }

  removeChecker(): void {
    log.debug(`rm ${this.color} checker at ${this.index} | ${this.count} => ${Math.max(0, this.count - 1)}\n`);

    this.count = Math.max(0, --this.count);

    if (!this.count)
      this.color = undefined;
  }
}
