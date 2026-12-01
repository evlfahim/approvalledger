#!/usr/bin/env node
import { CORE_VERSION } from '@approvalledger/core';
const args = process.argv.slice(2);
const cmd = args[0];
if (cmd === '--version' || cmd === '-v') {
    console.log(CORE_VERSION);
}
else if (cmd === '--help' || cmd === '-h' || !cmd) {
    console.log('Usage: approvalledger <command>');
    console.log('Commands: --version, --help');
}
else {
    console.error(`Unknown command: ${cmd}`);
    process.exit(1);
}
