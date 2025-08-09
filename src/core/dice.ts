export type Dice = [number, number] | [number] | [];

export function rollDice(one?: bool): Dice {
  if (one)
    return [rand()];

  return [rand(), rand()];
}

const rand = () => Math.floor(Math.random() * 6) + 1;
