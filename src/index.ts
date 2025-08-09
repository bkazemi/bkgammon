import terminalKit from 'terminal-kit';

import board from './board/core';
import GameEngine from './core/engine';
import CLI from './ui/cli';
import { Player } from './players/player';

const term = terminalKit.terminal;

const engine = new GameEngine(board);
const cli = new CLI(engine);

cli.drawBoard();

function sleep(ms: number): Promise {
  return new Promise(resolve => setTimeout(resolve, ms));
}

function startGame(): void {
  term.clear();
  term.moveTo(0, term.height-1)('start game? [Y|n] ');

  term.yesOrNo({yes: ['y' , 'ENTER'], no: ['n']}, function(error, result) {
    if (result) {
      const { players } = cli.engine;

      for (const p of players)
        p.rollDice(true);

      while (players[0].dice[0] === players[1].dice[0]) {
        cli.writeTo(`both players rolled a ${players[0].dice[0]}, rerolling..`, term.height-1);

        for (const p of players)
          p.rollDice(true);
      }

      if (players[0].dice > players[1].dice) {
        players[0].dice = players[1].dice.concat(players[1].dice);
        engine.curPlayer = players[0];

        cli.writeTo(`${players[0].color} won roll: ${players[0].dice}`, term.height-2);
      } else {
        players[1].dice = players[1].dice.concat(players[0].dice);
        engine.curPlayer = players[1];

        cli.writeTo(`${players[1].color} won roll: ${players[1].dice}`, term.height-2);
      }

      setTimeout(() => {
        term.eraseLine()
        cli.drawBoard();
        cli.initKeyHandler();
      }, 1000);
    } else {
      term.grabInput(false);
      setTimeout(function() { process.exit() }, 100);
    }
  });
}

startGame();
