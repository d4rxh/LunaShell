/* eslint-disable @typescript-eslint/explicit-module-boundary-types */
import { Component, Input, HostListener, HostBinding, ViewChildren, ViewChild, OnDestroy } from '@angular/core'
import { DomSanitizer, SafeResourceUrl, SafeUrl } from '@angular/platform-browser'
import * as os from 'os'
import { trigger, style, animate, transition, state } from '@angular/animations'
import { NgbDropdown, NgbModal } from '@ng-bootstrap/ng-bootstrap'
import { CdkDragDrop } from '@angular/cdk/drag-drop'

import { HostAppService, Platform } from '../api/hostApp'
import { HotkeysService } from '../services/hotkeys.service'
import { Logger, LogService } from '../services/log.service'
import { ConfigService } from '../services/config.service'
import { ThemesService } from '../services/themes.service'
import { UpdaterService } from '../services/updater.service'
import { CommandService } from '../services/commands.service'
import { NotificationsService } from '../services/notifications.service'

import { BaseTabComponent } from './baseTab.component'
import { SafeModeModalComponent } from './safeModeModal.component'
import { TabBodyComponent } from './tabBody.component'
import { SplitTabComponent } from './splitTab.component'
import { AppService, Command, CommandLocation, FileTransfer, HostWindowService, PlatformService } from '../api'

function makeTabAnimation (dimension: string, size: number) {
    return [
        state('in', style({
            'flex-basis': '{{size}}',
            [dimension]: '{{size}}',
        }), {
            params: { size: `${size}px` },
        }),
        transition(':enter', [
            style({
                'flex-basis': '1px',
                [dimension]: '1px',
            }),
            animate('250ms ease-out', style({
                'flex-basis': '{{size}}',
                [dimension]: '{{size}}',
            })),
        ]),
        transition(':leave', [
            style({
                'flex-basis': 'auto',
                'padding-left': '*',
                'padding-right': '*',
                [dimension]: '*',
            }),
            animate('250ms ease-in-out', style({
                'padding-left': 0,
                'padding-right': 0,
                [dimension]: '0',
            })),
        ]),
    ]
}

/** @hidden */
@Component({
    selector: 'app-root',
    templateUrl: './appRoot.component.pug',
    styleUrls: ['./appRoot.component.scss'],
    animations: [
        trigger('animateTab', makeTabAnimation('width', 200)),
    ],
})
export class AppRootComponent implements OnDestroy {
    Platform = Platform
    @Input() ready = false
    @Input() leftToolbarButtons: Command[]
    @Input() rightToolbarButtons: Command[]
    @HostBinding('class.platform-win32') platformClassWindows = process.platform === 'win32'
    @HostBinding('class.platform-darwin') platformClassMacOS = process.platform === 'darwin'
    @HostBinding('class.platform-linux') platformClassLinux = process.platform === 'linux'
    @HostBinding('class.no-tabs') noTabs = true
    @ViewChildren(TabBodyComponent) tabBodies: TabBodyComponent[]
    @ViewChild('activeTransfersDropdown') activeTransfersDropdown: NgbDropdown
    unsortedTabs: BaseTabComponent[] = []
    updatesAvailable = false
    activeTransfers: FileTransfer[] = []
    lunaClock = ''
    lunaCpu = '0%'
    lunaMem = '0%'
    lunaLiveWallpaperUrl: SafeResourceUrl
    private lunaStatsTimer: any = null
    private lastCpuInfo: { idle: number, total: number } | null = null
    private logger: Logger

