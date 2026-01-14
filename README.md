# puppysync

Node.js rsync wrapper thing for scheduled or manual file syncing. Useful for file backups and archival.

## Setup

Requirements:
- Node.js, with packages installed:
```bash
npm i
```
- The following Linux packages:
```bash
sudo apt install rsync sshpass
```
- If using Windows, WSL must be installed
- Some server you can ssh into, with mounted storage

## Usage

puppysync consists of two parts, the panel and the service.

To open the panel: `npm run start`

<img src="./image-2.png" alt="image-2" width="30%">

This is where you set backup paths, settings, and manual backups/dry runs.

<img src="./image-1.png" alt="image-1" width="30%">

The service runs the scheduled syncs. Keep this running if you want automated backups:

`npm run service`