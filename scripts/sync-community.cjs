'use strict';
// Build-time only. No network access or changes to the invitation itself.
const fs = require('node:fs');
const path = require('node:path');
const {supportDiscordUrl,expiresAt} = require('../config/community.json');
if (!/^https:\/\/discord\.gg\/[A-Za-z0-9-]+$/.test(supportDiscordUrl) ||
  (expiresAt !== null && (!/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(Z|[-+]\d\d:\d\d)$/.test(expiresAt) ||
  !Number.isFinite(Date.parse(expiresAt))))) throw Error('Invalid community settings');
const file=path.resolve(__dirname,'../js/navigation.js');
const source=fs.readFileSync(file,'utf8');
const deadline = expiresAt === null ? 'Infinity' : "Date.parse('"+expiresAt+"')";
const expected=source.replace(/const invite = '[^']+';/, "const invite = '"+supportDiscordUrl+"';")
  .replace(/const expiresAt = [^;]+;/, 'const expiresAt = '+deadline+';');
if(!expected.includes(supportDiscordUrl)||!expected.includes('const expiresAt = '+deadline+';'))throw Error('Navigation constants missing');
if(source!==expected){
 if(!process.argv.includes('--apply'))throw Error('Run npm run build:community first');
 fs.writeFileSync(file,expected);
}
console.log('Community projection checked. No remote changes.');