    constructor (
        private hotkeys: HotkeysService,
        private commands: CommandService,
        public updater: UpdaterService,
        public hostWindow: HostWindowService,
        public hostApp: HostAppService,
        public config: ConfigService,
        public app: AppService,
        platform: PlatformService,
        log: LogService,
        ngbModal: NgbModal,
        _themes: ThemesService,
        private domSanitizer: DomSanitizer,
        private notifications: NotificationsService,
    ) {
        this.lunaLiveWallpaperUrl = this.domSanitizer.bypassSecurityTrustResourceUrl('../assets/live-wallpaper/index.html')
        // document.querySelector('app-root')?.remove()
        this.logger = log.create('main')
        this.logger.info('v', platform.getAppVersion())

        this.hotkeys.hotkey$.subscribe((hotkey: string) => {
            if (hotkey.startsWith('tab-')) {
                const index = parseInt(hotkey.split('-')[1])
                if (index <= this.app.tabs.length) {
                    this.app.selectTab(this.app.tabs[index - 1])
                }
            }
        })

        // Commit any in-progress MRU traversal when the user releases a modifier key.
        // This mirrors the way Alt+Tab works in desktop window managers: you cycle while
        // holding the modifier and the selection is confirmed when you let go.
        this.hotkeys.keyEvent$.subscribe(event => {
            // keyEvent$ also carries wheel and mouse events
            if (!(event instanceof KeyboardEvent) || event.type !== 'keyup') {
                return
            }
            if (['Control', 'Meta', 'Alt', 'Shift'].includes(event.key)) {
                this.app.commitMRUTraversal()
            }
        })

        this.hostWindow.windowCloseRequest$.subscribe(async () => {
            this.app.closeWindow()
        })

        if (window['safeModeReason']) {
            ngbModal.open(SafeModeModalComponent)
        }

        this.app.tabOpened$.subscribe(tab => {
            this.unsortedTabs.push(tab)
            this.noTabs = false
            this.app.emitTabDragEnded()
        })

        this.app.tabRemoved$.subscribe(tab => {
            for (const tabBody of this.tabBodies) {
                if (tabBody.tab === tab) {
                    tabBody.detach()
                }
            }
            this.unsortedTabs = this.unsortedTabs.filter(x => x !== tab)
            this.noTabs = app.tabs.length === 0
            this.app.emitTabDragEnded()
        })

        platform.fileTransferStarted$.subscribe(transfer => {
            this.activeTransfers.push(transfer)
            this.activeTransfersDropdown.open()
        })

        config.ready$.toPromise().then(async () => {
            this.leftToolbarButtons = await this.getToolbarButtons(false)
            this.rightToolbarButtons = await this.getToolbarButtons(true)

            setInterval(() => {
                if (this.config.store.enableAutomaticUpdates) {
                    this.updater.check().then(available => {
                        this.updatesAvailable = available
                    })
                }
            }, 3600 * 12 * 1000)
        })
    }

    async ngOnInit () {
        this.updateLunaTelemetry()
        this.lunaStatsTimer = setInterval(() => this.updateLunaTelemetry(), 3000)

        this.config.ready$.toPromise().then(() => {
            this.ready = true
            this.app.emitReady()
            setTimeout(async () => {
                this.leftToolbarButtons = await this.getToolbarButtons(false)
                this.rightToolbarButtons = await this.getToolbarButtons(true)
            }, 300)
        })

        // While the window is being dragged, suppress the split-pane layout
        // transition (see splitTab.component.scss). Animating pane geometry on
        // every resize frame triggers a full-layer repaint that flickers the
        // terminal; the transition is only wanted for split/close/maximize.
        let resizeEndTimeout: any = null
        window.addEventListener('resize', () => {
            document.body.classList.add('resizing')
            if (resizeEndTimeout) {
                clearTimeout(resizeEndTimeout)
            }
            resizeEndTimeout = setTimeout(() => {
                document.body.classList.remove('resizing')
            }, 200)
        })
    }

    @HostListener('window:keydown', ['$event'])
    onLunaKeyDown (event: KeyboardEvent) {
        if (event.key === 'F12') {
            this.hostWindow.openDevTools()
        }
    }

    @HostListener('dragover')
    onDragOver () {
        return false
    }

    @HostListener('drop')
    onDrop () {
        return false
    }

    hasVerticalTabs () {
        return this.config.store.appearance.tabsLocation === 'left' || this.config.store.appearance.tabsLocation === 'right'
    }

    get targetTabSize (): any {
        if (this.hasVerticalTabs()) {
            return '*'
        }
        return this.config.store.appearance.flexTabs ? '*' : '200px'
    }

    onTabsReordered (event: CdkDragDrop<BaseTabComponent[]>) {
        const tab: BaseTabComponent = event.item.data
        if (!this.app.tabs.includes(tab)) {
            if (tab.parent instanceof SplitTabComponent) {
                tab.parent.removeTab(tab)
                this.app.wrapAndAddTab(tab)
            }
        }
        this.app.moveTabToIndex(tab, event.currentIndex)
    }

    onTransfersChange () {
        if (this.activeTransfers.length === 0) {
            this.activeTransfersDropdown.close()
        }
    }

    @HostBinding('class.vibrant') get isVibrant () {
        return this.config.store?.appearance.vibrancy
    }

    @HostBinding('class.luna-preset-rose-noir') get isLunaRoseNoir () {
        return (this.config.store?.appearance?.lunaPreset ?? 'rose-noir') === 'rose-noir'
    }

    @HostBinding('class.luna-preset-monochrome') get isLunaMonochrome () {
        return this.config.store?.appearance?.lunaPreset === 'monochrome'
    }

    @HostBinding('class.luna-preset-wired-green') get isLunaWiredGreen () {
        return this.config.store?.appearance?.lunaPreset === 'wired-green'
    }

    @HostBinding('class.luna-scanlines') get isLunaScanlines () {
        return this.config.store?.appearance?.lunaScanlines !== false
    }

