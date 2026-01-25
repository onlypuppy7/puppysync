import path from 'path';
import { CancelToken, ExecutionManager } from './execution.js';
import { config } from './config.js';
import log from 'puppylog';
import { UI } from './ui.js';

// ================= Backup =================
export class RsyncArgs {
    static base(isDry) {
        const args = [
            '-a',
            '--partial',
            '--partial-dir=.rsync-partial',
            '--stats',
            '--delete',
            '--info=progress2',
            '--human-readable'
        ];
        if (isDry) args.push('--dry-run');
        return args;
    }
}

export class BackupRunner {
    static async run(isAuto, isDry = false, overridePaths = null) {
        const { host, port, user, path: remoteRoot, sshPassword } = config.export();
        const paths = overridePaths ?? (config.backupPaths || []);
        if (!host || !paths.length) return;

        const cancelToken = new CancelToken();

        for (const entry of paths) {
            if (cancelToken.cancelled) break;

            const remoteDir = entry.name || path.basename(entry.localPath);
            const remotePath = path.posix.join(remoteRoot, remoteDir);

            if (!isAuto) {
                log.green(`\nSyncing ${entry.localPath} → ${remotePath}`);
                log.gray('Press Ctrl+T to cancel this operation.\n');
            }

            const args = RsyncArgs.base(isDry);

            const sshCmd = sshPassword
                ? `sshpass -p ${sshPassword} ssh -o StrictHostKeyChecking=no -p ${port || 22}`
                : `ssh -o StrictHostKeyChecking=no -p ${port || 22}`;

            args.push('-e', `"${sshCmd}"`);

            if (entry.exclusions) {
                const parts = entry.exclusions.match(/(?:[^\s"]+|"[^"]*")+/g) || [];
                args.push(...parts);
            }

            args.push(entry.localPath, `${user}@${host}:${remotePath}`);

            await this.retryLoop(args, isAuto, cancelToken);
        }

        if (!isDry && !cancelToken.cancelled) {
            config.lastBackup = Date.now();
        }

        if (!isAuto) {
            await UI.pause();
            UI.main();
        }
    }

    static async retryLoop(args, silent, cancelToken) {
        const MAX = 100;
        const DELAY = 5000;
        let attempt = 0;

        while (attempt <= MAX && !cancelToken.cancelled) {
            const result = await ExecutionManager.run('rsync', args, silent, cancelToken);
            if (result === 0 || result === 'CANCELLED') return;
            attempt++;
            if (attempt <= MAX) {
                log.yellow(`\n[Retry ${attempt}/${MAX}] Retrying in ${DELAY / 1000}s...`);
                await new Promise(r => setTimeout(r, DELAY));
            }
        }

        log.red('\nRsync failed after maximum retries.');
    }
}