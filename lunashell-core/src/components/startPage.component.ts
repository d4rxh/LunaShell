import { Component, OnInit } from '@angular/core'
import { DomSanitizer } from '@angular/platform-browser'
import * as os from 'os'
import { firstBy } from 'thenby'
import { HomeBaseService } from '../services/homeBase.service'
import { CommandService } from '../services/commands.service'
import { ConfigService } from '../services/config.service'
import { NotificationsService } from '../services/notifications.service'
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
export class StartPageComponent implements OnInit {
    version: string
    commands: Command[] = []
    sysHeader = 'luna@wired'
    sysRows: FastfetchRow[] = []
    paletteColors = ['#08080b', '#d48ca0', '#50fa7b', '#f1fa8c', '#8be9fd', '#bd93f9', '#ff79c6', '#f2f2f2']

    constructor (
        private domSanitizer: DomSanitizer,
        public homeBase: HomeBaseService,
        private commandsService: CommandService,
        private config: ConfigService,
        private notifications: NotificationsService,
    ) {
        this.loadSysInfo()
    }

    async runCommand (command: Command) {
        try {
            await command.run?.()
        } catch (err) {
            console.error('Command failed:', command.id, err)
            this.notifications.error('Command failed', String((err as any)?.message ?? err))
        }
    }

    async ngOnInit () {
        try {
            await this.config.ready$.toPromise()
            const c = await this.commandsService.getCommands({})
            this.commands = c.filter(x => x.locations.includes(CommandLocation.StartPage))
            this.commands.sort(firstBy(x => x.weight ?? 0))
        } catch (err) {
            console.error('StartPage failed to load commands:', err)
        }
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
