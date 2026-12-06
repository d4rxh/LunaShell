/* eslint-disable @typescript-eslint/explicit-module-boundary-types */
import { debounce } from 'utils-decorators/dist/esm/debounce/debounce'
import { Component, HostBinding, Inject, NgZone, Optional } from '@angular/core'
import {
    DockingService,
    ConfigService,
    Theme,
    HostAppService,
    Platform,
    isWindowsBuild,
    WIN_BUILD_FLUENT_BG_SUPPORTED,
    BaseComponent,
    Screen,
    PlatformService,
} from 'lunashell-core'


/** @hidden */
@Component({
    selector: 'window-settings-tab',
    templateUrl: './windowSettingsTab.component.pug',
})
export class WindowSettingsTabComponent extends BaseComponent {
    screens: Screen[]
    Platform = Platform
    isFluentVibrancySupported = false

    @HostBinding('class.content-box') true

    constructor (
        public config: ConfigService,
        public hostApp: HostAppService,
        public platform: PlatformService,
        public zone: NgZone,
        @Inject(Theme) public themes: Theme[],
        @Optional() public docking?: DockingService,
    ) {
        super()

        this.themes = config.enabledServices(this.themes)

        const dockingService = docking
        if (dockingService) {
            this.subscribeUntilDestroyed(dockingService.screensChanged$, () => {
                this.zone.run(() => this.screens = dockingService.getScreens())
            })
            this.screens = dockingService.getScreens()
        }

        this.isFluentVibrancySupported = isWindowsBuild(WIN_BUILD_FLUENT_BG_SUPPORTED)
    }

    @debounce(500)
    saveConfiguration (requireRestart?: boolean) {
        this.config.save()
        if (requireRestart) {
            this.config.requestRestart()
        }
    }

    onLunaWallpaperSelected (event: Event) {
        const input = event.target as HTMLInputElement
        const file = input.files?.[0]
        if (!file) {
            return
        }
        const localPath = (file as any).path as string | undefined
        if (file.type.startsWith('video/') && localPath) {
            this.zone.run(() => {
                this.config.store.appearance.lunaWallpaper = localPath
                this.config.save()
            })
            input.value = ''
            return
        }
        const reader = new FileReader()
        reader.onload = () => {
            if (typeof reader.result === 'string') {
                this.zone.run(() => {
                    this.config.store.appearance.lunaWallpaper = reader.result as string
                    this.config.save()
                })
            }
        }
        reader.readAsDataURL(file)
        input.value = ''
    }

    clearLunaWallpaper () {
        this.config.store.appearance.lunaWallpaper = ''
        this.config.save()
    }
}
