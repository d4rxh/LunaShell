import * as path from 'path'
import { Injectable } from '@angular/core'
import { Platform, ConfigService, HostAppService } from 'lunashell-core'

import { Shell } from 'lunashell-local'
import { WindowsBaseShellProvider, safeRegistryCall } from './windowsBase'

/* eslint-disable block-scoped-var */

try {
    var wnr = require('windows-native-registry') // eslint-disable-line @typescript-eslint/no-var-requires, no-var
} catch { }

/** @hidden */
@Injectable()
export class GitBashShellProvider extends WindowsBaseShellProvider {
    // eslint-disable-next-line @typescript-eslint/no-useless-constructor
    constructor (
        hostApp: HostAppService,
        config: ConfigService,
    ) {
        super(hostApp, config)
    }

    async provide (): Promise<Shell[]> {
        if (this.hostApp.platform !== Platform.Windows) {
            return []
        }

        let gitBashExe: string|null = null
        if (wnr?.getRegistryValue) {
            const gitBashRoot =
                safeRegistryCall<string|null>(() => wnr.getRegistryValue(wnr.HK.LM, 'Software\\GitForWindows', 'InstallPath'), null) ||
                safeRegistryCall<string|null>(() => wnr.getRegistryValue(wnr.HK.CU, 'Software\\GitForWindows', 'InstallPath'), null)
            if (gitBashRoot) {
                gitBashExe = path.join(gitBashRoot, 'bin', 'bash.exe')
            }
        }

        if (!gitBashExe) {
            for (const candidate of [
                `${process.env.ProgramFiles}\\Git\\bin\\bash.exe`,
                `${process.env['ProgramFiles(x86)']}\\Git\\bin\\bash.exe`,
                `${process.env.LOCALAPPDATA}\\Programs\\Git\\bin\\bash.exe`,
            ]) {
                if (await this.fileExists(candidate)) {
                    gitBashExe = candidate
                    break
                }
            }
        }

        if (!gitBashExe) {
            return []
        }

        return [{
            id: 'git-bash',
            name: 'Git Bash',
            command: gitBashExe,
            args: ['--login', '-i'],
            icon: require('../icons/git-bash.svg'),
            env: this.getEnvironment(),
            shellType: 'unix',
        }]
    }
}