    @HostBinding('class.luna-kanji-enabled') get isLunaKanjiWatermark () {
        return this.config.store?.appearance?.lunaKanjiWatermark !== false
    }

    get lunaPresetLabel (): string {
        const preset = this.config.store?.appearance?.lunaPreset ?? 'rose-noir'
        if (preset === 'monochrome') {
            return 'MONO'
        }
        if (preset === 'wired-green') {
            return 'WIRED'
        }
        if (preset === 'none') {
            return 'STD'
        }
        return 'ROSE'
    }

    cycleLunaPreset () {
        const order = ['rose-noir', 'monochrome', 'wired-green']
        const current = this.config.store?.appearance?.lunaPreset ?? 'rose-noir'
        const next = order[(order.indexOf(current) + 1) % order.length]
        this.config.store.appearance.lunaPreset = next
        const schemeMap: Record<string, string> = {
            'rose-noir': 'Luna Lain Rose-Noir',
            'monochrome': 'Luna Hyprland Monochrome',
            'wired-green': 'Luna Wired CRT Green',
        }
        if (this.config.store.terminal?.colorScheme) {
            this.config.store.terminal.colorScheme.name = schemeMap[next]
        }
        this.config.save()
    }

    get lunaWallpaperSrc (): SafeUrl|null {
        let wp = (this.config.store?.appearance?.lunaWallpaper ?? '').trim()
        if ((wp.startsWith('"') && wp.endsWith('"')) || (wp.startsWith('\'') && wp.endsWith('\''))) {
            wp = wp.slice(1, -1).trim()
        }
        if (!wp) {
            return null
        }
        let url = wp
        if (!wp.startsWith('http') && !wp.startsWith('data:') && !wp.startsWith('file://')) {
            const normalized = wp.replace(/\\/g, '/')
            url = normalized.startsWith('/') ? `file://${normalized}` : `file:///${normalized}`
        }
        return this.domSanitizer.bypassSecurityTrustUrl(url)
    }

    get lunaWallpaperOpacity (): number {
        return this.config.store?.appearance?.lunaWallpaperOpacity ?? 0.35
    }

    get isVideoWallpaper (): boolean {
        const wp = (this.config.store?.appearance?.lunaWallpaper ?? '').trim().toLowerCase()
        return wp.startsWith('data:video/') || /\.(mp4|webm|ogg)(\?.*)?$/.test(wp)
    }

    ngOnDestroy () {
        if (this.lunaStatsTimer) {
            clearInterval(this.lunaStatsTimer)
            this.lunaStatsTimer = null
        }
    }

    private updateLunaTelemetry () {
        const now = new Date()
        this.lunaClock = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`
        try {
            const totalMem = os.totalmem()
            const freeMem = os.freemem()
            if (totalMem > 0) {
                this.lunaMem = `${Math.round(((totalMem - freeMem) / totalMem) * 100)}%`
            }
            const cpus = os.cpus()
            let idle = 0
            let total = 0
            for (const cpu of cpus) {
                idle += cpu.times.idle
                total += cpu.times.user + cpu.times.nice + cpu.times.sys + cpu.times.idle + cpu.times.irq
            }
            if (this.lastCpuInfo && total > this.lastCpuInfo.total) {
                const idleDiff = idle - this.lastCpuInfo.idle
                const totalDiff = total - this.lastCpuInfo.total
                const usage = Math.max(0, Math.min(100, Math.round((1 - idleDiff / totalDiff) * 100)))
                this.lunaCpu = `${usage}%`
            }
            this.lastCpuInfo = { idle, total }
        } catch {
            // Web runtime fallback
        }
    }

    async runToolbarButton (button: Command): Promise<void> {
        try {
            await button.run?.()
        } catch (err) {
            this.logger.error('Toolbar command failed:', button.id, err)
            this.notifications.error('Command failed', String((err as any)?.message ?? err))
        }
    }

    private async getToolbarButtons (aboveZero: boolean): Promise<Command[]> {
        try {
            return (await this.commands.getCommands({ tab: this.app.activeTab ?? undefined }))
                .filter(x => x.locations.includes(aboveZero ? CommandLocation.RightToolbar : CommandLocation.LeftToolbar))
        } catch (err) {
            console.error('getToolbarButtons failed:', err)
            return []
        }
    }

    toggleMaximize (): void {
        this.hostWindow.toggleMaximize()
    }

    protected isTitleBarNeeded (): boolean {
        return (
            this.config.store.appearance.frame === 'full'
            ||
                this.hostApp.platform !== Platform.macOS
                && this.config.store.appearance.frame === 'thin'
                && this.config.store.appearance.tabsLocation !== 'top'
                && (this.config.store.appearance.tabsLocation !== 'bottom' || this.hostApp.platform === Platform.Windows)
        )
    }
}
