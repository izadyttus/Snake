import { execSync } from 'node:child_process';
import path from 'node:path';

/** Buduje testowy snake.html (client/dist-local-test, maxTurns 3) przed testami gry lokalnej. */
export default function globalSetup(): void {
  execSync('npm run build:local -w client', {
    cwd: path.resolve(__dirname, '..'),
    env: { ...process.env, SNAKE_LOCAL_TEST: '1' },
    stdio: 'inherit',
  });
}
