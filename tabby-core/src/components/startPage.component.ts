import { Component } from '@angular/core'
import { DomSanitizer } from '@angular/platform-browser'
import * as os from 'os'
import { firstBy } from 'thenby'
import { HomeBaseService } from '../services/homeBase.service'
import { CommandService } from '../services/commands.service'
import { Command, CommandLocation } from '../api/commands'

interface FastfetchRow {
    label: string
    value: string
}

/** @hidden */
@Component({
    selector: 'start-page',
    templateUrl: './startPage.component.pug',
    styleUrls: ['./startPage.component.scss'],
})
export class StartPageComponent {
    version: string
    commands: Command[] = []
    sysHeader = 'luna@wired'
    sysRows: FastfetchRow[] = []
    paletteColors = ['#08080b', '#d48ca0', '#50fa7b', '#f1fa8c', '#8be9fd', '#bd93f9', '#ff79c6', '#f2f2f2']
    lunaAscii = [
        '       _..._       ',
        '     .:::::::.     ',
        '    :::::::::::    ',
        '   :::::::::::::   ',
        '   :::::   :::::   ',
        '   ::::     ::::   ',
        '    ::::. .::::    ',
        '     \':::::::\'     ',
        '       \':::\'       ',
        '   L U N A S H E L L',
    ].join('\n')

    constructor (
        private domSanitizer: DomSanitizer,
        public homeBase: HomeBaseService,
        commands: CommandService,
    ) {
        this.loadSysInfo()
        commands.getCommands({}).then(c => {
            this.commands = c.filter(x => x.locations.includes(CommandLocation.StartPage))
            this.commands.sort(firstBy(x => x.weight ?? 0))
        })
    }

    private loadSysInfo () {
        try {
            const user = os.userInfo().username || 'user'
            const host = os.hostname() || 'wired'
            const totalGb = (os.totalmem() / (1024 ** 3)).toFixed(1)
            const usedGb = ((os.totalmem() - os.freemem()) / (1024 ** 3)).toFixed(1)
            const cpus = os.cpus()
            const cpuModel = cpus[0]?.model?.replace(/\s+/g, ' ').trim() || 'CPU'
            this.sysHeader = `${user}@${host}`
            this.sysRows = [
                { label: 'OS', value: `${os.type()} ${os.release()} (${os.arch()})` },
                { label: 'Terminal', value: `LunaShell ${this.homeBase.appVersion}` },
                { label: 'CPU', value: `${cpuModel} (${cpus.length})` },
                { label: 'Memory', value: `${usedGb} GiB / ${totalGb} GiB` },
            ]
        } catch {
            this.sysRows = [
                { label: 'Terminal', value: `LunaShell ${this.homeBase.appVersion}` },
            ]
        }
    }

    sanitizeIcon (icon?: string): any {
        return this.domSanitizer.bypassSecurityTrustHtml(icon ?? '')
    }

    // eslint-disable-next-line @typescript-eslint/explicit-module-boundary-types
    buttonsTrackBy (_, btn: Command): any {
        return btn.label + btn.icon
    }
}
