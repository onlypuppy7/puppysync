import Config from 'puppyconfig';
import path from 'path';

// ================= Config =================
export const config = new Config({
    configPath: path.join('store', 'config.json'),
});