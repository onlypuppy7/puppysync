import { spawn } from 'child_process';
import os from 'os';
import { config } from './config.js';
import log from 'puppylog';

// ================= Execution =================

export class CancelToken {
    constructor() {
        this.cancelled = false;
    }
}

export class ExecutionManager {
    static resolveCommand(cmd, args) {
        const osType = config.osType || 'linux';
        const isWindows = os.platform() === 'win32';
        if (osType === 'wsl' && isWindows) {
            return { cmd: 'wsl', args: [cmd, ...args] };
        }
        return { cmd, args };
    }

    static async run(cmd, args, silent, cancelToken) {
        const resolved = this.resolveCommand(cmd, args);
        const isWindows = os.platform() === 'win32';

        const child = spawn(resolved.cmd, resolved.args, {
            shell: true,
            detached: !isWindows
        });

        const cleanup = () => {
            process.stdin.off('data', onKey);
            if (process.stdin.isRaw) process.stdin.setRawMode(false);
            process.stdin.pause();
        };

        const onKey = (chunk) => {
            if (chunk.toString() === '\x14') {
                cancelToken.cancelled = true;
                log.red('\nAction cancelled by user!');
                cleanup();
                if (isWindows) {
                    spawn('taskkill', ['/PID', child.pid.toString(), '/T', '/F'], { stdio: 'ignore' });
                } else {
                    try { process.kill(-child.pid, 'SIGINT'); } catch {}
                }
            }
        };

        process.stdin.setRawMode(true);
        process.stdin.resume();
        process.stdin.on('data', onKey);

        return new Promise(resolve => {
            child.stdout.on('data', d => !silent && process.stdout.write(d));
            child.stderr.on('data', d => !silent && log.red(d.toString()));

            child.on('close', code => {
                cleanup();
                if (cancelToken.cancelled) resolve('CANCELLED');
                else resolve(code);
            });
        });
    }
}