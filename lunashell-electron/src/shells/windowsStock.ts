import * as path from 'path'
import { Injectable } from '@angular/core'
import { HostAppService, Platform, ConfigService } from 'lunashell-core'
import { ElectronService } from '../services/electron.service'

import { Shell } from 'lunashell-local'
import { WindowsBaseShellProvider } from './windowsBase'

/** @hidden */
@Injectable()
export class WindowsStockShellsProvider extends WindowsBaseShellProvider {
    constructor (
        hostApp: HostAppService,
        config: ConfigService,
        private electron: ElectronService,
    ) {
        super(hostApp, config)
    }

    async provide (): Promise<Shell[]> {
        if (this.hostApp.platform !== Platform.Windows) {
            return []
        }

        const clinkFileName = `clink_${process.arch}.exe`
        const exeDir = path.dirname(this.electron.app.getPath('exe'))
        const clinkCandidates = [
            path.join((process as any).resourcesPath ?? path.join(exeDir, 'resources'), 'extras', 'clink', clinkFileName),
            path.join(exeDir, 'resources', 'extras', 'clink', clinkFileName),
            path.join(exeDir, '..', '..', '..', 'extras', 'clink', clinkFileName),
            path.join(this.electron.app.getAppPath(), '..', 'extras', 'clink', clinkFileName),
        ]

        let clinkPath: string|null = null
        for (const candidate of clinkCandidates) {
            if (await this.fileExists(candidate)) {
                clinkPath = candidate
                break
            }
        }

        const cmdCommand = process.env.COMSPEC || 'cmd.exe'
        const shells: Shell[] = []

        if (clinkPath) {
            shells.push({
                id: 'clink',
                name: 'CMD (clink)',
                command: cmdCommand,
                args: ['/k', clinkPath, 'inject'],
                env: {
                    // Tell clink not to emulate ANSI handling
                    WT_SESSION: '0',
                },
                icon: require('../icons/clink.svg'),
                shellType: 'cmd',
            })
        }

        shells.push({
            id: 'cmd',
            name: 'CMD (stock)',
            command: cmdCommand,
            env: {},
            icon: require('../icons/cmd.svg'),
            shellType: 'cmd',
        })

        const powershellPath = await this.findExecutable([
            `${process.env.SystemRoot}\\System32\\WindowsPowerShell\\v1.0\\powershell.exe`,
            `${process.env.SystemRoot}\\System32\\powershell.exe`,
        ], 'powershell.exe')
        if (powershellPath) {
            shells.push({
                id: 'powershell',
                name: 'PowerShell',
                command: powershellPath,
                args: ['-nologo'],
                icon: require('../icons/powershell.svg'),
                env: this.getEnvironment(),
                shellType: 'powershell',
            })
        }

        return shells
    }
}
