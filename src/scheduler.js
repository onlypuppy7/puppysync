import { config } from './config.js';
import { BackupRunner } from './backup.js';
import log from 'puppylog';

// ================= Scheduler =================

export class Scheduler {
    static getNextRun() {
        const day = config.backupDay;
        const time = config.backupTime;
        if (day === undefined || !time) return null;

        const [h, m] = time.split(':').map(Number);
        const now = new Date();
        const target = new Date(now);
        target.setHours(h, m, 0, 0);

        let diff = day - now.getDay();
        if (diff < 0 || (diff === 0 && target <= now)) diff += 7;
        target.setDate(now.getDate() + diff);
        return target.getTime();
    }

    static start() {
        (async ()=>{
            const next = this.getNextRun();
            if (next) {
                config.nextRun = next;
                log.magenta(`[Auto-Scheduler] Next backup scheduled for ${new Date(next).toLocaleString()}`);
            } else {
                delete config.nextRun;
                log.magenta('[Auto-Scheduler] No backup schedule set');
            }
        })();
        setInterval(async () => {
            config.load();
            if (!config.autoBackup) return;

            const next = config.nextRun ?? this.getNextRun();
            if (!next || Date.now() < next) return;

            log.magenta('\n[Auto-Scheduler] Running scheduled backup');
            await BackupRunner.run();
            config.lastBackup = Date.now();
            config.nextRun = next + 7 * 24 * 60 * 60 * 1000;
            log.magenta('[Auto-Scheduler] Done');
        }, 60_000);
    }
}