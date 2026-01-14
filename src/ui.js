import { select, input, confirm, checkbox } from '@inquirer/prompts';
import path from 'path';
import { BackupRunner } from './backup.js';
import { config } from './config.js';
import log from 'puppylog';

// ================= UI =================

export class UI {
    static async main() {
        console.clear();
        const last = config.lastBackup;
        log.boldBlue('--- puppysync ---');
        log.gray(`Last backup: ${last ? new Date(last).toLocaleString() : 'Never'}`);

        const choice = await select({
            message: 'Main Menu',
            choices: [
                { name: '🚀 Backup Now', value: 'now' },
                { name: '🧪 Dry Run', value: 'dry' },
                { name: '📂 Manage Backup Paths', value: 'paths' },
                { name: '⚙️  Settings', value: 'settings' }, //need 2 spaces after emoji for alignment, idk why this is an issue
                { name: '❌ Exit', value: 'exit' }
            ]
        });

        if (choice === 'now') return PathUI.select(false);
        if (choice === 'dry') return PathUI.select(true);
        if (choice === 'paths') return PathUI.manage();
        if (choice === 'settings') return SettingsUI.menu();
        process.exit();
    }

    static async pause() {
        await input({ message: 'Press Enter to continue' });
    }
}

// ================= Paths =================

export class PathUI {
    static async select(isDry) {
        const paths = config.backupPaths || [];
        if (!paths.length) return UI.main();

        const selected = await checkbox({
            message: isDry ? 'Select backup paths for dry run' : 'Select backup paths to backup now',
            choices: paths.map((p, i) => ({
                name: `${p.localPath} [${p.name || path.basename(p.localPath)}]`,
                value: i
            }))
        });

        if (!selected.length) return UI.main();
        await BackupRunner.run(false, isDry, selected.map(i => paths[i]));
    }

    static async manage() {
        console.clear();
        const paths = config.backupPaths || [];
        log.boldCyan('--- Managed Backup Paths ---');
        paths.forEach((p, i) => console.log(`${i + 1}. ${p.localPath} [${p.name}]`));
        if (!paths.length) log.dim('(None)');

        const action = await select({
            message: 'Action',
            choices: [
                { name: 'Add Path', value: 'add' },
                { name: 'Edit or Delete', value: 'edit' },
                { name: '🔙', value: 'back' }
            ]
        });

        if (action === 'back') return UI.main();
        if (action === 'add') {
            paths.push({
                localPath: await input({ message: 'Local path:' }),
                name: await input({ message: 'Name:', }),
                exclusions: await input({ message: 'Exclusions:', default: '' })
            });
        }

        if (action === 'edit' && paths.length) {
            const i = await select({
                message: 'Select path',
                choices: paths.map((p, i) => ({ name: p.localPath, value: i }))
            });
            const sub = await select({
                message: 'Action',
                choices: [
                    { name: 'Edit path', value: 'path' },
                    { name: 'Edit name', value: 'name' },
                    { name: 'Edit exclusions', value: 'excl' },
                    { name: 'Delete', value: 'del' }
                ]
            });

            if (sub === 'del') paths.splice(i, 1);
            else {
                const key = sub === 'path' ? 'localPath' : sub === 'name' ? 'name' : 'exclusions';
                paths[i][key] = await input({ message: 'New value', default: paths[i][key] });
            }
        }

        config.backupPaths = paths;
        return this.manage();
    }
}

// ================= Settings =================

export class SettingsUI {
    static async menu() {
        console.clear();
        const days = ['Sunday','Monday','Tuesday','Wednesday','Thursday','Friday','Saturday'];

        const choice = await select({
            message: 'Settings',
            choices: [
                { name: `Host: ${config.host || 'Not set'}`, value: 'host' },
                { name: `Port: ${config.port || 22}`, value: 'port' },
                { name: `User: ${config.user || 'Not set'}`, value: 'user' },
                { name: `SSH Password: ${config.sshPassword ? '******' : 'Not set'}`, value: 'sshPassword' },
                { name: `Remote Path: ${config.path || 'Not set'}`, value: 'path' },
                { name: `Auto Backup: ${config.autoBackup ? 'On' : 'Off'}`, value: 'auto' },
                { name: `Backup Day: ${days[config.backupDay] ?? 'Not set'}`, value: 'day' },
                { name: `Backup Time: ${config.backupTime || 'Not set'}`, value: 'time' },
                { name: '🔙', value: 'back' }
            ]
        });

        if (choice === 'back') return UI.main();
        if (choice === 'auto') config.autoBackup = await confirm({ message: 'Enable auto backup?' });
        else if (choice === 'day') config.backupDay = await select({ message: 'Day', choices: days.map((d,i)=>({name:d,value:i})) });
        else if (choice === 'time') config.backupTime = await input({ message: 'HH:MM', default: '02:00' });
        else config[choice] = await input({ message: 'New value', default: config[choice] });

        delete config.nextRun;
        return this.menu();
    }
}